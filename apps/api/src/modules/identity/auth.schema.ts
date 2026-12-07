import type {
  AccessKeyVerify,
  DeviceKind,
  MemberActive,
  PasskeyResponse,
  Permissions,
  Practice,
  Signup,
  TenantUser,
  UpdateMember,
} from '@fielddesk/contracts';
import {
  accessKeyRequestSchema,
  accessKeyVerifySchema,
  idSchema,
  memberActiveSchema,
  passkeyRegisterOptionsSchema,
  passkeyResponseSchema,
  signupSchema,
  updateMemberSchema,
} from '@fielddesk/contracts';
import type { MailProvider } from '@fielddesk/mail';
import type { RequestHandler } from 'express';
import { z } from 'zod';

export type {
  AccessKeyVerify,
  DeviceKind,
  MemberActive,
  PasskeyResponse,
  Permissions,
  Practice,
  Signup,
  TenantUser,
  UpdateMember,
};
// MOD-08: input schemas and module types in a single place.
export {
  accessKeyRequestSchema,
  accessKeyVerifySchema,
  memberActiveSchema,
  passkeyRegisterOptionsSchema,
  passkeyResponseSchema,
  signupSchema,
  updateMemberSchema,
};

// Tenant directory. `active=true` returns only who can get new work
// (assignee selector); without it the list also brings the inactive ones, which still
// show up in filters of old data.
export const listUsersQuerySchema = z.object({ active: z.enum(['true', 'false']).optional() }).strict();
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;

// REG-07 (AD-071): full directory, admin only — no parameters.
export const userDirectoryQuerySchema = z.object({}).strict();

// ACC-06: photo of a user from the session tenant.
export const userIdParamSchema = z.object({ id: idSchema }).strict();

// `accessUrl`: screen that receives the link of the access key e-mail (`/auth`).
export type AuthRouterDeps = { validToken: RequestHandler; mailProvider: MailProvider; accessUrl: string };

export type UserForSignin = {
  id: string;
  tenant?: string;
  active: boolean;
};

// `avatar`: versioned photo path (ACC-06), missing without a photo.
export type UserView = { id: string; name: string; email: string; practice: Practice; avatar?: string };

// `automationUntil` and `prospectingUntil`: the Automação Datajud (AD-275) and the Prospecção (AD-329) are on until
// this instant; absent = without the module.
export type TenantView = {
  id: string;
  name: string;
  status: string;
  automationUntil?: string;
  prospectingUntil?: string;
};

export type SessionView = {
  tenant?: TenantView;
  user: UserView;
  role: TenantUser['role'];
  // Effective matrix (AD-137): the web hides what the API will reject.
  permissions: Permissions;
};

// MOD-07: batch read for other modules (order, conversation, card)
// to resolve a user name (e.g. who approved/rejected an Order) without a
// segunda consulta por item.
export type UserNameSummary = { id: string; name: string };

// The member an admin action touched; name and e-mail label the activity log line (AD-134).
export type MemberLabel = { id: string; name: string; email: string };

// Directory for selectors and to find the assignee photo on the front (ACC-06).
export type UserSummary = UserNameSummary & { avatar?: string };

// What the prospecting needs of each member: the practice and, of an expert, the registration to tell homonyms apart.
export type MemberPractice = {
  id: string;
  name: string;
  active: boolean;
  practice: Practice;
  professionalRegistration?: string;
};

export type UserAvatarImage = { contentType: string; data: Buffer };

// REG-07 (AD-071): row of the user directory of the admin screen. Never
// carries a password or session data.
export type UserDirectoryEntry = {
  id: string;
  name: string;
  email: string;
  role: TenantUser['role'];
  // Effective matrix (AD-137): admin with everything, member with the saved one or the profile preset.
  permissions: Permissions;
  active: boolean;
  practice: Practice;
  // ISO 8601 (UTC): when the person joined the team.
  createdAt: string;
  avatar?: string;
};
