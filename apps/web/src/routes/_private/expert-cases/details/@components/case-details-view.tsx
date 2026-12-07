import { type CaseProposal, caseFillOf, caseLabel, isCaseClosed, usesContractor } from '@fielddesk/contracts';
import { ItemDescription, ItemTitle } from '@fielddesk/ui/components/item';
import { ArrowUpRight, Building2, FileText, Scale, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { AppLink } from '@/components/app-link.js';
import {
  CASE_STATUS_VARIANT,
  casePhaseLabel,
  caseStatusLabel,
  courtTypeLabel,
  serviceLabel,
  serviceTypeLabel,
} from '@/components/case-labels.js';
import { Panel, PanelGroup } from '@/components/panel.js';
import { sideLabel } from '@/components/party-labels.js';
import { type ProductSpec, ProductSpecs } from '@/components/product-specs.js';
import { RecordHeader, RecordHeading, RecordStat, RecordStats, RecordStatus } from '@/components/record.js';
import { SuggestionButton, SuggestionPreview, suggestionsFor } from '@/components/suggestion-button.js';
import { useFileDownload } from '@/hooks/useFileDownload.js';
import { formatDate } from '@/lib/helpers/formatDate.helper.js';
import { formatMoney } from '@/lib/helpers/money.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { attachmentPath, type CaseRecord } from '@/query/case.js';
import type { NotificationRecord } from '@/query/notification.js';

const day = (value?: string) => (value ? formatDate(new Date(`${value}T12:00:00`)) : undefined);
const money = (value?: number) => (value ? formatMoney(value) : undefined);

type Field = { label: string; value: ReactNode; action?: ReactNode; preview?: ReactNode[] };

// Record page: header with process and status, strip with deadlines and
// fees, and the read groups (court, parties, notes). Outside the perícia (AD-176, AD-310) it shows the contractor
// in place of the court and the parties; the technical assistance also shows them when filled (AD-327). Not filled comes last, dimmed (AD-238): the empty fields close their
// group and the strip, and a group with nothing filled becomes an empty block. The page's own blocks (deadlines,
// reports…) come as `children` into the same `PanelGroup` (AD-312), so an empty one sinks below them all.
// Each suggestion stands beside the data it changes (SGD-01); once `reveal` counts a click (AD-318), it is simulated
// in the field itself, with the new value, the current one struck out and Reject/Approve.
export function CaseDetailsView({
  legalCase,
  canSeeFinance,
  suggestions = [],
  reveal = 0,
  onReveal = () => undefined,
  children,
}: {
  legalCase: CaseRecord;
  canSeeFinance: boolean;
  suggestions?: NotificationRecord[];
  reveal?: number;
  onReveal?: (target: CaseProposal['target']) => void;
  children?: ReactNode;
}) {
  const status = suggestionsFor(suggestions, 'case_status');
  const phase = suggestionsFor(suggestions, 'case_phase');
  // The filling, by the fields the case still has empty: only those are written on Approve.
  const fillOf = (item: NotificationRecord) =>
    item.proposal?.target === 'case_fill' ? caseFillOf(legalCase, item.proposal) : undefined;
  const fill = suggestionsFor(suggestions, 'case_fill');
  const withFill = (field: 'division' | 'docketingDate', value?: ReactNode) => {
    const items = fill.filter((item) => fillOf(item)?.[field]);
    if (!items.length) return value;
    if (!reveal)
      return (
        <span className="flex flex-wrap items-center gap-2">
          {value}
          <SuggestionButton suggestions={items} onClick={() => onReveal('case_fill')} />
        </span>
      );
    return (
      <div className="grid gap-2">
        {items.map((item) => {
          const proposed = fillOf(item)?.[field] ?? '';
          return (
            <SuggestionPreview key={item.id} suggestion={item} decide={field === 'division' || !fillOf(item)?.division}>
              <ItemTitle className="line-clamp-none">{field === 'docketingDate' ? day(proposed) : proposed}</ItemTitle>
            </SuggestionPreview>
          );
        })}
      </div>
    );
  };
  const own = usesContractor(legalCase);
  const client = legalCase.contractor?.name ?? legalCase.parties.find((party) => party.client)?.name;
  const { contractor } = legalCase;
  const { download } = useFileDownload();
  // Filled fields first, then the empty ones dimmed and marked "Não preenchido".
  const arrange = (fields: Field[]): ProductSpec[] => [
    ...fields.filter((field) => field.value),
    ...fields
      .filter((field) => !field.value)
      .map((field) => ({ label: field.label, value: t('not_filled'), muted: true })),
  ];
  const stats: Field[] = [
    { label: t('service_order'), value: legalCase.serviceOrder },
    {
      label: t('service_phase'),
      value: casePhaseLabel(legalCase.phase),
      action: <SuggestionButton suggestions={phase} onClick={() => onReveal('case_phase')} />,
      preview: reveal
        ? phase.map((item) => (
            <SuggestionPreview key={item.id} suggestion={item} current={casePhaseLabel(legalCase.phase)}>
              <RecordStat
                label={t('service_phase')}
                value={item.proposal?.target === 'case_phase' && casePhaseLabel(item.proposal.value)}
              />
            </SuggestionPreview>
          ))
        : undefined,
    },
    { label: own ? t('contracting_date') : t('appointment_date'), value: day(legalCase.nominationDate) },
    { label: t('contracting_party'), value: client },
    // Amounts only for whoever sees finance (AD-137).
    ...(canSeeFinance && !own ? [{ label: t('proposed_fees'), value: money(legalCase.proposedFeesCents) }] : []),
    ...(canSeeFinance
      ? [{ label: own ? t('contracted_fees') : t('fixed_fees'), value: money(legalCase.fixedFeesCents) }]
      : []),
  ];
  type Group = { id: string; name: string; icon: ReactNode; fields: Field[]; reveal?: number };
  const juizo: Group = {
    id: 'juizo',
    name: t('court_header'),
    icon: <Scale />,
    reveal: fill.length ? reveal : 0,
    fields: [
      // The assistance shows the type in the contractor group, and has no sphere (AD-178).
      ...(own
        ? []
        : [
            { label: t('service_type'), value: serviceTypeLabel(legalCase.serviceType) },
            { label: t('sphere'), value: legalCase.courtType && courtTypeLabel(legalCase.courtType) },
          ]),
      { label: t('court'), value: legalCase.court },
      { label: t('court_division'), value: withFill('division', legalCase.division) },
      { label: t('judicial_district'), value: legalCase.district },
      { label: t('lawsuit_filing_date'), value: withFill('docketingDate', day(legalCase.docketingDate)) },
    ],
  };
  const parties: Group = {
    id: 'parties',
    name: t('parties'),
    icon: <Users />,
    fields: legalCase.parties.length
      ? legalCase.parties.map((party) => ({
          label: [sideLabel(party.side, legalCase.courtType), t(party.type), party.client ? t('contracting_party') : '']
            .filter(Boolean)
            .join(' · '),
          value: (
            <AppLink to="/parties/details" search={{ id: party.partyId }}>
              {party.name}
            </AppLink>
          ),
        }))
      : [{ label: t('parties'), value: undefined }],
  };
  // The technical assistance comes from a process (AD-327): court and parties beside the contractor, when filled.
  const assistance = legalCase.serviceType === 'technical_assistance';
  const hasProcess =
    assistance &&
    Boolean(legalCase.court || legalCase.division || legalCase.district || legalCase.docketingDate || fill.length);
  const groups: Group[] = [
    ...(own
      ? [
          {
            id: 'contractor',
            name: t('contractor_data'),
            icon: <Building2 />,
            fields: [
              { label: t('service_type'), value: serviceTypeLabel(legalCase.serviceType) },
              { label: t('name_or_company_name'), value: contractor?.name },
              { label: t('cpf_cnpj'), value: contractor?.document },
              { label: t('phone'), value: contractor?.phone },
              { label: t('email'), value: contractor?.email },
              { label: t('address'), value: contractor?.address },
            ],
          },
        ]
      : []),
    ...(!own || hasProcess ? [juizo] : []),
    ...(!own || (assistance && legalCase.parties.length) ? [parties] : []),
    {
      id: 'notes',
      name: t('notes'),
      icon: <FileText />,
      fields: [
        { label: t('notes'), value: legalCase.notes },
        {
          label: t('folder_link'),
          value: legalCase.folderUrl && (
            <ItemTitle
              render={<a href={legalCase.folderUrl} target="_blank" rel="noreferrer" />}
              className="link inline-flex w-fit items-center gap-2 font-normal"
            >
              {t('open_folder')}
              <ArrowUpRight aria-hidden className="size-3.5 shrink-0" />
            </ItemTitle>
          ),
        },
        {
          label: t('attachments'),
          value: legalCase.attachments.length > 0 && (
            <div className="grid gap-1">
              {legalCase.attachments.map((attachment) => (
                <ItemTitle
                  key={attachment.id}
                  render={
                    <button
                      type="button"
                      onClick={() => void download(attachmentPath(legalCase.id, attachment.id), attachment.name)}
                    />
                  }
                  className="link w-fit text-left font-normal"
                >
                  {attachment.name}
                </ItemTitle>
              ))}
            </div>
          ),
        },
      ],
    },
  ];
  const isFilled = (group: { fields: Field[] }) => group.fields.some((field) => field.value);
  const title = caseLabel(legalCase);
  return (
    <>
      <RecordHeader>
        <RecordHeading icon={<Scale />} label={serviceLabel(legalCase)} title={title} />
        {/* The subject stands on the right under the status, as data of its own (not a pair with the status). */}
        <div className="flex flex-col gap-3 sm:items-end">
          <div className="flex flex-wrap items-center gap-3">
            {reveal && status.length ? (
              status.map((item) =>
                item.proposal?.target === 'case_status' ? (
                  <SuggestionPreview key={item.id} suggestion={item} current={caseStatusLabel(legalCase.status)}>
                    <RecordStatus
                      variant={CASE_STATUS_VARIANT[item.proposal.value]}
                      label={caseStatusLabel(item.proposal.value)}
                      pulse={false}
                    />
                  </SuggestionPreview>
                ) : null,
              )
            ) : (
              <>
                <RecordStatus
                  variant={CASE_STATUS_VARIANT[legalCase.status]}
                  label={caseStatusLabel(legalCase.status)}
                  pulse={legalCase.status === 'active' && !isCaseClosed(legalCase)}
                />
                <SuggestionButton suggestions={status} onClick={() => onReveal('case_status')} />
              </>
            )}
          </div>
          {legalCase.subject !== title && (
            <ItemDescription className="line-clamp-none max-w-sm sm:text-right">{legalCase.subject}</ItemDescription>
          )}
        </div>
      </RecordHeader>
      <RecordStats>
        {[...stats.filter((stat) => stat.value), ...stats.filter((stat) => !stat.value)].map((stat) =>
          stat.preview?.length ? (
            stat.preview
          ) : stat.value ? (
            <RecordStat key={stat.label} label={stat.label} value={stat.value} headerAction={stat.action} />
          ) : (
            <RecordStat key={stat.label} label={stat.label} value="—" hint={t('not_filled')} className="opacity-60" />
          ),
        )}
      </RecordStats>
      <PanelGroup>
        {groups.map((group) => (
          <Panel key={group.id} empty={!isFilled(group)} icon={group.icon} title={group.name} reveal={group.reveal}>
            {isFilled(group) ? (
              <ProductSpecs specs={arrange(group.fields)} />
            ) : (
              <ItemDescription className="line-clamp-none">
                {group.fields.map((field) => field.label).join(' · ')}
              </ItemDescription>
            )}
          </Panel>
        ))}
        {children}
      </PanelGroup>
    </>
  );
}
