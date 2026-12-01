import * as reportService from '../../modules/documents/report.service.js';
import { domainEventBus } from '../event-bus.js';

// Case deleted: its reports go with it (AD-126), with their files and quota.
export const registerDocumentsSubscriber = (): void => {
  domainEventBus.on('case:deleted', async ({ tenantId, caseId, storage }) => {
    await reportService.deleteByCase(storage, tenantId, caseId);
  });
};
