import { describe, expect, it } from 'vitest';
import { calendarEventId, calendarLinkCodeSchema } from './calendar-link.schema.js';

const objectId = '6a1f0c3e9b2d4e5f60718293';

describe('calendarEventId', () => {
  it('uses only the letters a–v and the digits the Google Calendar accepts as event id', () => {
    for (const kind of ['appointment', 'deadline'] as const) {
      const id = calendarEventId(kind, objectId);
      expect(id).toBe(`${kind}${objectId}`);
      expect(id).toMatch(/^[a-v0-9]{5,1024}$/);
    }
  });
});

describe('calendarLinkCodeSchema', () => {
  it('takes the code and the state and refuses any other key', () => {
    expect(calendarLinkCodeSchema.safeParse({ code: '4/abc', state: 'x.y.z' }).success).toBe(true);
    expect(calendarLinkCodeSchema.safeParse({ code: '', state: 'x.y.z' }).success).toBe(false);
    expect(calendarLinkCodeSchema.safeParse({ code: '4/abc', state: 'x', tenantId: '1' }).success).toBe(false);
  });
});
