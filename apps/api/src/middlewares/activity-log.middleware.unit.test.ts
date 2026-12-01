import { describe, expect, it } from 'vitest';
import { describeRequest } from './activity-log.middleware.js';

const ID = '6650f1a2b3c4d5e6f7a8b9c0';
const CNJ = '0001234-56.2025.5.12.0001';

describe('descreverRequisicao — diário de bordo (AD-134)', () => {
  it.each([
    ['POST', '/expert-cases', { module: 'expert_cases', action: 'create' }],
    ['PATCH', `/expert-cases/${ID}`, { module: 'expert_cases', action: 'update', recordId: ID }],
    [
      'POST',
      '/notifications',
      { module: 'expert_cases', action: 'create', resource: 'notifications', recordId: undefined },
    ],
    [
      'PATCH',
      `/notifications/${ID}`,
      { module: 'expert_cases', action: 'update', resource: 'notifications', recordId: ID },
    ],
    ['POST', '/expert-cases/import/csv', { module: 'expert_cases', action: 'import', resource: 'csv' }],
    ['POST', `/expert-reports/${ID}/complete`, { module: 'expert_reports', action: 'complete', recordId: ID }],
    [
      'PUT',
      `/expert-reports/templates/${ID}/sections/${ID}`,
      { module: 'report_templates', action: 'update', resource: 'sections' },
    ],
    ['POST', `/finance/entries/${ID}/installments`, { module: 'finance', action: 'create', resource: 'installments' }],
    ['PUT', `/inspections/${ID}`, { module: 'agenda', action: 'update', resource: undefined }],
    ['POST', `/agenda/${ID}/notice`, { module: 'agenda', action: 'notify' }],
    ['GET', '/documents/export', { module: 'office', action: 'export' }],
    ['PUT', '/tenant/office', { module: 'office', action: 'update' }],
    ['POST', '/tenant/invites', { module: 'users', action: 'create' }],
    ['PATCH', `/auth/users/${ID}`, { module: 'users', action: 'update' }],
    ['PATCH', `/auth/users/${ID}/active`, { module: 'users', action: 'update', resource: 'active' }],
    ['DELETE', `/auth/users/${ID}`, { module: 'users', action: 'delete' }],
    ['DELETE', `/tenant/invites/${ID}`, { module: 'users', action: 'delete' }],
    ['PATCH', '/me/profile', { module: 'account', action: 'update', resource: 'profile' }],
    ['PUT', `/prospecting/leads/${CNJ}`, { module: 'prospecting', action: 'update', resource: 'leads' }],
    ['POST', `/prospecting/leads/${CNJ}/discard`, { module: 'prospecting', action: 'update', resource: 'leads' }],
    ['POST', `/prospecting/leads/${CNJ}/close`, { module: 'prospecting', action: 'update', resource: 'leads' }],
  ])('%s %s', (method, path, esperado) => {
    expect(describeRequest(method, path)).toMatchObject(esperado);
  });

  it.each([
    ['GET', '/expert-cases'],
    ['GET', `/expert-reports/${ID}/pdf`],
    ['PATCH', '/me/preferences'],
    ['POST', `/agenda/${ID}/geocode`],
    ['POST', '/auth/signin'],
    ['POST', '/invites/abc/accept'],
  ])('não registra %s %s', (method, path) => {
    expect(describeRequest(method, path)).toBeUndefined();
  });
});
