import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  cleanText,
  createDjenClient,
  DjenBlockedError,
  DjenRetryableError,
  fixUpperCase,
  publicationSummary,
} from './client.js';

// Synthetic answer in the shape of the Comunica PJe: packages/djen/src/fixtures/.
const sample = JSON.parse(readFileSync(join(import.meta.dirname, 'fixtures', 'page-sample.json'), 'utf8'));
const itemsOf = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => ({ ...sample.items[0], id: from + index }));
const answer = (count: number, items: unknown[], status = 200) =>
  new Response(JSON.stringify({ count, items }), { status });

const search = { court: 'TRT2', text: 'perito nomeado', day: '2026-11-27' };
const client = (fetch: typeof globalThis.fetch) => createDjenClient({ minIntervalMs: 0, fetch });
const collect = async (generator: AsyncGenerator<{ items: { id: number }[]; count: number }>) => {
  const pages: { items: { id: number }[]; count: number }[] = [];
  for await (const page of generator) pages.push(page);
  return pages;
};

describe('createDjenClient.search', () => {
  it('pede o dia e a frase exata do tribunal e pagina de 50 até a última página', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(answer(120, itemsOf(1, 50)))
      .mockResolvedValueOnce(answer(120, itemsOf(51, 100)))
      .mockResolvedValueOnce(answer(120, itemsOf(101, 120)));
    const pages = await collect(client(fetch).search(search));
    expect(pages.map((page) => page.items.length)).toEqual([50, 50, 20]);
    expect(pages[0]?.count).toBe(120);
    const url = new URL(String(fetch.mock.calls[0]?.[0]));
    expect(url.origin + url.pathname).toBe('https://comunicaapi.pje.jus.br/api/v1/comunicacao');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      texto: 'perito nomeado',
      siglaTribunal: 'TRT2',
      dataDisponibilizacaoInicio: '2026-11-27',
      dataDisponibilizacaoFim: '2026-11-27',
      pagina: '1',
      itensPorPagina: '50',
    });
    expect(new URL(String(fetch.mock.calls[2]?.[0])).searchParams.get('pagina')).toBe('3');
  });

  it('a classe chega com as letras acentuadas em maiúscula', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(
        answer(1, [{ ...sample.items[0], id: 1, nomeClasse: 'AçãO TRABALHISTA - RITO ORDINáRIO' }]),
      );
    const { value } = await client(fetch).search(search).next();
    expect(value?.items[0]?.nomeClasse).toBe('AÇÃO TRABALHISTA - RITO ORDINÁRIO');
  });

  it('sem resultado devolve uma página vazia e não pede outra', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async () => answer(0, []));
    expect(await collect(client(fetch).search(search))).toEqual([{ items: [], count: 0 }]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('403 (IP fora do Brasil) lança DjenBlockedError no primeiro pedido, sem repetir', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async () => new Response('', { status: 403 }));
    await expect(collect(client(fetch).search(search))).rejects.toBeInstanceOf(DjenBlockedError);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('500, 429 e falha de rede lançam DjenRetryableError', async () => {
    for (const reply of [new Response('', { status: 500 }), new Response('', { status: 429 })]) {
      const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async () => reply.clone());
      await expect(collect(client(fetch).search(search))).rejects.toBeInstanceOf(DjenRetryableError);
    }
    const down = vi.fn<typeof globalThis.fetch>().mockRejectedValue(new TypeError('fetch failed'));
    await expect(collect(client(down).search(search))).rejects.toBeInstanceOf(DjenRetryableError);
  });

  it('página vazia no meio é repetida uma vez e a leitura segue', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(answer(70, itemsOf(1, 50)))
      .mockResolvedValueOnce(answer(70, []))
      .mockResolvedValueOnce(answer(70, itemsOf(51, 70)));
    const pages = await collect(client(fetch).search(search));
    expect(pages.map((page) => page.items.length)).toEqual([50, 20]);
    expect(new URL(String(fetch.mock.calls[2]?.[0])).searchParams.get('pagina')).toBe('2');
  });

  it('página vazia que se repete não é fim dos dados: lança DjenRetryableError', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(answer(70, itemsOf(1, 50)))
      .mockImplementation(async () => answer(70, []));
    await expect(collect(client(fetch).search(search))).rejects.toBeInstanceOf(DjenRetryableError);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('respeita o intervalo mínimo entre pedidos', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(answer(60, itemsOf(1, 50)))
      .mockResolvedValueOnce(answer(60, itemsOf(51, 60)));
    const started = Date.now();
    await collect(createDjenClient({ minIntervalMs: 80, fetch }).search(search));
    expect(Date.now() - started).toBeGreaterThanOrEqual(70);
  });

  it('pedidos simultâneos no mesmo client também respeitam o intervalo', async () => {
    const at: number[] = [];
    const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async () => {
      at.push(Date.now());
      return answer(0, []);
    });
    const djen = createDjenClient({ minIntervalMs: 80, fetch });
    await Promise.all([collect(djen.search(search)), collect(djen.search(search)), collect(djen.search(search))]);
    const gaps = at
      .sort((a, b) => a - b)
      .slice(1)
      .map((time, index) => time - (at[index] as number));
    expect(gaps).toHaveLength(2);
    for (const gap of gaps) expect(gap).toBeGreaterThanOrEqual(70);
  });
});

describe('cleanText', () => {
  it('tira tags, atributos e script, e decodifica entidades', () => {
    expect(cleanText('<p class="x" style="y">A&amp;B<script>z</script></p>')).toBe('A&B');
  });

  it('descarta style, links javascript: e colapsa espaços', () => {
    const html =
      '<div id="a">Nomeio\n  perito&nbsp;<a href="javascript:alert(1)">aqui</a></div><style>.x{}</style> fim &lt;ok&gt; &#233;';
    expect(cleanText(html)).toBe('Nomeio perito aqui fim <ok> é');
  });

  it('não reintroduz tag ao decodificar entidades', () => {
    expect(cleanText('&lt;script&gt;x&lt;/script&gt;texto')).toBe('<script>x</script>texto');
  });
});

describe('fixUpperCase', () => {
  it('sobe as letras acentuadas das palavras em maiúscula e mantém os nomes em caixa mista', () => {
    expect(fixUpperCase('CARTA PRECATóRIA CíVEL')).toBe('CARTA PRECATÓRIA CÍVEL');
    expect(fixUpperCase('Cumprimento de Sentença de Ações Coletivas')).toBe(
      'Cumprimento de Sentença de Ações Coletivas',
    );
  });
});

describe('createDjenClient.byProcess', () => {
  it('pede pelo número só com dígitos, a partir do dia dado', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(answer(1, itemsOf(1, 1)));
    await collect(client(fetch).byProcess({ processNumber: '0000101-11.2026.5.12.0001', from: '2026-10-01' }));
    expect(Object.fromEntries(new URL(String(fetch.mock.calls[0]?.[0])).searchParams)).toEqual({
      numeroProcesso: '00001011120265120001',
      dataDisponibilizacaoInicio: '2026-10-01',
      pagina: '1',
      itensPorPagina: '50',
    });
  });

  it('sem dia, pede o histórico inteiro', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(answer(0, []));
    await collect(client(fetch).byProcess({ processNumber: '0000101-11.2026.5.12.0001' }));
    expect(new URL(String(fetch.mock.calls[0]?.[0])).searchParams.has('dataDisponibilizacaoInicio')).toBe(false);
  });
});

describe('publicationSummary', () => {
  const HEADER = 'PODER JUDICIÁRIO JUSTIÇA DO TRABALHO VARA DO TRABALHO DE EXEMPLO ATOrd 0000101-11.2026.5.12.0001';

  it('começa no ato, depois do cabeçalho e da intimação', () => {
    const text = `${HEADER} INTIMAÇÃO Fica V. Sa. intimado do Despacho. DESPACHO Vistos. Defiro a prorrogação do prazo.`;
    expect(publicationSummary(text)).toBe('DESPACHO Vistos. Defiro a prorrogação do prazo.');
  });

  it('sem ato, começa na notificação', () => {
    expect(publicationSummary(`${HEADER} DESTINATÁRIO: Parte Exemplo Fica a parte notificada para manifestação.`)).toBe(
      'Fica a parte notificada para manifestação.',
    );
  });

  it('sem marca nenhuma, começa no início e corta o texto longo', () => {
    expect(publicationSummary('Processo distribuído.')).toBe('Processo distribuído.');
    const summary = publicationSummary('a'.repeat(500));
    expect(summary).toHaveLength(301);
    expect(summary.endsWith('…')).toBe(true);
  });
});
