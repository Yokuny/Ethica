import { type DocumentTextStyle, numberSections, type ReportFont, sectionTitle } from '@fielddesk/contracts';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  Table,
  TableCell,
  TableLayoutType,
  TableOfContents,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { parseDocument } from 'htmlparser2';
import { textsHeaderFooter } from './document.layout.js';
import type { ReportExportData } from './report.schema.js';

// Report in Word (AD-125): the same sanitized HTML (AD-123) read with htmlparser2, tag by tag of the
// allowlist, plus cover, table of contents (field updated on open) and office header/footer.

type No = ReturnType<typeof parseDocument>['children'][number];
type Photos = ReportExportData['photos'];
type Format = { bold?: boolean; italics?: boolean; underline?: boolean };
type Block = Paragraph | Table;

const NUMBERED_LIST = 'report-numbered-list';
const HEADINGS = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3] as const;

const children = (no: No): No[] => ('children' in no ? (no.children as No[]) : []);
const tag = (no: No): string | undefined => (no.type === 'tag' ? no.name : undefined);

const runs = (nos: No[], format: Format = {}): TextRun[] =>
  nos.flatMap((no): TextRun[] => {
    if (no.type === 'text') {
      return no.data ? [new TextRun({ text: no.data, ...format, underline: format.underline ? {} : undefined })] : [];
    }
    switch (tag(no)) {
      case 'br':
        return [new TextRun({ break: 1 })];
      case 'strong':
        return runs(children(no), { ...format, bold: true });
      case 'em':
        return runs(children(no), { ...format, italics: true });
      case 'u':
        return runs(children(no), { ...format, underline: true });
      case 'ul':
      case 'ol':
        return [];
      default:
        return runs(children(no), format);
    }
  });

const tableRows = (no: No): No[] =>
  children(no).flatMap((child) => (tag(child) === 'tr' ? [child] : tag(child) ? tableRows(child) : []));

const hasPhoto = (no: No): boolean => tag(no) === 'img' || children(no).some(hasPhoto);

// Photo grid (LMO-05): two columns of the same width, even with an empty cell. A4 text width = 9638 twips.
const table = (no: No, photos: Photos): Table =>
  new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    ...(hasPhoto(no) ? { layout: TableLayoutType.FIXED, columnWidths: [4819, 4819] } : {}),
    rows: tableRows(no).map(
      (tr) =>
        new TableRow({
          children: children(tr)
            .filter((cell) => tag(cell) === 'td' || tag(cell) === 'th')
            .map((cell) => {
              const conteudo = blocks(children(cell), { bold: tag(cell) === 'th' }, photos, true).filter(
                (block): block is Paragraph => block instanceof Paragraph,
              );
              const span = cell.type === 'tag' ? Number(cell.attribs.colspan) || 1 : 1;
              return new TableCell({
                columnSpan: span,
                children: conteudo.length ? conteudo : [new Paragraph({ children: runs(children(cell)) })],
              });
            }),
        }),
    ),
  });

let instanceList = 0;

const list = (no: No, level: number): Paragraph[] => {
  const numbered = tag(no) === 'ol';
  const instance = ++instanceList;
  return children(no)
    .filter((li) => tag(li) === 'li')
    .flatMap((li) => [
      new Paragraph({
        children: runs(children(li)),
        ...(numbered
          ? { numbering: { reference: NUMBERED_LIST, level: Math.min(level, 2), instance } }
          : { bullet: { level: Math.min(level, 2) } }),
      }),
      ...children(li)
        .filter((sub) => tag(sub) === 'ul' || tag(sub) === 'ol')
        .flatMap((sub) => list(sub, level + 1)),
    ]);
};

// Width and height in pixels from the file header: PNG IHDR or JPEG SOF.
export const imageDimensions = (image: Buffer): { width: number; height: number } | null => {
  if (image.subarray(1, 4).toString() === 'PNG')
    return { width: image.readUInt32BE(16), height: image.readUInt32BE(20) };
  let offset = 2;
  while (offset + 9 < image.length && image[offset] === 0xff) {
    const marker = image[offset + 1] as number;
    // SOF0..SOF15, menos DHT (C4), JPG (C8) e DAC (CC).
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: image.readUInt16BE(offset + 5), width: image.readUInt16BE(offset + 7) };
    }
    offset += 2 + image.readUInt16BE(offset + 2);
  }
  return null;
};

// Report photo (AD-129): at most 15 cm wide and 12 cm tall, centered; inside a table cell (photo
// grid, LMO-05), half of that.
const photo = (no: No, photos: Photos, inCell: boolean): Paragraph[] => {
  const src = no.type === 'tag' ? no.attribs.src : undefined;
  const file = src ? photos[src] : undefined;
  const size = file ? imageDimensions(file.body) : null;
  if (!file || !size) return [];
  const scale = Math.min((inCell ? 283 : 567) / size.width, (inCell ? 227 : 454) / size.height, 1);
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 120 },
      children: [
        new ImageRun({
          type: file.mime === 'image/png' ? 'png' : 'jpg',
          data: file.body,
          transformation: { width: Math.round(size.width * scale), height: Math.round(size.height * scale) },
        }),
      ],
    }),
  ];
};

function blocks(nos: No[], format: Format = {}, photos: Photos = {}, inCell = false): Block[] {
  return nos.flatMap((no): Block[] => {
    switch (tag(no)) {
      case 'p':
        return [new Paragraph({ alignment: AlignmentType.JUSTIFIED, children: runs(children(no), format) })];
      // Heading inside the text: bold, left out of the table of contents (which only lists sections).
      case 'h3':
      case 'h4':
        return [new Paragraph({ spacing: { before: 120 }, children: runs(children(no), { ...format, bold: true }) })];
      case 'ul':
      case 'ol':
        return list(no, 0);
      case 'table':
        return [table(no, photos)];
      case 'img':
        return photo(no, photos, inCell);
      default: {
        const text = runs([no], format);
        return text.length ? [new Paragraph({ children: text })] : [];
      }
    }
  });
}

const FONTS: Record<ReportFont, string> = {
  times: 'Times New Roman',
  arial: 'Arial',
  calibri: 'Calibri',
  cambria: 'Cambria',
  source_sans: 'Source Sans Pro',
};
const ALIGNMENT = { left: AlignmentType.LEFT, center: AlignmentType.CENTER, right: AlignmentType.RIGHT } as const;

// Header or footer of the office in its font, size and alignment (AD-172).
const templateRows = (
  text: string,
  style: DocumentTextStyle,
  logo: Buffer | undefined,
  expertName: string,
  serviceOrder = '',
) => {
  const run = { font: FONTS[style.font], size: Math.round(style.fontSize * 2), color: '57606A' };
  return text
    .split('\n')
    .map((row) => row.trim())
    .filter((row) => row && (row !== '[LOGO]' || logo))
    .map(
      (row) =>
        new Paragraph({
          alignment: ALIGNMENT[style.align],
          children: row
            .split(/(\[LOGO\]|\[NOME_PERITO\]|\[NUMERO_OS\]|\[PAGINA_ATUAL\]|\[TOTAL_PAGINAS\])/)
            .filter(Boolean)
            .map((party) => {
              if (party === '[LOGO]') {
                if (!logo) return new TextRun('');
                const { width, height } = imageDimensions(logo) ?? { width: 1, height: 1 };
                const scale = Math.min(45 / height, 227 / width, 1);
                return new ImageRun({
                  type: 'png',
                  data: logo,
                  transformation: { width: Math.round(width * scale), height: Math.round(height * scale) },
                });
              }
              if (party === '[NOME_PERITO]') return new TextRun({ ...run, text: expertName });
              if (party === '[NUMERO_OS]') return new TextRun({ ...run, text: serviceOrder });
              if (party === '[PAGINA_ATUAL]') return new TextRun({ ...run, children: [PageNumber.CURRENT] });
              if (party === '[TOTAL_PAGINAS]') return new TextRun({ ...run, children: [PageNumber.TOTAL_PAGES] });
              return new TextRun({ ...run, text: party });
            }),
        }),
    );
};

const OPENING_TYPE = { report: 'LAUDO TÉCNICO PERICIAL', technical_opinion: 'PARECER TÉCNICO' } as const;
const ROLE = { report: 'Perito(a) do Juízo', technical_opinion: 'Assistente Técnico(a)' } as const;
// 1 cm = 567 twips.
const twips = (cm: number): number => Math.round(cm * 567);

export const reportDocx = async ({
  report,
  legalCase,
  identity,
  expert,
  values,
  photos,
}: ReportExportData): Promise<Buffer> => {
  const { layout } = report;
  const color = layout.titleColor.slice(1).toUpperCase();
  const numbers = numberSections(report.sections);
  const numbered = (i: number, section: { title: string; level: number }) =>
    `${numbers[i] ? `${numbers[i]}. ` : ''}${sectionTitle(section.title, section.level)}`;
  // The expert's layout (AD-203): date and signature on the right, name in the title color.
  const right = (text: string, run: { bold?: boolean; color?: string } = {}, before = 0) =>
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { before, after: 0 },
      children: [new TextRun({ text, color: '444444', ...run })],
    });
  const date = right(values['[DATA_EXTENSO]'] ?? '', {}, 600);
  const signature = [
    right(expert.name, { bold: true, color }, 720),
    right(ROLE[report.type]),
    ...[expert.education, expert.professionalRegistration].flatMap((row) => (row ? [right(row)] : [])),
  ];
  const pageBreak = () => new Paragraph({ children: [new PageBreak()] });
  const logo = identity.logoDataUrl
    ? Buffer.from(identity.logoDataUrl.replace(/^data:image\/png;base64,/, ''), 'base64')
    : undefined;
  const { header, footer } = textsHeaderFooter(identity);
  const coverRows = [
    ['Processo', legalCase.processNumber],
    ['OS', legalCase.serviceOrder],
    ['Juízo', [legalCase.division, legalCase.district].filter(Boolean).join(' — ') || undefined],
    [values['[DENOMINACAO_AUTOR]'], values['[NOME_AUTOR]']],
    [values['[DENOMINACAO_REU]'], values['[NOME_REU]']],
    [ROLE[report.type], expert.name],
  ].filter((row): row is [string, string] => Boolean(row[0] && row[1]));
  const subtitle = [
    values['[DATA_VISTORIA]'] && `Diligência pericial de ${values['[DATA_VISTORIA]']}`,
    legalCase.location,
  ].filter((row): row is string => Boolean(row));
  const logoSize = logo ? (imageDimensions(logo) ?? { width: 1, height: 1 }) : undefined;
  const cover = [
    ...(logo && logoSize
      ? [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 400 },
            children: [
              new ImageRun({
                type: 'png',
                data: logo,
                transformation: {
                  width: Math.round(logoSize.width * Math.min(140 / logoSize.height, 220 / logoSize.width, 1)),
                  height: Math.round(logoSize.height * Math.min(140 / logoSize.height, 220 / logoSize.width, 1)),
                },
              }),
            ],
          }),
        ]
      : []),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 1200, after: 240 },
      children: [new TextRun({ text: OPENING_TYPE[report.type], bold: true, size: 52, color })],
    }),
    ...subtitle.map(
      (row) =>
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 0 },
          children: [new TextRun({ text: row, italics: true, color: '555555' })],
        }),
    ),
    new Paragraph({ spacing: { before: 600 }, children: [] }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: coverRows.map(
        ([label, amount]) =>
          new TableRow({
            children: [
              new TableCell({
                width: { size: 30, type: WidthType.PERCENTAGE },
                children: [new Paragraph({ children: [new TextRun({ text: label.toUpperCase(), bold: true })] })],
              }),
              new TableCell({ children: [new Paragraph(amount)] }),
            ],
          }),
      ),
    }),
    new Paragraph({ spacing: { before: 2400 }, children: [] }),
    date,
    ...signature,
    pageBreak(),
  ];
  // Page to the judge and "É o laudo." with the signature (NLA-04).
  const credentials = [
    expert.education,
    expert.professionalRegistration && `inscrito(a) no ${expert.professionalRegistration}`,
  ]
    .filter(Boolean)
    .map((row) => `, ${row}`)
    .join('');
  const inspection = [
    values['[DATA_VISTORIA]'] && ` referente à diligência realizada em ${values['[DATA_VISTORIA]']}`,
    legalCase.location && `, ${legalCase.location}`,
  ]
    .filter(Boolean)
    .join('');
  const opening = [
    new Paragraph({
      spacing: { after: 360 },
      children: [
        new TextRun({
          text: `EXCELENTÍSSIMO(A) SENHOR(A) JUIZ(A) DA ${(legalCase.division ?? 'VARA').toUpperCase()}`,
          bold: true,
        }),
      ],
    }),
    ...(legalCase.processNumber
      ? [
          new Paragraph({
            children: [new TextRun({ text: 'Processo: ', bold: true }), new TextRun(legalCase.processNumber)],
          }),
        ]
      : []),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 480, after: 120 },
      children: [new TextRun({ text: OPENING_TYPE[report.type], bold: true, size: layout.fontSize * 2 + 4, color })],
    }),
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      indent: { firstLine: twips(1.5) },
      children: [
        new TextRun({ text: expert.name.toUpperCase(), bold: true }),
        new TextRun(
          `${credentials}, ${ROLE[report.type]} nos autos do processo em epígrafe, vem, respeitosamente, à presença de Vossa Excelência, apresentar o ${OPENING_TYPE[report.type]}${inspection}, nos termos dos arts. 473 e 477 do CPC, pelas razões técnicas a seguir expostas.`,
        ),
      ],
    }),
    date,
    ...signature,
    pageBreak(),
  ];
  const closing = [
    new Paragraph({
      spacing: { before: 480 },
      children: [new TextRun({ text: report.type === 'report' ? 'É o laudo.' : 'É o parecer.', bold: true })],
    }),
    date,
    ...signature,
  ];
  const rule = { bottom: { style: BorderStyle.SINGLE, size: 8, color, space: 4 } };
  // Header and footer in the expert's layout (AD-206), where the office did not write its own text: who signs
  // on the left, the office logo or the page number on the right, as a table without lines but the rule.
  const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const small = (text: string, run: { bold?: boolean; color?: string; allCaps?: boolean } = {}, size = 16) =>
    new Paragraph({
      spacing: { after: 0, line: 240 },
      children: [new TextRun({ text, size, color: '444444', ...run })],
    });
  const band = (left: Paragraph[], right: Paragraph, edge: 'top' | 'bottom', edgeColor: string) =>
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: edge === 'top' ? { style: BorderStyle.SINGLE, size: 4, color: edgeColor } : none,
        bottom: edge === 'bottom' ? { style: BorderStyle.SINGLE, size: 8, color: edgeColor } : none,
        left: none,
        right: none,
        insideHorizontal: none,
        insideVertical: none,
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({ width: { size: 75, type: WidthType.PERCENTAGE }, children: left }),
            new TableCell({ width: { size: 25, type: WidthType.PERCENTAGE }, children: [right] }),
          ],
        }),
      ],
    });
  const headerCredentials = [
    expert.education,
    expert.professionalRegistration && `(${expert.professionalRegistration})`,
  ]
    .filter(Boolean)
    .join(' ');
  const expertHeader = band(
    [
      small(expert.name, { bold: true, color, allCaps: true }),
      small(ROLE[report.type]),
      ...(headerCredentials ? [small(headerCredentials)] : []),
    ],
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      children:
        logo && logoSize
          ? [
              new ImageRun({
                type: 'png',
                data: logo,
                transformation: {
                  width: Math.round(logoSize.width * Math.min(50 / logoSize.height, 150 / logoSize.width, 1)),
                  height: Math.round(logoSize.height * Math.min(50 / logoSize.height, 150 / logoSize.width, 1)),
                },
              }),
            ]
          : [],
    }),
    'bottom',
    color,
  );
  const contact = [expert.education, expert.professionalRegistration, expert.phone && `Tel. ${expert.phone}`]
    .filter(Boolean)
    .join(' · ');
  const expertFooter = band(
    [
      ...(legalCase.processNumber ? [small(`Processo nº ${legalCase.processNumber}`, {}, 14)] : []),
      small(expert.name, {}, 14),
      ...(contact ? [small(contact, {}, 14)] : []),
    ],
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      children: [new TextRun({ bold: true, size: 16, children: [PageNumber.CURRENT] })],
    }),
    'top',
    '999999',
  );
  const summary = [
    new Paragraph({
      border: rule,
      spacing: { after: 240 },
      children: [new TextRun({ text: 'SUMÁRIO', bold: true, size: layout.fontSize * 2 + 6, color })],
    }),
    new TableOfContents('Sumário', { hyperlink: true, headingStyleRange: '1-3' }),
    pageBreak(),
  ];
  const sections = report.sections.flatMap((section, i) => [
    new Paragraph({
      heading: HEADINGS[Math.min(section.level, 3) - 1],
      pageBreakBefore: section.pageBreak,
      children: [new TextRun(numbered(i, section))],
    }),
    ...(section.titleOnly ? [] : blocks(parseDocument(section.html).children as No[], {}, photos)),
  ]);
  const doc = new Document({
    features: { updateFields: true },
    styles: {
      default: {
        document: {
          run: { font: FONTS[layout.font], size: layout.fontSize * 2 },
          paragraph: { spacing: { after: layout.paragraphSpacing * 20, line: Math.round(layout.lineHeight * 240) } },
        },
      },
      paragraphStyles: [
        {
          id: 'Heading1',
          name: 'Heading 1',
          basedOn: 'Normal',
          next: 'Normal',
          run: { bold: true, size: layout.fontSize * 2 + 4, allCaps: true, color },
          paragraph: { spacing: { before: 360, after: 120 }, border: rule },
        },
        {
          id: 'Heading2',
          name: 'Heading 2',
          basedOn: 'Normal',
          next: 'Normal',
          run: { bold: true, size: layout.fontSize * 2, color },
          paragraph: { spacing: { before: 240, after: 120 } },
        },
        {
          id: 'Heading3',
          name: 'Heading 3',
          basedOn: 'Normal',
          next: 'Normal',
          run: { bold: true, italics: true, size: layout.fontSize * 2, color },
          paragraph: { spacing: { before: 200, after: 100 } },
        },
      ],
    },
    numbering: {
      config: [
        {
          reference: NUMBERED_LIST,
          levels: [0, 1, 2].map((level) => ({
            level,
            format: LevelFormat.DECIMAL,
            text: `%${level + 1}.`,
            alignment: AlignmentType.START,
            style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } },
          })),
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: twips(layout.marginTop),
              bottom: twips(layout.marginBottom),
              left: twips(layout.marginLeft),
              right: twips(layout.marginRight),
              header: 600,
              footer: 500,
            },
          },
        },
        headers: {
          default: new Header({
            children:
              identity.header === undefined
                ? [expertHeader]
                : templateRows(header, identity.headerStyle, logo, expert.name, legalCase.serviceOrder),
          }),
        },
        footers: {
          default: new Footer({
            children:
              identity.footer === undefined
                ? [expertFooter]
                : templateRows(footer, identity.footerStyle, logo, expert.name, legalCase.serviceOrder),
          }),
        },
        children: [
          ...(layout.cover ? cover : []),
          ...(layout.summary ? summary : []),
          ...(layout.opening ? opening : []),
          ...sections,
          ...(layout.opening ? closing : []),
        ],
      },
    ],
  });
  return Packer.toBuffer(doc);
};
