import type { PermissionAction, PermissionModule } from '@ethica/contracts';

// Matrix translation keys (AD-137): literals, so the dictionary checks each one.
export const PERMISSION_MODULE_KEY: Record<PermissionModule, string> = {
  expert_cases: 'expert_cases',
  parties: 'parties',
  court_divisions: 'court_divisions',
  agenda: 'agenda',
  expert_reports: 'reports_and_opinions',
  report_templates: 'report_templates',
  finance: 'finance',
  reports: 'reports',
  prospecting: 'prospecting',
};

export const PERMISSION_ACTION_KEY: Record<PermissionAction, string> = {
  view: 'permission_view',
  create: 'permission_create',
  update: 'permission_update',
  delete: 'permission_delete',
};

// Prospecting reads `create` as closing a lead and `delete` as discarding it.
export const permissionActionKey = (module: PermissionModule, action: PermissionAction): string => {
  if (module === 'prospecting' && action === 'create') return 'permission_close';
  if (module === 'prospecting' && action === 'delete') return 'permission_discard';
  return PERMISSION_ACTION_KEY[action];
};
