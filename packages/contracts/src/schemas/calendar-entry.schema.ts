import type { AppointmentStatus, AppointmentType } from './appointment.schema.js';
import { calendarEventId } from './calendar-link.schema.js';
import { caseLabel } from './case.schema.js';
import type { NotificationStatus } from './notification.schema.js';
import type { TransactionKind, TransactionStatus } from './transaction.schema.js';

// All-day agenda entries sent by other modules (AEV-01, AD-169): each origin (a notification, a
// transaction) replaces its own entries on every change. A timed entry (the perícia of a case) becomes
// an appointment instead.
export const CALENDAR_ENTRY_SOURCES = ['notification', 'transaction'] as const;
export type CalendarEntrySource = (typeof CALENDAR_ENTRY_SOURCES)[number];

export const CALENDAR_ENTRY_TYPES = ['deadline', 'income', 'expense', 'receipt'] as const;
export type CalendarEntryType = (typeof CALENDAR_ENTRY_TYPES)[number];
// Finance types: only whoever sees finance gets them (AD-137).
export const FINANCE_ENTRY_TYPES: readonly CalendarEntryType[] = ['income', 'expense', 'receipt'];

// Done = deadline filed or transaction settled; paid or canceled entries stay on the day (AEV-03).
export const CALENDAR_ENTRY_STATUS = ['open', 'done', 'missed', 'canceled'] as const;
export type CalendarEntryStatus = (typeof CALENDAR_ENTRY_STATUS)[number];

export type CalendarEntryInput = {
  type: CalendarEntryType;
  title: string;
  date: string;
  status: CalendarEntryStatus;
  amountCents?: number;
};

// A deadline or an alert is an all-day `deadline` entry (AD-266); suggestions and notices have no day.
const NOTIFICATION_STATUS_ENTRY: Partial<Record<NotificationStatus, CalendarEntryStatus>> = {
  pending: 'open',
  filed: 'done',
  missed: 'missed',
  done: 'done',
  canceled: 'canceled',
};

export const notificationAgendaEntries = (notification: {
  title: string;
  dueDate: string;
  status: NotificationStatus;
}): CalendarEntryInput[] => [
  {
    type: 'deadline',
    title: notification.title,
    date: notification.dueDate,
    status: NOTIFICATION_STATUS_ENTRY[notification.status] ?? 'open',
  },
];

// The due day of the transaction and, for a fee, each installment on the day it hit the account.
export const transactionAgendaEntries = (transaction: {
  kind: TransactionKind;
  description: string;
  amountCents: number;
  dueDate: string;
  status: TransactionStatus;
  installments?: { amountCents: number; date: string }[];
}): CalendarEntryInput[] => [
  {
    type: transaction.kind,
    title: transaction.description,
    date: transaction.dueDate,
    status: transaction.status === 'settled' ? 'done' : transaction.status === 'canceled' ? 'canceled' : 'open',
    amountCents: transaction.amountCents,
  },
  // An annulled entry (AD-200) keeps its installments, but they count nowhere.
  ...(transaction.status === 'canceled' ? [] : (transaction.installments ?? [])).map((installment) => ({
    type: 'receipt' as const,
    title: transaction.description,
    date: installment.date,
    status: 'done' as const,
    amountCents: installment.amountCents,
  })),
];

// Items of the external calendars (iCal link and Google Calendar, GAG-02): the same title, description and location
// in both. Pure: receives the appointments (already without the canceled ones), the pending deadlines and the summary
// of their cases.
const TYPE_LABEL: Record<AppointmentType, string> = {
  inspection: 'Vistoria',
  technical_inspection: 'Inspeção',
  appraisal: 'Avaliação',
  expert_examination: 'Perícia',
  hearing: 'Audiência',
  meeting: 'Reunião',
  other: 'Outro',
};

type ExternalCaseSummary = { processNumber?: string; subject: string; plaintiff?: string; defendant?: string };

export type ExternalCalendarInput = {
  appointments: {
    id: string;
    type: AppointmentType;
    title: string;
    start: Date;
    end: Date;
    location?: string;
    notes?: string;
    caseId?: string;
    status: AppointmentStatus;
  }[];
  deadlines: { id: string; title: string; dueDate: string; notes?: string; caseId?: string }[];
  summaries: Map<string, ExternalCaseSummary>;
};

// `key` is the id of the event in Google (`calendarEventId`). An appointment has a time; a deadline is a day (AD-103).
export type ExternalCalendarItem = {
  key: string;
  id: string;
  title: string;
  description: string;
  location?: string;
  done: boolean;
} & ({ kind: 'appointment'; start: Date; end: Date } | { kind: 'deadline'; day: string });

const description = (type: string, title: string, summary?: ExternalCaseSummary, notes?: string): string => {
  const parties =
    summary && (summary.plaintiff || summary.defendant)
      ? [summary.plaintiff, summary.defendant].filter(Boolean).join(' × ')
      : '';
  return [
    `Tipo: ${type}`,
    `Título: ${title}`,
    summary ? `Processo: ${caseLabel(summary)}` : '',
    parties ? `Partes: ${parties}` : '',
    notes ? `Observações: ${notes}` : '',
  ]
    .filter(Boolean)
    .join('\n');
};

export const externalCalendarItems = ({
  appointments,
  deadlines,
  summaries,
}: ExternalCalendarInput): ExternalCalendarItem[] => [
  ...appointments.map((item) => ({
    kind: 'appointment' as const,
    key: calendarEventId('appointment', item.id),
    id: item.id,
    title: item.title,
    description: description(
      TYPE_LABEL[item.type],
      item.title,
      item.caseId ? summaries.get(item.caseId) : undefined,
      item.notes,
    ),
    ...(item.location ? { location: item.location } : {}),
    start: item.start,
    end: item.end,
    done: item.status === 'done',
  })),
  ...deadlines.map((deadline) => ({
    kind: 'deadline' as const,
    key: calendarEventId('deadline', deadline.id),
    id: deadline.id,
    title: `Prazo: ${deadline.title}`,
    description: description(
      'Prazo',
      deadline.title,
      deadline.caseId ? summaries.get(deadline.caseId) : undefined,
      deadline.notes,
    ),
    day: deadline.dueDate,
    done: false,
  })),
];
