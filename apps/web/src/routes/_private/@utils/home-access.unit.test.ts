import { describe, expect, it } from 'vitest';
import type { SessionView } from '@/query/session.js';
import { HOME_SECTIONS } from '../@consts/home-sections.js';
import { canAccessHomeSection, moduleFromRoute } from './home-access.js';

const prospecting = HOME_SECTIONS.find((section) => section.to === '/prospecting');
const session = (permissions: SessionView['permissions']): SessionView => ({
  user: { id: 'u1', name: 'A', email: 'a@b.com' },
  role: ['operator'],
  permissions,
});

describe('Prospecção no menu', () => {
  it('aparece para quem vê a Prospecção e some para quem não vê', () => {
    if (!prospecting) throw new Error('missing section');
    expect(canAccessHomeSection(prospecting, session({ prospecting: ['view'] }))).toBe(true);
    expect(canAccessHomeSection(prospecting, session({ expert_cases: ['view'] }))).toBe(false);
  });

  it('as telas da Prospecção pertencem ao módulo prospecting', () => {
    expect(moduleFromRoute('/prospecting')).toBe('prospecting');
    expect(moduleFromRoute('/prospecting/areas')).toBe('prospecting');
  });
});
