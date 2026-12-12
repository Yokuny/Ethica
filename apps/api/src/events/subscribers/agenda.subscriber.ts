import * as appointmentService from '../../modules/agenda/appointment.service.js';
import * as calendarEntryService from '../../modules/agenda/calendar-entry.service.js';
import * as calendarLinkService from '../../modules/agenda/calendar-link.service.js';
import * as inspectionService from '../../modules/agenda/inspection.service.js';
import { domainEventBus } from '../event-bus.js';

// Agenda by events (AD-169): the agenda accepts the entries of every origin. The perícia of a case
// is its appointment (AD-160); the rest are all-day entries replaced by origin.
export const registerAgendaSubscriber = (): void => {
  domainEventBus.on('agenda:entries_synced', async ({ tenantId, source, originId, caseId, entries, inspection }) => {
    if (inspection && caseId) await appointmentService.saveCaseInspection(tenantId, caseId, inspection);
    if (source !== 'case') await calendarEntryService.syncOrigin({ tenantId, source, originId, caseId, entries });
    // Deadlines go to the Google Calendar copies (AD-373); transactions do not.
    if (source === 'notification') await calendarLinkService.requestSync(tenantId);
  });
  domainEventBus.on('case:deleted', async ({ tenantId, caseId }) => {
    await calendarEntryService.deleteNotificationsOfCase(tenantId, caseId);
    // The inspections of its appointments leave too, and the appointments stay without the service (AD-340).
    await inspectionService.deleteByCase(tenantId, caseId);
    await calendarLinkService.requestSync(tenantId);
  });
  // A member deleted from the office: their Google Calendar link goes to cleanup (GAG-04 AC-03).
  domainEventBus.on('user:deleted', async ({ tenantId, userId }) => {
    await calendarLinkService.unlinkUser(tenantId, userId);
  });
};
