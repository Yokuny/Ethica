import type { CalendarEntryInput, CalendarEntrySource } from '@ethica/contracts';
import type { FileStorage } from '../providers/file-storage.js';

// AD-039: in-process domain events. Only side effects whose result the
// HTTP response does not use become events — fire-and-forget.
export interface CaseFixedFeesPayload {
  tenantId: string;
  caseId: string;
  // Process number or, without one, the object (AD-158).
  caseLabel: string;
  amountCents: number;
  // Fixed by the court or contracted by the party that hired the technical assistant (AD-135).
  category: 'fixed_fees' | 'contracted_fees';
  // Payment given at registration (AD-176): a receipt of the income on the payoff date.
  received?: { amountCents: number; date: string };
}

// Case created (AD-264): the delivery date informed at registration becomes its "Entrega do laudo"
// (or "Entrega do serviço") deadline in the notifications module.
export interface CaseCreatedPayload {
  tenantId: string;
  caseId: string;
  delivery?: { title: string; dueDate: string; notes?: string };
}

// Case deleted: whoever keeps data linked to it (reports, AD-126) deletes its own. The storage of the request
// that deleted it goes along, so the files of that data leave too (AD-332).
export interface CaseDeletedPayload {
  tenantId: string;
  caseId: string;
  storage?: FileStorage;
}

// Agenda by events (AD-169): an origin (notification, transaction, case) sends all its agenda entries on every
// change and the agenda replaces the previous ones (an empty list removes them). `inspection` is the perícia
// date of a case (AD-160, AEV-04): timed, it becomes the case's perícia appointment.
export interface AgendaEntriesSyncedPayload {
  tenantId: string;
  source: CalendarEntrySource | 'case';
  originId: string;
  caseId?: string;
  entries: CalendarEntryInput[];
  inspection?: { title: string; date: string; time: string; location?: string };
}

// A member deleted from the office (AD-333): whatever is only theirs in other modules leaves too.
export interface UserDeletedPayload {
  tenantId: string;
  userId: string;
}

export type DomainEventMap = {
  'agenda:entries_synced': AgendaEntriesSyncedPayload;
  'case:created': CaseCreatedPayload;
  'case:fixed_fees': CaseFixedFeesPayload;
  'case:deleted': CaseDeletedPayload;
  'user:deleted': UserDeletedPayload;
};

export type DomainEventName = keyof DomainEventMap;
