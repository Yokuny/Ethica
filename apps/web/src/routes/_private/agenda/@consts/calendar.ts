import type { AppointmentType, CalendarEntryType } from '@fielddesk/contracts';

export const ALL_FILTER_VALUE = '__all__';
export const CALENDAR_VIEWS = ['day', 'week', 'month'] as const;
export const DEFAULT_VIEW = 'month';
export const DEFAULT_DURATION_MINUTES = 60;

// The color of a calendar item comes only from its type (nobody picks it): the chip and the
// legend dot in the type filter, a tone derived from the theme in theme.css (`tone-*`).
export const TYPE_COLORS: Record<AppointmentType | CalendarEntryType, { chip: string; dot: string }> = {
  inspection: { chip: 'tone-violet hover:brightness-95', dot: 'bg-tone-violet' },
  technical_inspection: { chip: 'tone-indigo hover:brightness-95', dot: 'bg-tone-indigo' },
  appraisal: { chip: 'tone-orange hover:brightness-95', dot: 'bg-tone-orange' },
  expert_examination: { chip: 'tone-fuchsia hover:brightness-95', dot: 'bg-tone-fuchsia' },
  hearing: { chip: 'tone-sky hover:brightness-95', dot: 'bg-tone-sky' },
  meeting: { chip: 'tone-cyan hover:brightness-95', dot: 'bg-tone-cyan' },
  other: { chip: 'tone-neutral hover:brightness-95', dot: 'bg-subtle-foreground' },
  deadline: { chip: 'tone-amber hover:brightness-95', dot: 'bg-tone-amber' },
  income: { chip: 'tone-success hover:brightness-95', dot: 'bg-tone-success' },
  receipt: { chip: 'tone-teal hover:brightness-95', dot: 'bg-tone-teal' },
  expense: { chip: 'tone-rose hover:brightness-95', dot: 'bg-tone-rose' },
};
