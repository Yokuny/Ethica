import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@fielddesk/ui/components/dropdown-menu';
import { ItemDescription, ItemTitle } from '@fielddesk/ui/components/item';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@fielddesk/ui/components/sidebar';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { ChevronsUpDown, Compass, LogOut, Palette, Type, UserRound } from 'lucide-react';
import { useState } from 'react';
import { UserAvatar } from '@/components/user-chip.js';
import { TextSizeOptions } from '@/components/user-menu.text-size.js';
import { ThemeOptions } from '@/components/user-menu.theme.js';
import { post } from '@/lib/api/client.api.js';
import { toast } from '@/lib/helpers/toast.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { clearDevice } from '@/lib/offline/store.js';
import { updatePreferencesMutation } from '@/query/preferences.js';
import { turnPushOff } from '@/query/push.js';
import { type SessionView, sessionKeys } from '@/query/session.js';

// The content (session from the cache, logout mutation) only mounts with the menu
// open: page tests render the shell without a QueryClientProvider and
// never open the menu.
function UserMenuContent() {
  const queryClient = useQueryClient();
  const { setOpenMobile } = useSidebar();
  const navigate = useNavigate();
  const session = queryClient.getQueryData<SessionView>(sessionKeys.detail());

  const signoutMutation = useMutation({
    mutationFn: async () => {
      // AVS-03: this device stops getting the person's push before the session ends.
      await turnPushOff().catch(() => undefined);
      const res = await post('/auth/signout');
      if (!res.success) throw new Error(res.message ?? t('action_error'));
    },
    onSuccess: () => {
      // Data from the previous tenant/user cannot survive in the cache.
      queryClient.clear();
      void clearDevice();
      navigate({ to: '/auth' });
    },
    onError: (error: Error) => toast.error(error.message),
  });
  // Reopens the guided tour (AD-233): it shows while `onboardingDismissed` is false.
  const tourMutation = useMutation({
    ...updatePreferencesMutation(queryClient),
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <>
      {session && (
        <>
          <DropdownMenuGroup>
            <DropdownMenuLabel className="flex flex-col items-start gap-0.5">
              <ItemTitle>{session.user.name}</ItemTitle>
              <ItemDescription className="line-clamp-none">{session.user.email}</ItemDescription>
            </DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
        </>
      )}
      <DropdownMenuItem render={<Link to="/account" />}>
        <UserRound />
        {t('my_account')}
      </DropdownMenuItem>
      <DropdownMenuItem
        onClick={() => {
          // On the phone the menu is a drawer: close it so the tour shows over the page.
          setOpenMobile(false);
          tourMutation.mutate({ onboardingDismissed: false });
        }}
      >
        <Compass />
        {t('view_tour')}
      </DropdownMenuItem>
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          <Type />
          {t('text_size')}
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent>
          <TextSizeOptions />
        </DropdownMenuSubContent>
      </DropdownMenuSub>
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          <Palette />
          {t('theme')}
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent>
          <ThemeOptions />
        </DropdownMenuSubContent>
      </DropdownMenuSub>
      <DropdownMenuItem variant="destructive" onClick={() => signoutMutation.mutate()}>
        <LogOut />
        {t('sign_out')}
      </DropdownMenuItem>
    </>
  );
}

// User in the sidebar footer: account, guided tour, text size, theme and sign out.
export function UserMenu({ name, avatar }: { name: string; avatar?: string }) {
  const [open, setOpen] = useState(false);
  const { isMobile, state } = useSidebar();
  return (
    <SidebarMenu>
      <SidebarMenuItem data-tour="account">
        <DropdownMenu open={open} onOpenChange={setOpen}>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                variant={isMobile || state === 'expanded' ? 'outline' : 'default'}
                size="lg"
                tooltip={name}
                aria-label={t('account')}
                className="group-data-[collapsible=icon]:justify-center"
              />
            }
          >
            <UserAvatar name={name} avatar={avatar} size="sm" />
            <ItemDescription className="text-inherit line-clamp-1 flex-1 group-data-[collapsible=icon]:hidden">
              {name}
            </ItemDescription>
            <ChevronsUpDown aria-hidden className="ml-auto group-data-[collapsible=icon]:hidden" />
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="min-w-56">
            {open && <UserMenuContent />}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
