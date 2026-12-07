import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from '@fielddesk/ui/components/item';
import { MapPin } from 'lucide-react';
import type { ReactNode } from 'react';
import { t } from '@/lib/helpers/translate.helper.js';

// Without an area there is nothing to read: the Prospecção invites to register one (`action` opens or leads to it).
export function AreaInvitation({ action }: { action?: ReactNode }) {
  return (
    <Item variant="muted">
      <MapPin aria-hidden="true" className="size-4" />
      <ItemContent>
        <ItemTitle>{t('register_area')}</ItemTitle>
        <ItemDescription className="line-clamp-none">{t('register_area_description')}</ItemDescription>
      </ItemContent>
      {action && <ItemActions>{action}</ItemActions>}
    </Item>
  );
}
