// Client of the DJEN public API (Comunica PJe, CNJ): court publications by exact phrase, court and day.
// Lessons in the field: a foreign IP is refused with 403; `itensPorPagina` above 50 answers an empty list; an empty
// page may show up in the middle of the pagination; the undocumented rate limit answers 500.

export class DjenBlockedError extends Error {}
export class DjenRetryableError extends Error {}

export type DjenItem = {
  id: number;
  data_disponibilizacao: string;
  siglaTribunal: string;
  idOrgao?: number;
  nomeOrgao?: string;
  numero_processo: string;
  numeroprocessocommascara?: string;
  nomeClasse?: string;
  tipoComunicacao?: string;
  texto: string;
  link?: string;
  hash?: string;
  status?: string;
  data_cancelamento?: string | null;
  motivo_cancelamento?: string | null;
  destinatarios?: { nome: string; polo?: string }[];
  destinatarioadvogados?: { advogado: { nome: string; numero_oab?: string; uf_oab?: string } }[];
};

export type DjenPage = { items: DjenItem[]; count: number };
type Answer = { count?: number; items?: DjenItem[] };

const PAGE_SIZE = 50;

export type DjenClient = {
  search: (params: { court: string; text: string; day: string }) => AsyncGenerator<DjenPage>;
  // Every publication of one process (digits or CNJ mask), from a day on when given.
  byProcess: (params: { processNumber: string; from?: string }) => AsyncGenerator<DjenPage>;
};

export const createDjenClient = (
  options: { baseUrl?: string; minIntervalMs?: number; fetch?: typeof fetch } = {},
): DjenClient => {
  const baseUrl = options.baseUrl ?? 'https://comunicaapi.pje.jus.br/api/v1/comunicacao';
  const minIntervalMs = options.minIntervalMs ?? 500;
  const fetchImpl = options.fetch ?? fetch;
  let last = 0;

  const get = async (url: string): Promise<Answer> => {
    // The API has an undocumented rate limit: keep a minimum gap between requests. The slot is taken before the
    // wait, so concurrent callers queue behind each other.
    const at = Math.max(Date.now(), last + minIntervalMs);
    last = at;
    const wait = at - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    let response: Response;
    try {
      response = await fetchImpl(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(30_000) });
    } catch (error) {
      throw new DjenRetryableError(`falha de rede no DJEN: ${error instanceof Error ? error.message : error}`);
    }
    if (response.status === 403) throw new DjenBlockedError('DJEN recusou o IP (403)');
    if (response.status === 429 || response.status >= 500)
      throw new DjenRetryableError(`DJEN respondeu ${response.status}`);
    if (!response.ok) throw new Error(`DJEN respondeu ${response.status}`);
    return (await response.json()) as Answer;
  };

  // Pages of 50 until the count is reached; `label` names the search in the error of an empty page.
  async function* pages(params: Record<string, string>, label: string): AsyncGenerator<DjenPage> {
    let seen = 0;
    for (let page = 1; ; page += 1) {
      const query = new URLSearchParams({ ...params, pagina: String(page), itensPorPagina: String(PAGE_SIZE) });
      const url = `${baseUrl}?${query}`;
      let answer = await get(url);
      let count = answer.count ?? 0;
      // An empty page before the count is reached is not the end: repeat it once.
      if (!answer.items?.length && seen < count) {
        answer = await get(url);
        count = answer.count ?? count;
        if (!answer.items?.length) throw new DjenRetryableError(`página ${page} vazia no DJEN (${label})`);
      }
      const items = (answer.items ?? []).map((item) =>
        item.nomeClasse ? { ...item, nomeClasse: fixUpperCase(item.nomeClasse) } : item,
      );
      yield { items, count };
      seen += items.length;
      if (seen >= count || items.length === 0) return;
    }
  }

  return {
    search: ({ court, text, day }) =>
      pages(
        { texto: text, siglaTribunal: court, dataDisponibilizacaoInicio: day, dataDisponibilizacaoFim: day },
        `${court}, ${day}`,
      ),
    byProcess: ({ processNumber, from }) =>
      pages(
        { numeroProcesso: processNumber.replace(/\D/g, ''), ...(from && { dataDisponibilizacaoInicio: from }) },
        processNumber,
      ),
  };
};

// The class name arrives upper case with the accented letters left lower case ("AçãO TRABALHISTA"): a word with no
// plain lower-case letter is upper case, so its accented letters go up too. Mixed-case names stay as they come.
export const fixUpperCase = (text: string): string =>
  text.replace(/\p{L}+/gu, (word) => (/[a-z]/.test(word) ? word : word.toUpperCase()));

const NAMED: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ordm: 'º',
  ordf: 'ª',
  ccedil: 'ç',
  Ccedil: 'Ç',
  sect: '§',
};
for (const [base, marks] of Object.entries({ a: 'áàâãä', e: 'éèêë', i: 'íìîï', o: 'óòôõö', u: 'úùûü' })) {
  const names = ['acute', 'grave', 'circ', 'tilde', 'uml'];
  [...marks].forEach((mark, index) => {
    const name = names[index] as string;
    NAMED[`${base}${name}`] = mark;
    NAMED[`${base.toUpperCase()}${name}`] = mark.toUpperCase();
  });
}

const decode = (text: string): string =>
  text.replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z][a-z0-9]*));/gi, (match, dec, hex, name) => {
    const code = dec ? Number(dec) : hex ? Number.parseInt(hex, 16) : undefined;
    if (code === undefined) return NAMED[name] ?? match;
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
  });

// The `texto` is hostile HTML: it is kept only as text (no tag, attribute, script, style or link), whitespace collapsed.
export const cleanText = (html: string): string =>
  decode(
    html
      .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<\/?[a-z!](?:"[^"]*"|'[^']*'|[^>"'])*>/gi, ' '),
  )
    .replace(/\s+/g, ' ')
    .trim();

// Where the act starts in a publication: the court header, the parties and the address come first and say nothing.
const ACT = /\b(?:DESPACHO|DECISÃO|SENTENÇA|ATO ORDINATÓRIO)\b/;
const NOTICE = /\bFicam?\b/;
const SUMMARY_LENGTH = 300;

// The start of what a publication says (already clean text): from the act when it names one, else from the notice
// ("Fica intimado…"), else from the beginning.
export const publicationSummary = (text: string): string => {
  const start = text.match(ACT)?.index ?? text.match(NOTICE)?.index ?? 0;
  const rest = text.slice(start);
  return rest.length > SUMMARY_LENGTH ? `${rest.slice(0, SUMMARY_LENGTH).trimEnd()}…` : rest;
};
