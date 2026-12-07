import type { PlanModule } from '@fielddesk/contracts';
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from '@fielddesk/ui/components/item';
import { useQuery } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { AppLink } from '@/components/app-link.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { hasModuleSession, isAdminSession, sessionQuery } from '@/query/session.js';

const TEXTS: Record<PlanModule, { title: string; description: string }> = {
  automation: { title: 'automation_offer_title', description: 'automation_offer_description' },
  prospecting: { title: 'prospecting_offer_title', description: 'prospecting_offer_description' },
};

// Offer of a paid module (Automação, AD-275; Prospecção, AD-329) for the office without it; only the admin pays, so
// only the admin gets the way to the plans that unlock it.
export function PlanOffer({ module }: { module: PlanModule }) {
  const session = useQuery(sessionQuery).data;
  if (!session || hasModuleSession(session, module)) return null;
  return (
    <Item variant="muted">
      <Sparkles aria-hidden="true" className="size-4" />
      <ItemContent>
        <ItemTitle>{t(TEXTS[module].title)}</ItemTitle>
        <ItemDescription className="line-clamp-none">{t(TEXTS[module].description)}</ItemDescription>
      </ItemContent>
      {isAdminSession(session) && (
        <ItemActions>
          <AppLink to="/billing" search={{ upgrade: module }}>
            {t('see_plans')}
          </AppLink>
        </ItemActions>
      )}
    </Item>
  );
}
