import { describe, expect, it, vi } from 'vitest';
import { createLogMailProvider } from './log.mailProvider.js';

describe('createLogMailProvider', () => {
  it('always resolves {sent: true} and writes a structured log entry with the message details', async () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const provider = createLogMailProvider();

    const result = await provider.send('convidado@example.com', 'Convite', 'corpo do e-mail');

    expect(result).toEqual({ sent: true });
    const logged = JSON.parse(spy.mock.calls[0][0] as string);
    expect(logged).toEqual({
      event: 'mail.log_send',
      to: 'convidado@example.com',
      subject: 'Convite',
      body: 'corpo do e-mail',
    });

    spy.mockRestore();
  });

  it('logs an attachment by name and size, never by content', async () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => undefined);

    await createLogMailProvider().send('a@b.com', 'Relato', 'corpo', {
      replyTo: 'ana@perita.com',
      attachments: [{ filename: 'tela.png', content: Buffer.from('segredo') }],
    });

    expect(JSON.parse(spy.mock.calls[0][0] as string)).toMatchObject({
      replyTo: 'ana@perita.com',
      attachments: [{ filename: 'tela.png', bytes: 7 }],
    });
    expect(spy.mock.calls[0][0]).not.toContain(Buffer.from('segredo').toString('base64'));
    spy.mockRestore();
  });
});
