import { describe, expect, it, vi } from 'vitest';
import { createNodemailerMailProvider } from './nodemailer.mailProvider.js';

describe('createNodemailerMailProvider', () => {
  it('returns {sent: false} without throwing when the transport rejects (SMTP down)', async () => {
    const transport = { sendMail: vi.fn().mockRejectedValue(new Error('SMTP indisponível')) };
    const provider = createNodemailerMailProvider(transport, 'noreply@crm.com');

    await expect(provider.send('convidado@example.com', 'Convite', 'body')).resolves.toEqual({ sent: false });
    expect(transport.sendMail).toHaveBeenCalledWith({
      to: 'convidado@example.com',
      subject: 'Convite',
      html: 'body',
      from: 'noreply@crm.com',
    });
  });

  it('hands the reply address and the attachments to the transport', async () => {
    const transport = { sendMail: vi.fn().mockResolvedValue(undefined) };
    const provider = createNodemailerMailProvider(transport, 'noreply@crm.com');
    const attachments = [{ filename: 'tela.png', content: Buffer.from('png') }];

    await provider.send('a@b.com', 'Relato', 'body', { replyTo: 'ana@perita.com', attachments });

    expect(transport.sendMail).toHaveBeenCalledWith({
      to: 'a@b.com',
      subject: 'Relato',
      html: 'body',
      from: 'noreply@crm.com',
      replyTo: 'ana@perita.com',
      attachments,
    });
  });

  it('returns {sent: true} when the transport resolves', async () => {
    const transport = { sendMail: vi.fn().mockResolvedValue(undefined) };
    const provider = createNodemailerMailProvider(transport, 'noreply@crm.com');

    await expect(provider.send('convidado@example.com', 'Convite', 'body')).resolves.toEqual({ sent: true });
  });
});
