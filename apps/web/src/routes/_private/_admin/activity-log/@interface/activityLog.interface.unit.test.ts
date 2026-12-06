import { describe, expect, it } from 'vitest';
import { activityLogSearchSchema } from './activityLog.interface.js';

describe('busca do Histórico de auditoria', () => {
  it('aceita os filtros em lista que a própria tela grava na URL', () => {
    expect(activityLogSearchSchema.parse({ action: ['delete'], module: ['finance'] })).toMatchObject({
      action: ['delete'],
      module: ['finance'],
    });
  });

  it('filtro escrito à mão fora do formato abre a lista sem ele, sem tela de erro', () => {
    const search = activityLogSearchSchema.parse({ action: 'delete', module: ['x'] });
    expect(search).toMatchObject({ page: 1, limit: 20 });
    expect(search.action).toBeUndefined();
    expect(search.module).toBeUndefined();
  });
});
