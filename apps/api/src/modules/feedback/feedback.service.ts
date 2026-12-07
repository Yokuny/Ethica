import { matchesFileSignature, type TenantUser } from '@fielddesk/contracts';
import { CustomError } from '../../middlewares/error-handler.middleware.js';
import * as authService from '../identity/auth.service.js';
import type { Feedback, FeedbackRouterDeps, FeedbackType } from './feedback.schema.js';

// AD-354: the feedback goes by e-mail to the Field Desk inbox and is not stored. Who sent it and the office come from the
// session, never from the body.

const TYPE_LABELS: Record<FeedbackType, string> = { problem: 'Relato de problema', suggestion: 'Sugestão de melhoria' };
const ROLE_LABELS: Record<TenantUser['role'][number], string> = {
  admin: 'Admin',
  manager: 'Gestor',
  operator: 'Operador',
};

const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const field = (label: string, value: string) => `<p><strong>${label}:</strong> ${escapeHtml(value)}</p>`;

const formatMoment = (date: Date): string =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'medium' }).format(
    date,
  );

// The declared type has to be what the first bytes say: a file that only claims to be an image is refused. The size
// is already limited by the schema (length of the Base64).
const decodeImages = (images: Feedback['images']) =>
  images.map(({ name, mime, content }) => {
    const bytes = Buffer.from(content, 'base64');
    if (!matchesFileSignature(mime, bytes)) throw new CustomError('unsupported_file_type', 400, name);
    // The e-mail provider reads the type from the name: a pasted image may come without the extension.
    const extension = mime === 'image/png' ? 'png' : 'jpg';
    return { filename: /\.(png|jpe?g)$/i.test(name) ? name : `${name}.${extension}`, content: bytes };
  });

export const send = async (deps: FeedbackRouterDeps, tenantUser: TenantUser, feedback: Feedback): Promise<void> => {
  if (!deps.inbox) throw new CustomError('contact_not_configured', 503);
  const attachments = decodeImages(feedback.images);
  const { user, tenant } = await authService.getSessionView(tenantUser);
  const office = tenant?.name ?? '';
  const { context, error } = feedback;

  const { sent } = await deps.mailProvider.send(
    deps.inbox,
    `${TYPE_LABELS[feedback.type]}: ${office}`,
    `${field('Tipo', TYPE_LABELS[feedback.type])}
<p style="white-space: pre-wrap">${escapeHtml(feedback.description)}</p>
${
  error
    ? `<hr>${field('Erro', error.message)}${error.call ? field('Chamada', error.call) : ''}${
        error.status === undefined ? '' : field('Código da resposta', String(error.status))
      }`
    : ''
}<hr>
${field('Nome', user.name)}${field('E-mail', user.email)}${field(
  'Papel',
  tenantUser.role.map((role) => ROLE_LABELS[role]).join(', '),
)}${field('Escritório', office)}
${field('Tela', context.url)}${field('Data e hora', formatMoment(new Date()))}${field('Navegador e sistema', context.userAgent)}${field(
  'Tamanho da tela',
  context.screen,
)}${field('Tema', context.theme)}${field('Tamanho de texto', context.textSize)}${field('Versão', context.version)}`,
    { replyTo: user.email, attachments },
  );
  if (!sent) throw new CustomError('email_send_failed', 502);
};
