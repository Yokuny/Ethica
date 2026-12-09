import { ItemDescription } from '@fielddesk/ui/components/item';
import { Kbd } from '@fielddesk/ui/components/kbd';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from '@fielddesk/ui/components/sidebar';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation } from '@tanstack/react-router';
import { Home, PanelLeft, Search } from 'lucide-react';
import { useCallback, useState } from 'react';
import { FieldDeskMark } from '@/components/field-desk-mark.js';
import { UserMenu } from '@/components/user-menu.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { notificationCountQuery } from '@/query/notification.js';
import { useHomePage } from '../@hooks/use-home-page.js';
import type { HomeSection } from '../@interface/home.interface.js';
import { CommandMenu, useCommandMenuShortcut } from './command-menu.js';

// Sidebar groups (AD-208): the routine of the services, the reference records that feed them, and the office
// management with the automation of the processes in court.
const groups: { key: string; destinations: HomeSection['to'][]; heading: string }[] = [
  {
    key: 'work',
    destinations: ['/expert-cases', '/notifications', '/agenda', '/field', '/expert-reports', '/prospecting'],
    heading: 'work',
  },
  { key: 'records', destinations: ['/parties', '/court-divisions'], heading: 'records' },
  {
    key: 'management',
    destinations: ['/finance', '/reports', '/dashboard', '/automation'],
    heading: 'management',
  },
  { key: 'admin', destinations: ['/users', '/office', '/activity-log'], heading: 'settings' },
];

function NavigationLink({
  to,
  titleKey,
  icon: Icon,
  count = 0,
}: Pick<HomeSection, 'to' | 'titleKey' | 'icon'> & { count?: number }) {
  const pathname = useLocation().pathname;
  const sectionPath = `/${to.split('/')[1]}`;
  const label = t(titleKey);
  return (
    <SidebarMenuItem data-tour={to}>
      <SidebarMenuButton
        render={<Link to={to} activeOptions={{ exact: false }} />}
        isActive={pathname === sectionPath || pathname.startsWith(`${sectionPath}/`)}
        tooltip={label}
      >
        <Icon aria-hidden="true" />
        <ItemDescription className="text-inherit line-clamp-none">{label}</ItemDescription>
      </SidebarMenuButton>
      {count > 0 && <SidebarMenuBadge>{count}</SidebarMenuBadge>}
    </SidebarMenuItem>
  );
}

export function WorkspaceNavigation() {
  const pathname = useLocation().pathname;
  const { isMobile, state } = useSidebar();
  const { session, sections } = useHomePage();
  const [searchOpen, setSearchOpen] = useState(false);
  const toggleSearch = useCallback(() => setSearchOpen((open) => !open), []);
  useCommandMenuShortcut(toggleSearch);
  // Notifications show the open ones that already reached their day (AD-282).
  const notificationCount = useQuery(notificationCountQuery).data ?? 0;

  return (
    <>
      <Sidebar
        variant="inset"
        collapsible="icon"
        mobileTitle={t('main_navigation')}
        mobileDescription={session.tenant?.name ?? t('workspace')}
      >
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem className="flex items-center gap-1">
              {/* The map of the Field Desk logo widened into the top of the sidebar, back to the start (AD-369);
                  it fades on the right, where the route goes on. Collapsed, only the trigger stays. */}
              <Link
                to="/"
                aria-label="Field Desk"
                className="min-w-0 flex-1 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring group-data-[collapsible=icon]:hidden"
              >
                <FieldDeskMark
                  variant="banner"
                  className="h-auto w-full [mask-image:linear-gradient(to_right,black_75%,transparent)]"
                />
              </Link>
              {/* Collapsed, the trigger shows its shortcut instead of the panel icon. */}
              <SidebarTrigger label={t('toggle_sidebar')}>
                <PanelLeft aria-hidden="true" className="group-data-[collapsible=icon]:hidden" />
                <Kbd className="hidden group-data-[collapsible=icon]:inline-flex">⌘B</Kbd>
              </SidebarTrigger>
            </SidebarMenuItem>
            <SidebarMenuItem className="mt-1">
              <SidebarMenuButton
                variant={isMobile || state === 'expanded' ? 'outline' : 'default'}
                tooltip={t('go_to')}
                onClick={() => setSearchOpen(true)}
              >
                <Search aria-hidden="true" />
                <ItemDescription className="text-inherit line-clamp-none flex-1">{t('go_to')}</ItemDescription>
                <Kbd>⌘K</Kbd>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>{t('overview')}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    render={<Link to="/" activeOptions={{ exact: true }} />}
                    isActive={pathname === '/'}
                    tooltip={t('home')}
                  >
                    <Home aria-hidden="true" />
                    <ItemDescription className="text-inherit line-clamp-none">{t('home')}</ItemDescription>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          {groups.map(({ key, destinations, heading }) => {
            const items = sections.filter((section) => destinations.includes(section.to));
            if (!items.length) return null;
            return (
              <SidebarGroup key={key} data-tour={key}>
                <SidebarGroupLabel>{t(heading)}</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {items.map((section) => (
                      <NavigationLink
                        key={section.to}
                        {...section}
                        count={section.to === '/notifications' ? notificationCount : 0}
                      />
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            );
          })}
        </SidebarContent>

        <SidebarFooter>
          <UserMenu name={session.user.name} avatar={session.user.avatar} />
        </SidebarFooter>
      </Sidebar>
      <CommandMenu open={searchOpen} onOpenChange={setSearchOpen} sections={sections} />
    </>
  );
}
