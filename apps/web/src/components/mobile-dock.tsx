import { useSidebar } from '@fielddesk/ui/components/sidebar';
import { Link, useLocation } from '@tanstack/react-router';
import { BriefcaseBusiness, CalendarDays, Home, MapPinned, Menu } from 'lucide-react';
import { t } from '@/lib/helpers/translate.helper.js';
import { cn } from '@/lib/utils.js';

const tileClassName = cn(
  'flex flex-1 flex-col items-center justify-start gap-1 px-0.5 pt-2.5 text-center leading-tight',
  'font-medium text-[11px] text-muted-foreground transition-colors',
  'data-[status=active]:text-impact data-[status=active]:[&>svg]:text-highlight',
);
// The active tab: label in the impact ink (small text asks for more contrast than the accent gives), icon in the accent.
const activeClassName = 'text-impact [&>svg]:text-highlight';

// Mobile navigation: daily-use destinations, open to any tenant
// role, and "Menu", which opens the sidebar (drawer) with the rest. On desktop the
// navigation is the shell sidebar (_private/route.tsx); this dock hides at md:.
export function MobileDock() {
  const { toggleSidebar } = useSidebar();
  const pathname = useLocation().pathname;
  return (
    <nav
      aria-label={t('main_navigation')}
      className="fixed inset-x-0 bottom-0 z-50 flex h-16 items-stretch justify-around border-t bg-card/95 pb-[env(safe-area-inset-bottom)] supports-backdrop-filter:bg-card/85 supports-backdrop-filter:backdrop-blur-md md:hidden"
    >
      <Link to="/" activeOptions={{ exact: true }} className={tileClassName}>
        <Home className="size-5" />
        {t('home')}
      </Link>
      <Link
        to="/expert-cases"
        data-tour="/expert-cases"
        className={cn(tileClassName, pathname.startsWith('/expert-cases') && activeClassName)}
      >
        <BriefcaseBusiness className="size-5" />
        {t('expert_cases')}
      </Link>
      <Link to="/agenda" data-tour="/agenda" className={tileClassName}>
        <CalendarDays className="size-5" />
        {t('agenda')}
      </Link>
      {/* Field (AD-128): the phone screen during the inspection; the automation stays in the Menu. */}
      <Link
        to="/field"
        data-tour="/field"
        className={cn(tileClassName, pathname.startsWith('/field') && activeClassName)}
      >
        <MapPinned className="size-5" />
        {t('logistics')}
      </Link>
      <button type="button" data-tour="menu" onClick={toggleSidebar} className={tileClassName}>
        <Menu className="size-5" />
        {t('menu')}
      </button>
    </nav>
  );
}
