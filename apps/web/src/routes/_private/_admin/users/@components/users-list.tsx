import { Button } from '@ethica/ui/components/button';
import { ItemDescription, ItemTitle } from '@ethica/ui/components/item';
import { Check, Copy, ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { practiceLabel } from '@/components/practice-field.js';
import { apiUrl } from '@/lib/api/client.api.js';
import { initials } from '@/lib/helpers/initials.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import type { UserDirectoryEntry } from '../@query/user-directory.js';
import { PermissionsDialog } from './permissions-dialog.js';

// REG-08: the team as a portrait grid (editorial team page). A single grid, managers first; each
// person has the 3:4 portrait (account photo in grayscale or initials, ACC-09), the name, the role
// in small caps and, under a rule, the details: practice (AD-322) and e-mail with a copy button.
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

function UserCard({ user, featured }: { user: UserDirectoryEntry; featured: boolean }) {
  const [ajustando, setAjustando] = useState(false);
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
      <ItemDescription className="mt-1 line-clamp-1 font-mono text-[11px] tracking-wider uppercase">
        {roles}
      </ItemDescription>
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
        <div className="flex min-w-0 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-3">
          <dt className="shrink-0 sm:w-14">
            <ItemDescription className="text-xs opacity-60">{t('permissions')}</ItemDescription>
          </dt>
          <dd className="min-w-0">
            {/* Admin has everything and has no matrix (AD-137). */}
            {user.role.includes('admin') ? (
              <ItemTitle className="text-xs font-normal">{t('total')}</ItemTitle>
            ) : (
              <Button type="button" size="xs" variant="ghost" className="-ml-2" onClick={() => setAjustando(true)}>
                <ShieldCheck aria-hidden="true" />
                {t('edit')}
              </Button>
            )}
          </dd>
        </div>
      </dl>
      {ajustando && <PermissionsDialog user={user} onClose={() => setAjustando(false)} />}
    </li>
  );
}

export function UsersList({ users }: { users: UserDirectoryEntry[] }) {
  const isManager = (user: UserDirectoryEntry) => user.role.includes('manager');
  const sorted = [...users.filter(isManager), ...users.filter((user) => !isManager(user))];
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
      {sorted.map((user) => (
        <UserCard key={user.id} user={user} featured={isManager(user)} />
      ))}
    </ul>
  );
}
