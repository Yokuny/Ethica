import * as prospectingService from '../../modules/prospecting/prospecting.service.js';
import { domainEventBus } from '../event-bus.js';

// A member deleted from the office (AD-333): their leads and areas are personal and leave with them.
// A service deleted (AD-338): the lead that became it stays, without the link.
export const registerProspectingSubscriber = (): void => {
  domainEventBus.on('user:deleted', async ({ tenantId, userId }) => {
    await prospectingService.deleteByUser(tenantId, userId);
  });
  domainEventBus.on('case:deleted', async ({ tenantId, caseId }) => {
    await prospectingService.unlinkCase(tenantId, caseId);
  });
};
