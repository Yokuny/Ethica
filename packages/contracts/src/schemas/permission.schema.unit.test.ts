import { describe, expect, it } from 'vitest';
import {
  ALL_PERMISSIONS,
  effectivePermissions,
  hasPermission,
  PERMISSION_MODULE_ACTIONS,
  PERMISSION_MODULES,
  PROFILE_PERMISSIONS,
  permissionsSchema,
} from './permission.schema.js';

describe('matriz de permissões (AD-137)', () => {
  it('admin tem tudo, mesmo com matriz gravada', () => {
    expect(effectivePermissions(['admin'], { expert_cases: ['view'] })).toEqual(ALL_PERMISSIONS);
    for (const module of PERMISSION_MODULES)
      for (const action of PERMISSION_MODULE_ACTIONS[module])
        expect(hasPermission(ALL_PERMISSIONS, module, action)).toBe(true);
  });

  it('membro sem matriz gravada usa o preset do papel', () => {
    expect(effectivePermissions(['operator'])).toEqual(PROFILE_PERMISSIONS.operator);
    expect(effectivePermissions(['manager'])).toEqual(PROFILE_PERMISSIONS.manager);
    expect(effectivePermissions([])).toEqual({});
  });

  it('a matriz gravada vence o preset', () => {
    const permissions = effectivePermissions(['operator'], { finance: ['view'] });
    expect(hasPermission(permissions, 'finance', 'view')).toBe(true);
    expect(hasPermission(permissions, 'expert_cases', 'view')).toBe(false);
  });

  it('presets reproduzem os papéis da AD-107', () => {
    expect(hasPermission(PROFILE_PERMISSIONS.operator, 'finance', 'view')).toBe(false);
    expect(hasPermission(PROFILE_PERMISSIONS.operator, 'report_templates', 'create')).toBe(false);
    expect(hasPermission(PROFILE_PERMISSIONS.operator, 'expert_cases', 'delete')).toBe(false);
    expect(hasPermission(PROFILE_PERMISSIONS.manager, 'finance', 'update')).toBe(true);
    expect(hasPermission(PROFILE_PERMISSIONS.manager, 'expert_cases', 'delete')).toBe(false);
  });

  it('a Prospecção vem sem fechar nem descartar para gerente e operador', () => {
    expect(PROFILE_PERMISSIONS.manager.prospecting).toEqual(['view', 'update']);
    expect(PROFILE_PERMISSIONS.operator.prospecting).toEqual(['view', 'update']);
    expect(ALL_PERMISSIONS.prospecting).toEqual(['view', 'create', 'update', 'delete']);
  });

  it('varas não têm excluir', () => {
    expect(ALL_PERMISSIONS.court_divisions).toEqual(['view', 'create', 'update']);
    expect(PROFILE_PERMISSIONS.manager.court_divisions).toEqual(['view', 'create', 'update']);
  });

  it('recusa ação que o módulo não tem', () => {
    expect(permissionsSchema.safeParse({ court_divisions: ['view', 'delete'] }).success).toBe(false);
  });

  it('matriz gravada com ação que o módulo não tem perde a ação', () => {
    const permissions = effectivePermissions(['operator'], { court_divisions: ['view', 'delete'] });
    expect(permissions.court_divisions).toEqual(['view']);
  });

  it('matriz gravada com módulo que não existe mais perde o módulo', () => {
    const permissions = effectivePermissions(['operator'], { old_module: ['view'], agenda: ['view'] } as never);
    expect(permissions).toEqual({ agenda: ['view'] });
  });

  it('recusa ação sem ver, ação repetida e módulo desconhecido', () => {
    expect(permissionsSchema.safeParse({ expert_cases: ['create'] }).success).toBe(false);
    expect(permissionsSchema.safeParse({ expert_cases: ['view', 'view'] }).success).toBe(false);
    expect(permissionsSchema.safeParse({ users: ['view'] }).success).toBe(false);
    expect(permissionsSchema.safeParse({ expert_cases: ['view', 'update'], agenda: [] }).success).toBe(true);
  });
});
