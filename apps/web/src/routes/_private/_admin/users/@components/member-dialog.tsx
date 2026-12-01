import { type Permissions, PROFILE_PERMISSIONS } from '@ethica/contracts';
import { Button } from '@ethica/ui/components/button';
import { Input } from '@ethica/ui/components/input';
import { ItemDescription } from '@ethica/ui/components/item';
import { Label } from '@ethica/ui/components/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@ethica/ui/components/select';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { FormDialog } from '@/components/form-dialog.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { type UserDirectoryEntry, updateMemberMutation } from '../@query/user-directory.js';
import { PermissionsMatrix } from './permissions-matrix.js';

const MEMBER_ROLES = ['manager', 'operator'] as const;
type MemberRole = (typeof MEMBER_ROLES)[number];

// MEM-01: the admin edits a member's name, profile and matrix at once (AD-137); applies on their next
// request. Changing the profile brings its preset to the matrix, which the admin adjusts before saving.
export function MemberDialog({ user, onClose }: { user: UserDirectoryEntry; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(user.name);
  const [role, setRole] = useState<MemberRole>(user.role.includes('manager') ? 'manager' : 'operator');
  const [permissions, setPermissions] = useState<Permissions>(user.permissions);
  const mutation = useMutation({
    ...updateMemberMutation(queryClient),
    onSuccess: () => {
      toast.success(t('saved_successfully'));
      onClose();
    },
  });
  return (
    <FormDialog size="lg" title={t('edit')} description={user.email} onClose={onClose}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="member-name">{t('name')}</Label>
          <Input
            id="member-name"
            value={name}
            disabled={mutation.isPending}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div className="grid gap-2">
          <Label>{t('role')}</Label>
          <Select
            items={MEMBER_ROLES.map((value) => ({ value, label: t(value) }))}
            value={role}
            disabled={mutation.isPending}
            onValueChange={(value) => {
              if (!value) return;
              setRole(value);
              setPermissions(PROFILE_PERMISSIONS[value]);
            }}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MEMBER_ROLES.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(value)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <PermissionsMatrix value={permissions} onChange={setPermissions} disabled={mutation.isPending} />
      {mutation.error && (
        <ItemDescription role="alert" className="text-destructive line-clamp-none">
          {mutation.error.message}
        </ItemDescription>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" disabled={mutation.isPending} onClick={onClose}>
          {t('cancel')}
        </Button>
        <Button
          type="button"
          disabled={mutation.isPending}
          onClick={() => mutation.mutate({ userId: user.id, name, role, permissions })}
        >
          {t('save')}
        </Button>
      </div>
    </FormDialog>
  );
}
