import {
  PERMISSION_ACTIONS,
  PERMISSION_MODULE_ACTIONS,
  PERMISSION_MODULES,
  type PermissionAction,
  type PermissionModule,
  type Permissions,
} from '@fielddesk/contracts';
import { ItemDescription } from '@fielddesk/ui/components/item';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fielddesk/ui/components/table';
import { Checkbox } from '@/components/checkbox.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { PERMISSION_ACTION_KEY, PERMISSION_MODULE_KEY, permissionActionKey } from '../@consts/permissions-labels.js';

// Member module × action matrix (AD-137), in the invite and in Users. Checking create, update
// or delete checks view; unchecking view clears the row (the API rejects an action without view).
export function togglePermission(
  permissions: Permissions,
  module: PermissionModule,
  action: PermissionAction,
  checked: boolean,
): Permissions {
  const current = new Set(permissions[module] ?? []);
  if (checked) {
    current.add(action);
    current.add('view');
  } else if (action === 'view') {
    current.clear();
  } else {
    current.delete(action);
  }
  return { ...permissions, [module]: PERMISSION_MODULE_ACTIONS[module].filter((item) => current.has(item)) };
}

export function PermissionsMatrix({
  value,
  onChange,
  disabled,
}: {
  value: Permissions;
  onChange: (permissions: Permissions) => void;
  disabled?: boolean;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t('module')}</TableHead>
          {PERMISSION_ACTIONS.map((action) => (
            <TableHead key={action}>{t(PERMISSION_ACTION_KEY[action])}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {PERMISSION_MODULES.map((module) => (
          <TableRow key={module}>
            <TableCell>
              <ItemDescription>{t(PERMISSION_MODULE_KEY[module])}</ItemDescription>
            </TableCell>
            {PERMISSION_ACTIONS.map((action) => (
              <TableCell key={action}>
                {PERMISSION_MODULE_ACTIONS[module].includes(action) && (
                  <div className="flex items-center gap-2">
                    <Checkbox
                      aria-label={`${t(PERMISSION_MODULE_KEY[module])}: ${t(permissionActionKey(module, action))}`}
                      checked={value[module]?.includes(action) ?? false}
                      disabled={disabled}
                      onCheckedChange={(checked) => onChange(togglePermission(value, module, action, checked === true))}
                    />
                    {permissionActionKey(module, action) !== PERMISSION_ACTION_KEY[action] && (
                      <ItemDescription>{t(permissionActionKey(module, action))}</ItemDescription>
                    )}
                  </div>
                )}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
