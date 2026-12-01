import { Button } from '@ethica/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@ethica/ui/components/dropdown-menu';
import { ItemDescription, ItemTitle } from '@ethica/ui/components/item';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Copy, Ellipsis } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/confirm-dialog.js';
import { practiceLabel } from '@/components/practice-field.js';
import { apiUrl } from '@/lib/api/client.api.js';
import { initials } from '@/lib/helpers/initials.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { sessionQuery } from '@/query/session.js';
import { deleteMemberMutation, memberActiveMutation, type UserDirectoryEntry } from '../@query/user-directory.js';
import { MemberDialog } from './member-dialog.js';

// REG-08: the team as a portrait grid (editorial team page). A single grid, managers first; each
// person has the 3:4 portrait (account photo in grayscale or initials, ACC-09), the name, the role
// in small caps with the member menu (edit, deactivate or reactivate, delete) and, under a rule, the details: practice
// (AD-322) and e-mail with a copy button.
// With no user detail screen, the blocks are static.
// Click feedback: the icon switches from Copy to Check (scale + opacity +
// blur) and comes back by itself; the button sinks a little while pressed.
const COPIED_MS = 1500;
const ICON_SWAP = 'absolute transition-[opacity,transform,filter] duration-200 ease-out';

function CopyEmailButton({ email }: { email: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(email);
      toast.success(t('copied'));
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), COPIED_MS);
    } catch {
      toast.error(t('action_error'));
    }
  }

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className="relative shrink-0 transition-transform duration-150 active:scale-90 motion-reduce:transition-none"
      aria-label={t('copy_email')}
      onClick={handleCopy}
    >
      <Copy
        aria-hidden="true"
        className={`${ICON_SWAP} ${copied ? 'scale-50 opacity-0 blur-[2px]' : 'scale-100 opacity-100 blur-0'}`}
      />
      <Check
        aria-hidden="true"
        className={`${ICON_SWAP} ${copied ? 'scale-100 opacity-100 blur-0' : 'scale-50 opacity-0 blur-[2px]'}`}
      />
      <span aria-hidden="true" className="size-3.5" />
    </Button>
  );
}

type MemberAction = 'edit' | 'deactivate' | 'delete';

// MEM-01/02/04: the member's actions; reactivating needs no confirmation (nothing is lost).
function MemberMenu({ user, onAction }: { user: UserDirectoryEntry; onAction: (action: MemberAction) => void }) {
  const queryClient = useQueryClient();
  const reactivate = useMutation({
    ...memberActiveMutation(queryClient),
    onSuccess: () => toast.success(t('saved_successfully')),
    onError: (error) => toast.error(error.message),
  });
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button type="button" size="sm" variant="outline" className="shrink-0" aria-label={t('more_actions')} />
        }
      >
        <Ellipsis aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {/* Profile and matrix are a member's; another admin already has everything (AD-137). */}
        {!user.role.includes('admin') && (
          <DropdownMenuItem onClick={() => onAction('edit')}>{t('edit')}</DropdownMenuItem>
        )}
        {user.active ? (
          <DropdownMenuItem onClick={() => onAction('deactivate')}>{t('deactivate')}</DropdownMenuItem>
        ) : (
          <DropdownMenuItem
            disabled={reactivate.isPending}
            onClick={() => reactivate.mutate({ userId: user.id, active: true })}
          >
            {t('reactivate')}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem variant="destructive" onClick={() => onAction('delete')}>
          {t('delete')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// Deactivating keeps the history and can be undone; deleting cannot (AD-333).
function MemberConfirm({
  user,
  action,
  onClose,
}: {
  user: UserDirectoryEntry;
  action: 'deactivate' | 'delete';
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const options = {
    onSuccess: () => {
      toast.success(t('saved_successfully'));
      onClose();
    },
  };
  const deactivate = useMutation({ ...memberActiveMutation(queryClient), ...options });
  const remove = useMutation({ ...deleteMemberMutation(queryClient), ...options });
  const mutation = action === 'delete' ? remove : deactivate;
  return (
    <ConfirmDialog
      title={t(action === 'delete' ? 'delete_person_question' : 'deactivate_person_question')}
      description={`${user.name} — ${t(action === 'delete' ? 'delete_person_description' : 'deactivate_person_description')}`}
      confirmLabel={t(action)}
      pending={mutation.isPending}
      errorMessage={mutation.error?.message}
      onConfirm={() =>
        action === 'delete' ? remove.mutate(user.id) : deactivate.mutate({ userId: user.id, active: false })
      }
      onClose={onClose}
    />
  );
}

function UserCard({ user, featured, self }: { user: UserDirectoryEntry; featured: boolean; self: boolean }) {
  const [action, setAction] = useState<MemberAction | null>(null);
  const roles = [...user.role.map((role) => t(role)), ...(user.active ? [] : [t('inactive')])].join(' · ');
  return (
    <li className="group min-w-0" data-testid={featured ? 'featured-user' : undefined}>
      <div className="bg-muted flex aspect-[3/4] items-center justify-center overflow-hidden rounded-md">
        {user.avatar ? (
          <img
            src={apiUrl(user.avatar)}
            alt={user.name}
            className="size-full object-cover object-top contrast-110 grayscale transition duration-500 group-hover:contrast-125 motion-reduce:transition-none"
          />
        ) : (
          <ItemDescription className="text-5xl font-medium tracking-tight">{initials(user.name)}</ItemDescription>
        )}
      </div>
      <ItemTitle className="mt-5 line-clamp-1 text-lg tracking-tight">{user.name}</ItemTitle>
      <div className="mt-1 flex min-h-7 min-w-0 items-center justify-between gap-2">
        <ItemDescription className="line-clamp-1 font-mono text-[11px] tracking-wider uppercase">
          {roles}
        </ItemDescription>
        {/* Nobody deactivates or deletes themselves (AD-148, AD-333). */}
        {!self && <MemberMenu user={user} onAction={setAction} />}
      </div>
      <dl className="mt-3 grid gap-1.5 border-t pt-3 text-xs">
        <div className="flex min-w-0 flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-3">
          <dt className="shrink-0 sm:w-14">
            <ItemDescription className="text-xs opacity-60">{t('practice')}</ItemDescription>
          </dt>
          <dd className="min-w-0">
            <ItemTitle className="text-xs font-normal">{practiceLabel(user.practice)}</ItemTitle>
          </dd>
        </div>
        <div className="flex min-w-0 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-3">
          <dt className="shrink-0 sm:w-14">
            <ItemDescription className="text-xs opacity-60">{t('email')}</ItemDescription>
          </dt>
          <dd className="flex w-full min-w-0 flex-1 items-center justify-between gap-2">
            <ItemDescription
              className="line-clamp-none block min-w-0 truncate whitespace-nowrap text-xs"
              title={user.email}
            >
              {user.email}
            </ItemDescription>
            <CopyEmailButton email={user.email} />
          </dd>
        </div>
      </dl>
      {action === 'edit' && <MemberDialog user={user} onClose={() => setAction(null)} />}
      {(action === 'deactivate' || action === 'delete') && (
        <MemberConfirm user={user} action={action} onClose={() => setAction(null)} />
      )}
    </li>
  );
}

export function UsersList({ users }: { users: UserDirectoryEntry[] }) {
  const selfId = useQuery(sessionQuery).data?.user.id;
  const isManager = (user: UserDirectoryEntry) => user.role.includes('manager');
  const sorted = [...users.filter(isManager), ...users.filter((user) => !isManager(user))];
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
      {sorted.map((user) => (
        <UserCard key={user.id} user={user} featured={isManager(user)} self={user.id === selfId} />
      ))}
    </ul>
  );
}
