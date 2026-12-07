import type { TenantUser } from '@fielddesk/contracts';
import type { MailProvider } from '@fielddesk/mail';
import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createActivityLogMiddleware } from '../../middlewares/activity-log.middleware.js';
import { CustomError, errorHandler } from '../../middlewares/error-handler.middleware.js';
import * as authService from '../identity/auth.service.js';
import { createFeedbackRouter } from './feedback.router.js';

vi.mock('../identity/auth.service.js', () => ({ getSessionView: vi.fn() }));

const PEOPLE: Record<string, { tenantUser: TenantUser; name: string; email: string; office: string }> = {
  ana: {
    tenantUser: { user: 'u-ana', tenant: 't-1', role: ['admin'] } as TenantUser,
    name: 'Ana <b>Perita</b>',
    email: 'ana@perita.com',
    office: 'Perícias & Cia',
  },
  bia: {
    tenantUser: { user: 'u-bia', tenant: 't-2', role: ['operator'] } as TenantUser,
    name: 'Bia',
    email: 'bia@outro.com',
    office: 'Outro Escritório',
  },
};

const CONTEXT = {
  url: 'https://app.fielddesk.com.br/parties?q=<João>',
  userAgent: 'Mozilla/5.0 (Macintosh)',
  screen: '1440x900',
  theme: 'dark',
  textSize: 'md',
  version: 'abc1234',
};
const FEEDBACK = { type: 'problem', description: 'O filtro <i>some</i> ao voltar.', context: CONTEXT };
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);
const image = (content: Buffer, mime = 'image/png', name = 'tela.png') => ({
  name,
  mime,
  content: content.toString('base64'),
});

// `person` picks the session through a header; without it the request has no session (401), as `validToken` answers.
const buildApp = (deps: { inbox?: string; sent?: boolean } = { inbox: 'admin@fielddesk.com.br' }) => {
  const mailProvider: MailProvider = { send: vi.fn(async () => ({ sent: deps.sent ?? true })) };
  const record = vi.fn(async () => undefined);
  const validToken: RequestHandler = (req, _res, next) => {
    const person = PEOPLE[req.header('x-person') ?? ''];
    if (!person) return next(new CustomError('invalid_session', 401));
    req.tenantUser = person.tenantUser;
    next();
  };
  const app = express();
  app.use(express.json({ limit: '22mb' }));
  app.use(createActivityLogMiddleware(record));
  app.use('/feedback', createFeedbackRouter({ validToken, mailProvider, inbox: deps.inbox }));
  app.use(errorHandler);
  return { app, record, send: mailProvider.send as ReturnType<typeof vi.fn> };
};

const post = (app: express.Express, person: string | undefined, body: object = FEEDBACK) => {
  const call = request(app).post('/feedback');
  return (person ? call.set('x-person', person) : call).send(body);
};

// The limiter counts per person in memory: each test that needs room uses its own person.
const as = (id: string, base = 'ana') => {
  PEOPLE[id] = { ...PEOPLE[base], tenantUser: { ...PEOPLE[base].tenantUser, user: id } };
  return id;
};

describe('POST /feedback (AD-354)', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(authService.getSessionView).mockImplementation(async (tenantUser) => {
      const person = Object.values(PEOPLE).find((each) => each.tenantUser.user === tenantUser.user);
      if (!person) throw new Error('unknown');
      return {
        user: { id: tenantUser.user, name: person.name, email: person.email },
        tenant: { id: tenantUser.tenant as string, name: person.office, status: 'active' },
        role: tenantUser.role,
        permissions: {},
      } as Awaited<ReturnType<typeof authService.getSessionView>>;
    });
  });

  it('e-mails the inbox with who sent it and the office read from the session, everything escaped', async () => {
    const { app, send, record } = buildApp();

    const res = await post(app, 'ana');

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ sent: true });
    const [to, subject, body, options] = send.mock.calls[0];
    expect(to).toBe('admin@fielddesk.com.br');
    expect(subject).toBe('Relato de problema: Perícias & Cia');
    expect(body).toContain('Ana &lt;b&gt;Perita&lt;/b&gt;');
    expect(body).toContain('ana@perita.com');
    expect(body).toContain('Admin');
    expect(body).toContain('Perícias &amp; Cia');
    expect(body).toContain('O filtro &lt;i&gt;some&lt;/i&gt; ao voltar.');
    expect(body).toContain('https://app.fielddesk.com.br/parties?q=&lt;João&gt;');
    for (const value of ['Mozilla/5.0 (Macintosh)', '1440x900', 'dark', 'abc1234', 'Data e hora'])
      expect(body).toContain(value);
    expect(options).toEqual({ replyTo: 'ana@perita.com', attachments: [] });
    // Nothing of the feedback is stored: not even the activity log of the office gets it.
    expect(record).not.toHaveBeenCalled();
  });

  it('reads another office from its own session and names the suggestion in the subject', async () => {
    const { app, send } = buildApp();

    await post(app, 'bia', { ...FEEDBACK, type: 'suggestion' });

    const [, subject, body, options] = send.mock.calls[0];
    expect(subject).toBe('Sugestão de melhoria: Outro Escritório');
    expect(body).toContain('bia@outro.com');
    expect(body).toContain('Operador');
    expect(body).not.toContain('ana@perita.com');
    expect(options.replyTo).toBe('bia@outro.com');
  });

  it('answers 401 without a session', async () => {
    const { app, send } = buildApp();
    expect((await post(app, undefined)).status).toBe(401);
    expect(send).not.toHaveBeenCalled();
  });

  it.each([
    ['name', { name: 'Outra Pessoa' }],
    ['email', { email: 'x@y.com' }],
    ['role', { role: ['admin'] }],
    ['office', { office: 'Forjado' }],
    ['tenant', { tenant: 't-9' }],
  ])('refuses a body that brings %s (strict)', async (_field, extra) => {
    const { app, send } = buildApp();
    const res = await post(app, as(`strict-${_field}`), { ...FEEDBACK, ...extra });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('invalid_data');
    expect(send).not.toHaveBeenCalled();
  });

  it.each([
    ['short', 'curto'],
    ['long', 'a'.repeat(5001)],
  ])('refuses a %s description', async (_case, description) => {
    const { app, send } = buildApp();
    expect((await post(app, as(`description-${_case}`), { ...FEEDBACK, description })).status).toBe(400);
    expect(send).not.toHaveBeenCalled();
  });

  it('sends the failure data, with the description optional, when the feedback comes from an error', async () => {
    const { app, send } = buildApp();

    const res = await post(app, as('from-error'), {
      type: 'problem',
      description: '',
      context: CONTEXT,
      error: { message: 'Erro interno do servidor.', call: 'POST /parties', status: 500 },
    });

    expect(res.status).toBe(200);
    const body = send.mock.calls[0][2];
    expect(body).toContain('Erro interno do servidor.');
    expect(body).toContain('POST /parties');
    expect(body).toContain('500');
  });

  it('attaches up to 3 images to the e-mail', async () => {
    const { app, send } = buildApp();

    const res = await post(app, as('images'), {
      ...FEEDBACK,
      images: [
        image(PNG),
        image(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(8)]), 'image/jpeg', 'foto.jpg'),
        image(PNG, 'image/png', 'outra.png'),
      ],
    });

    expect(res.status).toBe(200);
    const { attachments } = send.mock.calls[0][3];
    expect(attachments.map((each: { filename: string }) => each.filename)).toEqual([
      'tela.png',
      'foto.jpg',
      'outra.png',
    ]);
    expect(attachments[0].content.equals(PNG)).toBe(true);
  });

  it('takes 3 images at the 5 MB limit and names a file that came without the extension', async () => {
    const { app, send } = buildApp();
    const full = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024 - PNG.length)]);

    const res = await post(app, as('full-size'), {
      ...FEEDBACK,
      images: [image(full, 'image/png', 'colada'), image(full), image(full)],
    });

    expect(res.status).toBe(200);
    const { attachments } = send.mock.calls[0][3];
    expect(attachments.map((each: { content: Buffer }) => each.content.length)).toEqual(
      [5, 5, 5].map((mb) => mb * 1024 * 1024),
    );
    expect(attachments[0].filename).toBe('colada.png');
  });

  it('refuses the fourth image, another format, a fake image and one above 5 MB', async () => {
    const { app, send } = buildApp();
    const person = as('bad-images');

    const fourth = await post(app, person, { ...FEEDBACK, images: [1, 2, 3, 4].map(() => image(PNG)) });
    const gif = await post(app, person, { ...FEEDBACK, images: [image(PNG, 'image/gif')] });
    const fake = await post(app, person, { ...FEEDBACK, images: [image(Buffer.from('not an image at all'))] });
    const large = await post(app, person, {
      ...FEEDBACK,
      images: [image(Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]))],
    });

    expect(fourth.status).toBe(400);
    expect(gif.status).toBe(400);
    expect([fake.status, fake.body.message]).toEqual([400, 'unsupported_file_type']);
    expect(large.status).toBe(400);
    expect(send).not.toHaveBeenCalled();
  });

  it('answers 503 without the inbox and 502 when the e-mail does not go out', async () => {
    const off = await post(buildApp({}).app, as('no-inbox'));
    expect([off.status, off.body.message]).toEqual([503, 'contact_not_configured']);

    const failed = await post(buildApp({ inbox: 'admin@fielddesk.com.br', sent: false }).app, as('mail-down'));
    expect([failed.status, failed.body.message]).toEqual([502, 'email_send_failed']);
  });

  it('refuses the 11th feedback of a person in the hour, lets another person through and does not count failures', async () => {
    const { app, send } = buildApp();
    const person = as('limited');

    // A refused send (invalid body) does not spend the limit.
    for (let i = 0; i < 3; i++) await post(app, person, { ...FEEDBACK, description: 'x' });
    for (let i = 0; i < 10; i++) expect((await post(app, person)).status).toBe(200);
    const eleventh = await post(app, person);

    expect([eleventh.status, eleventh.body.message]).toEqual([429, 'too_many_attempts']);
    expect(send).toHaveBeenCalledTimes(10);
    expect((await post(app, as('same-office'))).status).toBe(200);
  });
});
