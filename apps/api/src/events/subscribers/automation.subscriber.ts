import * as automationService from '../../modules/automation/automation.service.js';
import { domainEventBus } from '../event-bus.js';

// Service deleted (AD-338): its court tracking leaves with it.
export const registerAutomationSubscriber = (): void => {
  domainEventBus.on('case:deleted', async ({ tenantId, caseId }) => {
    await automationService.removeByCase(tenantId, caseId);
  });
};
