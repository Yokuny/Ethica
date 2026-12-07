import { Button } from '@fielddesk/ui/components/button';
import { ItemDescription, ItemTitle } from '@fielddesk/ui/components/item';
import type { ColumnDef } from '@tanstack/react-table';
import { Check, FileText } from 'lucide-react';
import { TableIdentity, TableRowAction, TableRowActions, TableStack, TableStatus } from '@/components/data-table.js';
import { formatDate } from '@/lib/helpers/formatDate.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import type { ExpertItem } from '@/query/prospecting.js';

const ROLE_LABEL = { nominated: 'nominated_person', reserve: 'in_reserve' } as const;

export type ExpertRowActions = {
  isSeen: (id: string) => boolean;
  toggleSeen: (id: string) => void;
  // Without `expert_cases:create` there is no "Cadastrar serviço".
  onRegister?: (item: ExpertItem) => void;
};

// Columns of the "Para perito" list (newest publication first, the server's order). The row actions come from the
// table's `meta`: the cells are kept between renders, so a closure here would keep the first "Vi".
export const expertColumns: ColumnDef<ExpertItem, unknown>[] = [
  {
    id: 'people',
    header: t('court_expert'),
    cell: ({ row }) => (
      <div className="flex min-w-44 max-w-56 flex-col gap-2">
        {row.original.matches.map((match) => (
          <div key={match.userId} className="flex flex-col items-start gap-1">
            <ItemTitle className="block font-normal text-pretty">{match.name}</ItemTitle>
            <div className="flex flex-wrap gap-2">
              <TableStatus variant={match.role === 'nominated' ? 'success' : 'info'}>
                {t(ROLE_LABEL[match.role])}
              </TableStatus>
              {match.possibleHomonym && <TableStatus variant="warning">{t('possible_homonym')}</TableStatus>}
            </div>
          </div>
        ))}
      </div>
    ),
  },
  {
    id: 'process',
    header: t('process'),
    cell: ({ row }) => {
      const { processNumber, court, className, division, orgName, impediment } = row.original;
      return (
        <div className="flex flex-col items-start gap-1">
          <TableIdentity icon={FileText} title={processNumber} description={className} />
          <TableStack
            width="text"
            description={division ? `${division.city}/${division.state}` : undefined}
          >{`${court} · ${division?.name ?? orgName}`}</TableStack>
          {impediment && <TableStatus variant="error">{t('impediment')}</TableStatus>}
        </div>
      );
    },
  },
  {
    id: 'day',
    header: t('day'),
    cell: ({ row }) => <TableStack width="fit">{formatDate(new Date(`${row.original.day}T12:00:00`))}</TableStack>,
  },
  {
    id: 'excerpt',
    header: t('excerpt'),
    cell: ({ row }) => (
      <ItemDescription className="line-clamp-4 min-w-64 max-w-md whitespace-normal text-xs">
        {row.original.excerpt}
      </ItemDescription>
    ),
  },
  {
    id: 'actions',
    header: () => <span className="sr-only">{t('actions')}</span>,
    cell: ({ row, table }) => {
      const { isSeen, toggleSeen, onRegister } = table.options.meta as ExpertRowActions;
      const item = row.original;
      const seen = isSeen(item.id);
      // The row opens the process; the buttons here act without opening it.
      return (
        // biome-ignore lint/a11y/noStaticElementInteractions: only stops the row's click, the controls inside are buttons.
        // biome-ignore lint/a11y/useKeyWithClickEvents: same.
        <div className="flex items-center justify-end gap-1" onClick={(event) => event.stopPropagation()}>
          <Button
            type="button"
            size="sm"
            variant={seen ? 'secondary' : 'outline'}
            aria-pressed={seen}
            onClick={() => toggleSeen(item.id)}
          >
            <Check />
            {t('seen')}
          </Button>
          {(item.link || onRegister) && (
            <TableRowActions label={t('actions')}>
              {item.link && (
                <TableRowAction render={<a href={item.link} target="_blank" rel="noopener noreferrer" />}>
                  {t('open_publication')}
                </TableRowAction>
              )}
              {onRegister && <TableRowAction onClick={() => onRegister(item)}>{t('register_service')}</TableRowAction>}
            </TableRowActions>
          )}
        </div>
      );
    },
  },
];
