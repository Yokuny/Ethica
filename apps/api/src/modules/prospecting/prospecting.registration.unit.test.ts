import { describe, expect, it } from 'vitest';
import { sameRegistration } from './prospecting.registration.js';

describe('sameRegistration', () => {
  it('ignores the council, the punctuation and where the UF is written', () => {
    expect(sameRegistration('CREA-SC 184822-0', 'sc1848220')).toBe(true);
    expect(sameRegistration('CREA-SC 184822-0', 'CREA 184822-0/SC')).toBe(true);
    expect(sameRegistration('CRM/SP 12.345', 'CRM 12345/SP')).toBe(true);
    expect(sameRegistration('crm-sp 12345', 'CRMSP12345')).toBe(true);
    expect(sameRegistration('CRESS/ES 777', 'es 777')).toBe(true);
    expect(sameRegistration('CREFITO-3 1234 F', 'CREFITO 31234')).toBe(true);
  });

  it('compares only the digits when one side has no UF', () => {
    expect(sameRegistration('12345', 'CRM/SP 12.345')).toBe(true);
    expect(sameRegistration('CRM 12345', 'CRM/RJ 12345')).toBe(true);
  });

  it('tells apart other UFs, other digits and empty registrations', () => {
    expect(sameRegistration('CRM/SP 12345', 'CRM/RJ 12345')).toBe(false);
    expect(sameRegistration('CREA 184822-0/SC', 'CREA-PR 1848220')).toBe(false);
    expect(sameRegistration('CRM/SP 12.345', '99999')).toBe(false);
    expect(sameRegistration('CRM/SP', 'CRM/SP')).toBe(false);
  });
});
