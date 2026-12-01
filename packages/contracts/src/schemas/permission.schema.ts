import { z } from 'zod';
import type { Role } from '../types.js';

// Per-member permission matrix (AD-137): module → actions. The admin has everything and is the only one
// who manages users, office, activity log and permissions — those areas stay outside the matrix.
export const PERMISSION_MODULES = [
  'expert_cases',
  'parties',
  'court_divisions',
  'agenda',
  'expert_reports',
  'report_templates',
  'finance',
  'reports',
  'prospecting',
] as const;
export type PermissionModule = (typeof PERMISSION_MODULES)[number];

// Accessing and viewing are a single action: without `view` the module disappears from the menu.
export const PERMISSION_ACTIONS = ['view', 'create', 'update', 'delete'] as const;
export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];

// Actions each module has: court divisions are a base shared by all offices, so nobody deletes one.
export const PERMISSION_MODULE_ACTIONS: Record<PermissionModule, readonly PermissionAction[]> = {
  expert_cases: PERMISSION_ACTIONS,
  parties: PERMISSION_ACTIONS,
  court_divisions: ['view', 'create', 'update'],
  agenda: PERMISSION_ACTIONS,
  expert_reports: PERMISSION_ACTIONS,
  report_templates: PERMISSION_ACTIONS,
  finance: PERMISSION_ACTIONS,
  reports: PERMISSION_ACTIONS,
  prospecting: PERMISSION_ACTIONS,
};

export type Permissions = Partial<Record<PermissionModule, PermissionAction[]>>;

const actionsSchema = (module: PermissionModule) =>
  z
    .array(z.enum(PERMISSION_MODULE_ACTIONS[module] as [PermissionAction, ...PermissionAction[]]))
    .max(PERMISSION_MODULE_ACTIONS[module].length)
    .refine((actions) => new Set(actions).size === actions.length, 'ação repetida')
    .refine((actions) => !actions.length || actions.includes('view'), 'inserir, editar e excluir exigem ver');

export const permissionsSchema = z
  .object(
    Object.fromEntries(PERMISSION_MODULES.map((module) => [module, actionsSchema(module).optional()])) as {
      [K in PermissionModule]: z.ZodOptional<ReturnType<typeof actionsSchema>>;
    },
  )
  .strict();

// Member edit by the admin (MEM-01): name, profile and matrix at once; the admin is not edited here.
export const updateMemberSchema = z
  .object({
    name: z.string().trim().min(3, 'nome muito curto').max(80, 'nome muito longo'),
    role: z.enum(['manager', 'operator']),
    permissions: permissionsSchema,
  })
  .strict();
export type UpdateMember = z.infer<typeof updateMemberSchema>;

// Deactivate or reactivate a member (MEM-02).
export const memberActiveSchema = z.object({ active: z.boolean() }).strict();
export type MemberActive = z.infer<typeof memberActiveSchema>;

const TUDO: PermissionAction[] = ['view', 'create', 'update', 'delete'];
const WITHOUT_DELETE: PermissionAction[] = ['view', 'create', 'update'];

export const ALL_PERMISSIONS: Permissions = Object.fromEntries(
  PERMISSION_MODULES.map((module) => [module, [...PERMISSION_MODULE_ACTIONS[module]]]),
);

// Profile presets, the same as the fixed roles of AD-107: manager with everything except deleting
// a case; operator without finance, without deleting a case and only reading report templates.
export const PROFILE_PERMISSIONS: Record<Exclude<Role, 'admin'>, Permissions> = {
  manager: { ...ALL_PERMISSIONS, expert_cases: WITHOUT_DELETE, prospecting: ['view', 'update'] },
  operator: {
    expert_cases: WITHOUT_DELETE,
    parties: WITHOUT_DELETE,
    court_divisions: ['view'],
    agenda: TUDO,
    expert_reports: TUDO,
    report_templates: ['view'],
    reports: ['view'],
    prospecting: ['view', 'update'],
  },
};

// A matrix saved before a module or an action was removed may still carry it: drop it instead of migrating.
const dropMissingActions = (permissions: Permissions): Permissions =>
  Object.fromEntries(
    PERMISSION_MODULES.flatMap((module) => {
      const actions = permissions[module];
      return actions ? [[module, actions.filter((action) => PERMISSION_MODULE_ACTIONS[module].includes(action))]] : [];
    }),
  );

// Admin has everything; the others use the saved matrix or, without it, the role preset.
export const effectivePermissions = (role: Role[], permissions?: Permissions): Permissions => {
  if (role.includes('admin')) return ALL_PERMISSIONS;
  if (permissions) return dropMissingActions(permissions);
  if (role.includes('manager')) return PROFILE_PERMISSIONS.manager;
  if (role.includes('operator')) return PROFILE_PERMISSIONS.operator;
  return {};
};

export const hasPermission = (permissions: Permissions, module: PermissionModule, action: PermissionAction): boolean =>
  permissions[module]?.includes(action) === true;
