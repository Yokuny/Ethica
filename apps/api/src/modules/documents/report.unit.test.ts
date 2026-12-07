import {
  DOCUMENT_TEXT_STYLE_DEFAULT,
  pendingVariables,
  REPORT_LAYOUT_DEFAULT,
  REPORT_VARIABLES,
} from '@fielddesk/contracts';
import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import type { CaseRecord } from '../case/case.schema.js';
import { imageDimensions, reportDocx } from './report.docx.js';
import { resolveVariables, sanitizeReportHtml } from './report.html.js';
import { DEFAULT_TEMPLATES } from './report.library.js';
import type { ReportExportData } from './report.schema.js';
import { reportHtml } from './report.templates.js';
import { reportValues } from './report.variables.js';

const STYLES = { headerStyle: DOCUMENT_TEXT_STYLE_DEFAULT, footerStyle: DOCUMENT_TEXT_STYLE_DEFAULT };

const legalCase = {
  id: 'p1',
  processNumber: '0007777-11.2026.5.15.0001',
  serviceOrder: '024-2026-ETH',
  courtType: 'labor',
  serviceType: 'expert_examination',
  court: 'TRT15',
  division: '1ª Vara',
  subject: 'Insalubridade',
  parties: [
    { partyId: 'a', side: 'plaintiff', type: 'party', name: 'Ana <Silva>' },
    { partyId: 'b', side: 'defendant', type: 'party', name: 'Metalúrgica Ltda' },
    { partyId: 'c', side: 'defendant', type: 'lawyer', name: 'Dr. Réu' },
  ],
  status: 'drafting_report',
  movements: [],
  nonPrescribedPeriodStart: '2021-03-01',
  nonPrescribedPeriodEnd: '2024-02-10',
  createdAt: new Date(),
  updatedAt: new Date(),
} as unknown as CaseRecord;

describe('sanitizeLaudoHtml (AD-123)', () => {
  it('mantém só a allowlist, sem atributos além de colspan/rowspan', () => {
    expect(
      sanitizeReportHtml(
        '<p style="color:red" class="x">a <strong>b</strong> <span>c</span><img src=x onerror=1></p><script>alert(1)</script><table><tbody><tr><td colspan="2" style="w">d</td></tr></tbody></table>',
      ),
    ).toBe('<p>a <strong>b</strong> c</p><table><tbody><tr><td colspan="2">d</td></tr></tbody></table>');
  });
});

describe('saneamento da foto (AD-129)', () => {
  it('mantém só a foto da vistoria, sem a origem, e remove outras imagens', () => {
    expect(
      sanitizeReportHtml(
        `<img src="http://localhost:18080${PHOTO}" alt="Prensa" onerror="x()"><img src="https://evil.com/a.png"><img src="/tenant/office/logo">`,
      ),
    ).toBe(`<img src="${PHOTO}" alt="Prensa" />`);
  });

  it('aceita a foto enviada no próprio laudo (LMO-05)', () => {
    const src = '/expert-reports/6560a0a0a0a0a0a0a0a0a0a1/media/0f8fad5b-d9cb-469f-a165-70867728950f';
    expect(sanitizeReportHtml(`<img src="https://api.example.com${src}" alt="Forno">`)).toBe(
      `<img src="${src}" alt="Forno" />`,
    );
  });
});

describe('variáveis de campo (AD-130)', () => {
  const base = {
    legalCase,
    expert: { name: 'Eng. Paula' },
    identity: { ...STYLES, name: 'Escritório' },
    appointments: [{ type: 'inspection', status: 'done', start: new Date('2026-05-10T13:30:00Z') }] as never,
    today: '2026-10-31',
  };

  it('monta presentes, paradigmas, funções por parte, agentes e documentos do registro', () => {
    const values = reportValues({
      ...base,
      field: {
        start: new Date('2026-05-10T13:30:00Z'),
        data: {
          attendees: [
            { id: 'a', name: 'Ana', capacity: 'plaintiff' },
            { id: 'b', name: 'Dr. Réu', capacity: 'defendant_lawyer' },
          ],
          comparators: [{ id: 'p', side: 'plaintiff', name: 'João', job: 'Soldador', workedTogether: true }],
          jobs: [
            {
              id: 'f',
              title: 'Soldador',
              yearStart: 2019,
              yearEnd: 2023,
              plaintiff: { activities: 'Solda MIG', timeExposure: '8h/dia' },
              defendant: {},
            },
          ],
          agents: [
            { agent: 'noise', present: 'yes', ppe: 'protetor auricular' },
            { agent: 'cold', present: 'no' },
          ],
          documents: [
            { id: 'd', document: 'ltcat', requested: true },
            { id: 'e', document: 'ppp', requested: false },
          ],
        },
      },
    });
    expect(values).toMatchObject({
      '[HORA_VISTORIA]': '10:30',
      '[PRESENTES_VISTORIA]': 'Ana (Reclamante); Dr. Réu (advogado(a) do(a) reclamada)',
      '[PARADIGMAS_AUTOR]': 'João (Soldador, trabalhou junto)',
      '[PARADIGMAS_REU]': 'none',
      '[FUNCOES_AUTOR]': 'Soldador (2019 a 2023): Solda MIG, exposição: 8h/dia',
      '[FUNCOES_REU]': 'Soldador (2019 a 2023): sem relato',
      '[AGENTES_PRESENTES]': 'Ruído (EPI: protetor auricular)',
      '[AGENTES_AUSENTES]': 'Frio',
      '[DOCUMENTOS_SOLICITADOS]': 'LTCAT',
    });
  });

  it('sem vistoria registrada as variáveis de campo ficam pendentes', () => {
    expect(reportValues(base)['[PRESENTES_VISTORIA]']).toBeUndefined();
  });
});

describe('variáveis (AD-126)', () => {
  const values = reportValues({
    legalCase,
    expert: { name: 'Eng. Paula', professionalRegistration: 'CREA 1' },
    identity: { ...STYLES, name: 'Escritório' },
    appointments: [
      { type: 'inspection', status: 'done', start: new Date('2026-05-10T13:00:00Z') },
      { type: 'inspection', status: 'canceled', start: new Date('2026-06-10T13:00:00Z') },
    ] as never,
    today: '2026-10-31',
  });

  it('denomina pela justiça, junta partes por polo e formata datas', () => {
    expect(values).toMatchObject({
      '[DENOMINACAO_AUTOR]': 'Reclamante',
      '[DENOMINACAO_REU]': 'Reclamada',
      '[NOME_AUTOR]': 'Ana <Silva>',
      '[ADVOGADOS_REU]': 'Dr. Réu',
      '[PERIODO_IMPRESCRITO]': '01/03/2021 a 10/02/2024',
      '[DATA_VISTORIA]': '10/05/2026',
      '[DATA_EXTENSO]': '31 de outubro de 2026',
    });
    expect(values['[VARA]']).toBe('1ª Vara');
    expect(values['[ADVOGADOS_AUTOR]']).toBe('');
    // With the office city, the place comes before the date (AD-347).
    const withCity = reportValues({
      legalCase,
      expert: { name: 'X' },
      identity: { ...STYLES, name: 'E', city: 'Itajaí/SC' },
      appointments: [],
      today: '2026-10-31',
    });
    expect(withCity['[DATA_EXTENSO]']).toBe('Itajaí/SC, 31 de outubro de 2026');
    expect(withCity['[CIDADE]']).toBe('Itajaí/SC');
    const civil = reportValues({
      legalCase: { ...legalCase, courtType: 'civil' },
      expert: { name: 'X' },
      identity: { ...STYLES, name: 'E' },
      appointments: [],
      today: '2026-01-05',
    });
    expect(civil['[DENOMINACAO_AUTOR]']).toBe('Autor');
    expect(civil['[DATA_VISTORIA]']).toBeUndefined();
  });

  it('troca só o que tem valor e escapa no HTML', () => {
    expect(resolveVariables('<p>[NOME_AUTOR] / [ADVOGADOS_AUTOR] / [COMARCA]</p>', values, 'html')).toBe(
      '<p>Ana &lt;Silva&gt; / [ADVOGADOS_AUTOR] / [COMARCA]</p>',
    );
    expect(resolveVariables('Quesitos do(a) [DENOMINACAO_AUTOR]', values, 'text')).toBe('Quesitos do(a) Reclamante');
  });
});

describe('biblioteca padrão (LAU-05, LAU-06)', () => {
  it('toda seção com texto tem as duas variantes, HTML já saneado e só marcadores da lista', () => {
    for (const template of DEFAULT_TEMPLATES) {
      for (const section of template.sections) {
        // An item of the labor report may start empty (NLA-04); with text, both variants have it.
        if (!section.titleOnly && (section.yesText || section.noText)) {
          expect(section.yesText, section.title).not.toBe('');
          expect(section.noText, section.title).not.toBe('');
        }
        expect(sanitizeReportHtml(section.yesText)).toBe(section.yesText);
        const markers = `${section.title}${section.yesText}${section.noText}`.match(/\[[A-Z_]+\]/g) ?? [];
        expect(markers.filter((m) => !(REPORT_VARIABLES as readonly string[]).includes(m))).toEqual([]);
      }
    }
  });

  it('cobre NR-15 anexos 1 a 14, NR-16, quesitos e o parecer técnico', () => {
    const byId = (id: string) => DEFAULT_TEMPLATES.find((template) => template.id === id)?.sections ?? [];
    const titulos = byId('standard-report').map((section) => section.title);
    for (let attachment = 1; attachment <= 14; attachment += 1) {
      expect(titulos.some((title) => title.startsWith(`Anexo ${attachment} — `))).toBe(true);
    }
    expect(titulos).toEqual(
      expect.arrayContaining([
        'Dados do contrato de trabalho',
        'Documentos analisados',
        'Reconhecimento dos riscos',
        'Fundamentação legal',
        'Anexo 13-A — Benzeno',
        'Periculosidade — NR-16',
        'Conclusão',
        'Honorários periciais',
      ]),
    );
    expect(byId('standard-technical_opinion').map((section) => section.title)).toEqual(
      expect.arrayContaining([
        'Medições de agentes quantitativos',
        'Quesitos complementares',
        'Quesitos suplementares',
        'Impugnação do laudo pericial',
        'Dados preliminares',
        'Documentos dos autos considerados',
        'Parecer técnico e conclusão',
        'Considerações finais',
      ]),
    );
  });
});

// Minimal JPEG for the test: SOI, APP0 and SOF0 with 320×240 (the docx only embeds the bytes).
const JPEG = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0xf0, 0x01, 0x40, 0x03, 0x01,
  0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01, 0xff, 0xd9,
]);
const PHOTO = '/inspections/6560a0a0a0a0a0a0a0a0a0a0/media/0f8fad5b-d9cb-469f-a165-70867728950e';

const data = (): ReportExportData => ({
  report: {
    id: 'l1',
    caseId: 'p1',
    type: 'report',
    status: 'draft',
    title: 'Laudo pericial',
    templateName: 'Padrão',
    layout: REPORT_LAYOUT_DEFAULT,
    issues: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    sections: [
      {
        id: 's1',
        title: 'Objetivo <x>',
        level: 1,
        titleOnly: false,
        pageBreak: false,
        unnumbered: false,
        included: true,
        variant: 'yes',
        html: '<p>Texto <strong>forte</strong></p>',
      },
      {
        id: 's2',
        title: 'Insalubridade',
        level: 1,
        titleOnly: true,
        pageBreak: true,
        unnumbered: false,
        included: true,
        variant: 'yes',
        html: '',
      },
      {
        id: 's3',
        title: 'anexo 1',
        level: 2,
        titleOnly: false,
        pageBreak: false,
        unnumbered: false,
        included: true,
        variant: 'no',
        html: `<ol><li><p>um</p></li></ol><table><tbody><tr><th>A</th></tr><tr><td>1</td></tr></tbody></table><img src="${PHOTO}" alt="Prensa"><img src="/inspections/6560a0a0a0a0a0a0a0a0a0a1/media/0f8fad5b-d9cb-469f-a165-70867728950f" alt="sumiu">`,
      },
    ],
  },
  legalCase,
  identity: { ...STYLES, name: 'Escritório', footer: 'OS [NUMERO_OS] · Página [PAGINA_ATUAL] de [TOTAL_PAGINAS]' },
  expert: { name: 'Eng. Paula', professionalRegistration: 'CREA 1' },
  values: { '[DENOMINACAO_AUTOR]': 'Reclamante', '[NOME_AUTOR]': 'Ana', '[DATA_EXTENSO]': '31 de outubro de 2026' },
  photos: { [PHOTO]: { body: JPEG, mime: 'image/jpeg' } },
  generatedAt: new Date(),
});

describe('exportação (LAU-03.2)', () => {
  it('PDF: sem cabeçalho do escritório sai o de quem assina com a logo; com texto próprio, vale o do Escritório (AD-206)', () => {
    const base = data();
    const own = reportHtml({
      ...base,
      identity: { ...base.identity, logoDataUrl: 'data:image/png;base64,AAAA' },
      expert: { ...base.expert, education: 'Engenheira', phone: '(47) 9999-0000' },
    });
    expect(own.headerTemplate).toContain('Eng. Paula');
    expect(own.headerTemplate).toContain('Perito(a) do Juízo');
    expect(own.headerTemplate).toContain('Engenheira (CREA 1)');
    expect(own.headerTemplate).toContain('data:image/png;base64,AAAA');
    // The fixture office wrote its own footer: it stays, with the service order of the case.
    expect(own.footerTemplate).toContain('totalPages');
    expect(own.footerTemplate).toContain('OS 024-2026-ETH · Página');

    const office = reportHtml({
      ...base,
      identity: { ...base.identity, header: 'Laudos [NOME_PERITO]', footer: undefined },
      expert: { ...base.expert, phone: '(47) 9999-0000' },
    });
    expect(office.headerTemplate).toContain('Laudos Eng. Paula');
    expect(office.headerTemplate).not.toContain('Perito(a) do Juízo');
    expect(office.footerTemplate).toContain('Processo nº');
    expect(office.footerTemplate).toContain('CREA 1 · Tel. (47) 9999-0000');
  });

  it('PDF: capa, sumário numerado, seções e quebra de página', () => {
    const { html, footerTemplate } = reportHtml(data());
    expect(html).toContain('LAUDO PERICIAL');
    expect(html).toContain('<tr><th>Reclamante</th><td>Ana</td></tr>');
    expect(html).toContain('<p class="fim">É o laudo.</p>');
    expect(html).toContain('<li class="n2">2.1. Anexo 1</li>');
    expect(html).toContain('1. OBJETIVO &lt;X&gt;');
    expect(html).toContain('<section class="secao quebra">');
    expect(footerTemplate).toContain('pageNumber');
    expect(pendingVariables(html)).toEqual([]);
    // Inspection photo as a data URL; one that is gone leaves the document (AD-129).
    expect(html).toContain('<img src="data:image/jpeg;base64,');
    expect(html).not.toContain('/media/');
  });

  it('PDF: layout escolhe fonte, margens, capa, sumário e a abertura ao juiz com "É o laudo." (NLA-06)', () => {
    const base = data();
    const layout = {
      ...REPORT_LAYOUT_DEFAULT,
      font: 'arial' as const,
      cover: false,
      summary: false,
      opening: true,
      marginLeft: 2.5,
    };
    const { html, margin } = reportHtml({ ...base, report: { ...base.report, layout } });
    expect(html).toContain('Liberation Sans');
    expect(html).not.toContain('class="capa"');
    expect(html).not.toContain('SUMÁRIO');
    expect(html).toContain('EXCELENTÍSSIMO(A) SENHOR(A) JUIZ(A)');
    expect(html).toContain('É o laudo.');
    expect(margin?.left).toBe('25mm');
  });

  it('Word: documento válido com títulos numerados, sumário, lista e tabela', async () => {
    const files = unzipSync(new Uint8Array(await reportDocx(data())));
    const document = strFromU8(files['word/document.xml'] as Uint8Array);
    expect(document).toContain('1. OBJETIVO &lt;X&gt;');
    expect(document).toContain('2.1. Anexo 1');
    expect(document).toContain('TOC \\h \\o');
    expect(document).toContain('<w:tbl>');
    expect(document).toContain('forte');
    expect(Object.keys(files).filter((name) => /^word\/media\/.+\./.test(name))).toHaveLength(1);
    expect(imageDimensions(JPEG)).toEqual({ width: 320, height: 240 });
    const footer = Object.entries(files).find(([name]) => name.startsWith('word/footer'));
    expect(strFromU8(footer?.[1] as Uint8Array)).toContain('PAGE');
    expect(strFromU8(footer?.[1] as Uint8Array)).toContain('024-2026-ETH');
  });

  it('Word: foto no quadro de fotos sai com meia largura (LMO-05)', async () => {
    const base = data();
    const grid = `<table><tbody><tr><th colspan="2">Registro fotográfico</th></tr><tr><td><img src="${PHOTO}" alt="Prensa"><p>Prensa</p></td><td></td></tr></tbody></table>`;
    const sections = base.report.sections.map((section) => ({ ...section, html: section.id === 's3' ? grid : '' }));
    const document = strFromU8(
      unzipSync(new Uint8Array(await reportDocx({ ...base, report: { ...base.report, sections } })))[
        'word/document.xml'
      ] as Uint8Array,
    );
    // 320×240 px reduced to fit 283×227 px in the cell: 283 px = 2695575 EMU.
    expect(document).toContain('cx="2695575"');
    expect(document).toContain('w:gridSpan w:val="2"');
  });
});
