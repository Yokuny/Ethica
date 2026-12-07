import { DOCUMENT_TEXT_STYLE_DEFAULT } from '@fielddesk/contracts';
import { describe, expect, it } from 'vitest';
import type { SheetData } from './documents.schema.js';
import { checklistHtml, financeHtml, scheduleHtml, sheetHtml, stalledHtml } from './documents.templates.js';

const STYLES = { headerStyle: DOCUMENT_TEXT_STYLE_DEFAULT, footerStyle: DOCUMENT_TEXT_STYLE_DEFAULT };

const base = {
  identity: { ...STYLES, name: 'Escritório Ribeiro' },
  expert: { name: 'Ana Perita', professionalRegistration: 'CREA-SP 123', education: 'Engenharia de Segurança' },
  generatedAt: new Date('2026-10-31T15:00:00Z'),
};

const legalCase: SheetData['legalCase'] = {
  id: 'p1',
  processNumber: '0001234-56.2026.5.02.0001',
  courtType: 'labor',
  serviceType: 'expert_examination',
  court: 'TRT2',
  subject: 'Insalubridade <script>',
  parties: [],
  attachments: [],
  movements: [],
  phase: 'inspection_scheduled',
  status: 'active',
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('documentos (DOC-02, DOC-03)', () => {
  it('cabeçalho e rodapé trocam os marcadores, escapam o texto e somem com o logo ausente', () => {
    const doc = sheetHtml({
      ...base,
      identity: {
        ...STYLES,
        name: 'X',
        header: '[LOGO]\nPerito <b>[NOME_PERITO]</b>',
        footer: 'OS: [NUMERO_OS] · Pág. [PAGINA_ATUAL]/[TOTAL_PAGINAS]',
      },
      legalCase: { ...legalCase, serviceOrder: '024-2026-ETH' },
      deadlines: [],
      appointments: [],
    });
    expect(doc.headerTemplate).not.toContain('<img');
    expect(doc.headerTemplate).toContain('Perito &lt;b&gt;Ana Perita&lt;/b&gt;');
    expect(doc.headerTemplate.match(/<div>/g)).toHaveLength(1);
    expect(doc.footerTemplate).toContain(
      'OS: 024-2026-ETH · Pág. <span class="pageNumber"></span>/<span class="totalPages"></span>',
    );
    // A document of many services has no service order: the marker goes empty.
    const schedule = scheduleHtml({
      ...base,
      identity: { ...STYLES, name: 'X', footer: 'OS: [NUMERO_OS]' },
      deadlines: [],
      today: '2026-10-31',
    });
    expect(schedule.footerTemplate).toContain('<div>OS:</div>');
  });

  it('logo presente vira imagem; sem texto configurado o cabeçalho é o logo e o nome do escritório', () => {
    const doc = scheduleHtml({
      ...base,
      identity: { ...STYLES, name: 'Escritório Ribeiro', logoDataUrl: 'data:image/png;base64,AAAA' },
      deadlines: [],
      today: '2026-10-31',
    });
    expect(doc.headerTemplate).toContain('<img src="data:image/png;base64,AAAA"');
    expect(doc.headerTemplate).toContain('Escritório Ribeiro');
    expect(doc.footerTemplate).toContain('Página <span class="pageNumber"></span> de <span class="totalPages"></span>');
  });

  it('relatório financeiro traz data, OS, descrição, contratante, honorário fixado e valor recebido', () => {
    const row = {
      date: '2026-10-12',
      description: 'Insalubridade',
      client: 'Maria da Silva',
      serviceOrder: 'ETH-2026-001',
      amountCents: 278_700,
      feeCents: 350_000,
    };
    const totals = {
      receivedCents: 350_000,
      paidCents: 0,
      actualBalanceCents: 350_000,
      receivableCents: 0,
      payableCents: 0,
      expectedBalanceCents: 350_000,
    };
    const { html } = financeHtml({
      ...base,
      period: { from: '2026-10-01', to: '2026-10-31' },
      report: { received: [row], paid: [], receivable: [], payable: [], totals },
    });
    const headers = ['Data', 'OS', 'Descrição', 'Contratante', 'Honorário fixado', 'Valor recebido'];
    expect(html).toContain(headers.map((header) => `<th>${header}</th>`).join(''));
    for (const text of ['ETH-2026-001', 'Insalubridade', 'Maria da Silva', '3.500,00', '2.787,00']) {
      expect(html).toContain(text);
    }
  });

  it('ficha sem partes, prazos e compromissos identifica as seções vazias e escapa o conteúdo', () => {
    const { html } = sheetHtml({ ...base, legalCase, deadlines: [], appointments: [] });
    expect(html).toContain('Nenhuma parte cadastrada.');
    expect(html).toContain('Nenhum prazo cadastrado.');
    expect(html).toContain('Nenhum compromisso cadastrado.');
    expect(html).toContain('Insalubridade &lt;script&gt;');
    expect(html).toContain('CREA-SP 123');
  });

  it('ficha só mostra o resumo financeiro quando recebe os valores (admin/manager)', () => {
    const withoutValues = sheetHtml({ ...base, legalCase, deadlines: [], appointments: [] }).html;
    expect(withoutValues).not.toContain('Resumo financeiro');
    expect(withoutValues).not.toContain('R$');
    const withValues = sheetHtml({
      ...base,
      legalCase,
      deadlines: [],
      appointments: [],
      finance: { feesCents: 300000, receivedCents: 100000, balanceCents: 200000, expensesCents: 5000 },
    }).html;
    expect(withValues).toContain('Resumo financeiro');
    expect(withValues).toMatch(/R\$\s2\.000,00/);
  });

  it('checklist traz participantes, agentes, divergências com os polos trabalhistas e documentos', () => {
    const { html } = checklistHtml({
      ...base,
      legalCase: {
        ...legalCase,
        parties: [{ partyId: 'a', side: 'plaintiff', type: 'party', name: 'João Silva' }],
      },
    });
    for (const excerpt of [
      'Participantes',
      'Assinatura',
      'Ruído',
      'Periculosidade',
      'Matriz de divergências',
      'Reclamada',
      'LTCAT',
      'Anotações',
    ]) {
      expect(html).toContain(excerpt);
    }
    expect(html).toContain('João Silva');
  });

  it('cronograma marca "vence em breve" até 15 dias e vencido no passado', () => {
    const deadline = (dueDate: string) => ({
      id: dueDate,
      caseId: 'p1',
      caseNumber: legalCase.processNumber,
      kind: 'deadline' as const,
      module: 'expert_cases' as const,
      source: 'user' as const,
      title: 'Entrega do laudo',
      dueDate,
      status: 'pending' as const,
      open: true,
      date: dueDate,
      createdAt: '2026-10-01T12:00:00.000Z',
    });
    const { html } = scheduleHtml({
      ...base,
      deadlines: [deadline('2026-10-30'), deadline('2026-11-10'), deadline('2026-12-31')],
      today: '2026-10-31',
    });
    expect(html).toContain('Vencido há 1 dia');
    expect(html).toContain('Faltam 10 dias · vence em breve');
    expect(html).toContain('Faltam 61 dias</td>');
    // The process number does not break in the narrow column.
    expect(html).toContain(`<span class="nowrap">${legalCase.processNumber}</span>`);
  });

  it('serviços parados mostram a referência e os dias parados', () => {
    const { html } = stalledHtml({
      ...base,
      stalled: [
        {
          id: 'p1',
          processNumber: legalCase.processNumber,
          phase: 'inspection_scheduled',
          court: 'TRT2',
          subject: 'x',
          reference: '2026-08-01',
          origin: 'appointment',
          stalledDays: 91,
        },
      ],
    });
    expect(html).toContain('01/08/2026 (nomeação, sem movimentação)');
    expect(html).toContain('>91<');
  });
});
