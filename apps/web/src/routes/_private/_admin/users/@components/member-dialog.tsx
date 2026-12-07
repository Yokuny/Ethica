import { PROFILE_PERMISSIONS, type UpdateMember, updateMemberSchema } from '@fielddesk/contracts';
import { Button } from '@fielddesk/ui/components/button';
import { Form, FormField } from '@fielddesk/ui/components/form';
import { ItemDescription } from '@fielddesk/ui/components/item';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { DefaultFormLayout } from '@/components/default-form-layout.js';
import { FormDialog } from '@/components/form-dialog.js';
import { SelectField, TextField } from '@/components/form-fields.js';
import { toast } from '@/lib/helpers/toast.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { type UserDirectoryEntry, updateMemberMutation } from '../@query/user-directory.js';
import { PermissionsMatrix } from './permissions-matrix.js';

const MEMBER_ROLES = ['manager', 'operator'] as const;

// MEM-01: the admin edits a member's name, profile and matrix at once (AD-137); applies on their next
// request. Changing the profile brings its preset to the matrix, which the admin adjusts before saving.
export function MemberDialog({ user, onClose }: { user: UserDirectoryEntry; onClose: () => void }) {
  const queryClient = useQueryClient();
  const save = useMutation(updateMemberMutation(queryClient));
  const form = useForm<UpdateMember>({
    resolver: zodResolver(updateMemberSchema),
    defaultValues: {
      name: user.name,
      role: user.role.includes('manager') ? 'manager' : 'operator',
      permissions: user.permissions,
    },
  });

  function onSubmit(data: UpdateMember) {
    save.mutate(
      { userId: user.id, ...data },
      {
        onSuccess: () => {
          toast.success(t('saved_successfully'));
          onClose();
        },
      },
    );
  }

  return (
    <FormDialog size="lg" title={t('edit')} description={user.email} onClose={onClose}>
      <Form {...form}>
        <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-6">
          <DefaultFormLayout
            layout="vertical"
            sections={[
              {
                title: t('profile'),
                fields: [
                  <TextField
                    key="name"
                    control={form.control}
                    name="name"
                    label={t('name')}
                    placeholder={t('full_name')}
                    required
                  />,
                  <SelectField
                    key="role"
                    control={form.control}
                    name="role"
                    label={t('role')}
                    placeholder={t('role')}
                    items={MEMBER_ROLES.map((value) => ({ value, label: t(value) }))}
                    onValueChange={(role) =>
                      form.setValue('permissions', PROFILE_PERMISSIONS[role as (typeof MEMBER_ROLES)[number]])
                    }
                    required
                  />,
                ],
              },
            ]}
          />
          <FormField
            control={form.control}
            name="permissions"
            render={({ field }) => (
              <PermissionsMatrix value={field.value} onChange={field.onChange} disabled={save.isPending} />
            )}
          />
          {save.error && (
            <ItemDescription role="alert" className="text-destructive line-clamp-none">
              {save.error.message}
            </ItemDescription>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" disabled={save.isPending} onClick={onClose}>
              {t('cancel')}
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {t('save')}
            </Button>
          </div>
        </form>
      </Form>
    </FormDialog>
  );
}
