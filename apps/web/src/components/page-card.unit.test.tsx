// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const matches = vi.hoisted(() => ({ current: [] as { routeId: string }[] }));

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>();
  return {
    ...actual,
    useLocation: () => ({ pathname: '/' }),
    useMatches: () => matches.current,
    useRouter: () => ({ history: { back: vi.fn() } }),
  };
});

const { CardHeader } = await import('./page-card.js');

describe('CardHeader description (ENR-01)', () => {
  afterEach(() => cleanup());

  it('shows the purpose sentence as visible text under the title', () => {
    render(<CardHeader title="Clientes" description="Reúna os dados de cada cliente." />);

    expect(screen.getByText('Clientes')).toBeInTheDocument();
    expect(screen.getByText('Reúna os dados de cada cliente.')).toBeVisible();
  });

  it('renders no description element when none is given', () => {
    const { container } = render(<CardHeader title="Clientes" />);

    expect(container.querySelector('[data-slot="card-description"]')).toBeNull();
  });
});

describe('CardHeader menu (AD-354, AD-357)', () => {
  afterEach(() => {
    cleanup();
    matches.current = [];
  });

  it('offers the two feedback items on a signed-in page, after the items of the page', () => {
    matches.current = [{ routeId: '/_private' }, { routeId: '/_private/parties/' }];
    render(
      <CardHeader
        title="Partes"
        menu={
          <button type="button" role="menuitem">
            Mesclar duplicados
          </button>
        }
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Mais ações' }));

    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Mesclar duplicados',
      'Reportar um problema',
      'Sugerir melhoria',
    ]);
  });

  it('offers them on a page without items of its own and opens the dialog on the chosen type', async () => {
    matches.current = [{ routeId: '/_private' }];
    render(<CardHeader title="Agenda" />);

    fireEvent.click(screen.getByRole('button', { name: 'Mais ações' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Sugerir melhoria' }));

    expect(await screen.findByRole('heading', { name: 'Sugerir melhoria' })).toBeInTheDocument();
  });

  it('has no menu outside the signed-in area', () => {
    render(<CardHeader title="Contato" />);

    expect(screen.queryByRole('button', { name: 'Mais ações' })).toBeNull();
  });
});
