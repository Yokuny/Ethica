// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sendFeedback } from '@/query/feedback.js';
import { FeedbackDialog } from './feedback-dialog.js';

vi.mock('@/query/feedback.js', () => ({ sendFeedback: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const file = (name: string, type: string, size = 4) => new File([new Uint8Array(size)], name, { type });
const description = () => screen.getByLabelText(/Descrição/);
const pick = (...files: File[]) => fireEvent.change(screen.getByLabelText('Adicionar imagem'), { target: { files } });

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('FeedbackDialog (AD-354)', () => {
  it('opens on the chosen type, empty, saying what goes along', () => {
    render(<FeedbackDialog draft={{ type: 'suggestion' }} onClose={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'Sugerir melhoria' })).toBeInTheDocument();
    expect(description()).toHaveValue('');
    expect(screen.getByText(/vão junto com o relato/)).toBeInTheDocument();
    expect(screen.getByText(/enviada ao Ethica como está/)).toBeInTheDocument();
  });

  it('refuses a description that is too short without sending', async () => {
    render(<FeedbackDialog draft={{ type: 'problem' }} onClose={vi.fn()} />);

    fireEvent.change(description(), { target: { value: 'curto' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));

    expect(await screen.findByText('Descreva em pelo menos 10 caracteres.')).toBeInTheDocument();
    expect(sendFeedback).not.toHaveBeenCalled();
  });

  it('lists a chosen and a pasted image and removes one', async () => {
    render(<FeedbackDialog draft={{ type: 'problem' }} onClose={vi.fn()} />);

    pick(file('tela.png', 'image/png'));
    expect(await screen.findByAltText('tela.png')).toBeInTheDocument();

    fireEvent.paste(description(), { clipboardData: { files: [file('print.png', 'image/png')] } });
    expect(await screen.findByAltText('print.png')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Remover tela.png' }));
    await waitFor(() => expect(screen.queryByAltText('tela.png')).not.toBeInTheDocument());
    expect(screen.getByAltText('print.png')).toBeInTheDocument();
  });

  it('refuses another format, a large image and the fourth one, keeping the others', async () => {
    render(<FeedbackDialog draft={{ type: 'problem' }} onClose={vi.fn()} />);

    pick(file('a.png', 'image/png'), file('anim.gif', 'image/gif'));
    expect(await screen.findByText('Tipo de arquivo não aceito.')).toBeInTheDocument();
    expect(screen.getByAltText('a.png')).toBeInTheDocument();

    pick(file('grande.jpg', 'image/jpeg', 5 * 1024 * 1024 + 1));
    expect(await screen.findByText('Arquivo maior que o limite permitido.')).toBeInTheDocument();

    pick(file('b.png', 'image/png'), file('c.png', 'image/png'), file('d.png', 'image/png'));
    expect(await screen.findByText('O relato aceita até 3 imagens.')).toBeInTheDocument();
    expect(screen.getAllByRole('img')).toHaveLength(3);
    expect(screen.queryByAltText('d.png')).not.toBeInTheDocument();
  });

  it('keeps the text and the images when the send fails, and sends once when it works', async () => {
    const onClose = vi.fn();
    vi.mocked(sendFeedback)
      .mockResolvedValueOnce({ success: false, message: 'Muitas tentativas.' })
      .mockResolvedValueOnce({ success: true, data: { sent: true } });
    render(<FeedbackDialog draft={{ type: 'problem' }} onClose={onClose} />);

    fireEvent.change(description(), { target: { value: 'O filtro some ao voltar.' } });
    pick(file('tela.png', 'image/png'));
    await screen.findByAltText('tela.png');
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));

    expect(await screen.findByText('Muitas tentativas.')).toBeInTheDocument();
    expect(description()).toHaveValue('O filtro some ao voltar.');
    expect(screen.getByAltText('tela.png')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sendFeedback).toHaveBeenCalledTimes(2);
    expect(vi.mocked(sendFeedback).mock.calls[1][0]).toMatchObject({
      type: 'problem',
      description: 'O filtro some ao voltar.',
      images: [{ name: 'tela.png', mime: 'image/png' }],
      context: { url: window.location.href, textSize: 'md', version: 'dev' },
    });
  });

  it('shows the failure data and lets it go without a description', async () => {
    vi.mocked(sendFeedback).mockResolvedValue({ success: true, data: { sent: true } });
    const error = { message: 'Erro interno do servidor.', call: 'POST /parties', status: 500 };
    render(<FeedbackDialog draft={{ type: 'problem', error }} onClose={vi.fn()} />);

    expect(screen.getByText('Erro interno do servidor.')).toBeInTheDocument();
    expect(screen.getByText('POST /parties · 500')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));

    await waitFor(() => expect(sendFeedback).toHaveBeenCalled());
    expect(vi.mocked(sendFeedback).mock.calls[0][0]).toMatchObject({ description: '', error });
  });
});
