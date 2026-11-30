import { type LeadStatus, OPEN_LEAD_STATUSES, type Side } from '@ethica/contracts';
import type { IndicatorVariant } from '@ethica/ui/components/badge';
import { ItemDescription, ItemTitle } from '@ethica/ui/components/item';
import type { ColumnDef } from '@tanstack/react-table';
import { FileText } from 'lucide-react';
import { TableIdentity, TableStack, TableStatus } from '@/components/data-table.js';
import { sideLabel } from '@/components/party-labels.js';
import { formatDisplayDate } from '@/lib/helpers/displayTime.helper.js';
import { formatDate } from '@/lib/helpers/formatDate.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import type { AssistanceItem } from '@/query/prospecting.js';

export const LEAD_STATUS_VARIANT: Record<LeadStatus, IndicatorVariant> = {
  new: 'info',
  analyzing: 'violet',
  contacted: 'orange',
  proposal_sent: 'cyan',
  closed: 'success',
  discarded: 'neutral',
};

// Labor courts say reclamante/reclamada; the others, autor/réu.
export const courtType = (court: string) => (court.startsWith('TRT') ? 'labor' : 'civil');
const toDate = (day: string) => new Date(`${day}T12:00:00`);

// "Retorno hoje" / "Retorno atrasado": the follow-up date of an open lead reached (display time zone).
export function followUp(item: AssistanceItem, today = formatDisplayDate(new Date())) {
  const day = item.lead?.followUpOn;
  if (!day || !(OPEN_LEAD_STATUSES as readonly LeadStatus[]).includes(item.lead?.status ?? 'new') || day > today)
    return undefined;
  return day === today ? 'follow_up_today' : 'follow_up_overdue';
}

// Search shortcuts of a lawyer (name + OAB), opened by the person in a new tab.
export function lawyerSearches(lawyer: { name: string; oab: string }) {
  const query = [`"${lawyer.name}"`, lawyer.oab && `OAB ${lawyer.oab}`].filter(Boolean).join(' ');
  const google = (q: string) => `https://www.google.com/search?q=${encodeURIComponent(q)}`;
  return [
    { label: 'Google', href: google(query) },
    { label: 'Instagram', href: google(`${query} site:instagram.com`) },
    { label: 'LinkedIn', href: google(`${query} site:linkedin.com`) },
  ];
}

function PartiesCell({ item }: { item: AssistanceItem }) {
  const sides = (['plaintiff', 'defendant'] as Side[])
    .map((side) => ({ side, names: item.parties.filter((party) => party.side === side).map((party) => party.name) }))
    .filter(({ names }) => names.length);
  if (!sides.length) return <TableStack tone="muted">—</TableStack>;
  return (
    <div className="flex min-w-44 max-w-56 flex-col gap-1">
      {sides.map(({ side, names }) => (
        <div key={side}>
          <ItemDescription className="text-xs">{sideLabel(side, courtType(item.court))}</ItemDescription>
          <ItemTitle className="font-normal">{names.join(', ')}</ItemTitle>
        </div>
      ))}
    </div>
  );
}

function LawyersCell({ item }: { item: AssistanceItem }) {
  if (!item.lawyers.length) return <TableStack tone="muted">—</TableStack>;
  return (
    <div className="flex min-w-56 max-w-72 flex-col gap-3">
      {item.lawyers.map((lawyer) => (
        <div key={`${lawyer.name}-${lawyer.state}-${lawyer.oab}`} className="flex flex-col gap-1">
          <ItemTitle className="font-normal">{lawyer.name}</ItemTitle>
          <ItemDescription className="text-xs line-clamp-none">
            {[
              lawyer.oab && `OAB/${lawyer.state} ${lawyer.oab}`,
              lawyer.side && sideLabel(lawyer.side, courtType(item.court)),
            ]
              .filter(Boolean)
              .join(' · ')}
          </ItemDescription>
          <div className="flex flex-wrap items-center gap-2">
            {lawyerSearches(lawyer).map((search) => (
              <ItemDescription
                key={search.label}
                className="link text-xs"
                render={
                  // biome-ignore lint/a11y/useAnchorContent: the text comes from ItemDescription's children.
                  <a
                    href={search.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(event) => event.stopPropagation()}
                  />
                }
              >
                {search.label}
              </ItemDescription>
            ))}
            {lawyer.workedWith > 0 && (
              <TableStatus variant="success">{`${t('worked_together_before')} (${lawyer.workedWith})`}</TableStatus>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

// Columns of the "Para assistente técnico" list; the order (follow-up reached, then shortest window) is the server's.
export const assistanceColumns: ColumnDef<AssistanceItem, unknown>[] = [
  {
    id: 'process',
    header: t('process'),
    cell: ({ row }) => (
      <TableIdentity icon={FileText} title={row.original.processNumber} description={row.original.className} />
    ),
  },
  {
    id: 'stage',
    header: t('stage'),
    cell: ({ row }) => (
      <TableStack width="fit" description={`${t('to')} ${formatDate(toDate(row.original.stage.closesOn))}`}>
        {t(row.original.lead?.stage ?? row.original.stage.stage)}
      </TableStack>
    ),
  },
  {
    id: 'specialty',
    header: t('specialty'),
    cell: ({ row }) => {
      const { specialties, impediment } = row.original;
      return (
        <div className="flex flex-wrap gap-2">
          {specialties.length ? (
            specialties.map((specialty) => <TableStatus key={specialty}>{t(specialty)}</TableStatus>)
          ) : (
            <TableStatus variant="warning">{t('specialty_to_confirm')}</TableStatus>
          )}
          {impediment && <TableStatus variant="error">{t('possible_impediment')}</TableStatus>}
        </div>
      );
    },
  },
  {
    id: 'division',
    header: t('court_division'),
    cell: ({ row }) => {
      const { court, division } = row.original;
      const place = `${division.city}/${division.state}`;
      return (
        <TableStack
          width="text"
          description={division.distanceKm === undefined ? place : `${place} · ${division.distanceKm} km`}
        >
          {`${court} · ${division.name}`}
        </TableStack>
      );
    },
  },
  { id: 'parties', header: t('parties'), cell: ({ row }) => <PartiesCell item={row.original} /> },
  { id: 'lawyers', header: t('lawyers'), cell: ({ row }) => <LawyersCell item={row.original} /> },
  {
    id: 'expert',
    header: t('court_expert'),
    cell: ({ row }) =>
      row.original.experts.length ? (
        <div className="flex min-w-44 max-w-56 flex-col gap-1">
          {row.original.experts.map((expert) => (
            <TableStack key={expert.name} description={expert.reserve ? t('in_reserve') : expert.registration}>
              {expert.name}
            </TableStack>
          ))}
        </div>
      ) : (
        <TableStack tone="muted">—</TableStack>
      ),
  },
  {
    id: 'status',
    header: t('situation'),
    cell: ({ row }) => {
      const status = row.original.lead?.status ?? 'new';
      const reached = followUp(row.original);
      return (
        <div className="flex flex-col items-start gap-1">
          <div className="flex flex-wrap gap-2">
            <TableStatus variant={LEAD_STATUS_VARIANT[status]}>{t(status)}</TableStatus>
            {reached && (
              <TableStatus variant={reached === 'follow_up_today' ? 'warning' : 'error'}>{t(reached)}</TableStatus>
            )}
          </div>
          {row.original.lead?.user && (
            <ItemDescription className="text-xs whitespace-nowrap">{row.original.lead.user.name}</ItemDescription>
          )}
        </div>
      );
    },
  },
];
