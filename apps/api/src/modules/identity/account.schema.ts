import type { PasskeyView, Practice, UpdateAvatar, UpdateProfile } from '@fielddesk/contracts';
import { idSchema, updateAvatarSchema, updateProfileSchema } from '@fielddesk/contracts';
import type { RequestHandler } from 'express';
import { z } from 'zod';

export type { PasskeyView, UpdateAvatar, UpdateProfile };
export { updateAvatarSchema, updateProfileSchema };

export type AccountRouterDeps = { validToken: RequestHandler };

// ACC-06: `avatar` is the versioned photo path (GET /auth/users/:id/avatar?v=…),
// missing when the person has no photo. DOC-01: professional data, missing when empty.
export type AccountView = {
  name: string;
  // AD-322: always there for a user; missing only on the registered signatory of a report (not a user).
  practice?: Practice;
  avatar?: string;
  cpf?: string;
  professionalRegistration?: string;
  education?: string;
  // Only the technical responsible has one (AD-162); goes in the report footer (AD-206).
  phone?: string;
};

// PRZ-03: owner of the iCal feed link — active user, with a role, from a non-suspended tenant.
export type FeedOwner = { userId: string; tenantId: string };

// APA-08: one of the person's own devices.
export const passkeyIdParamSchema = z.object({ id: idSchema }).strict();
