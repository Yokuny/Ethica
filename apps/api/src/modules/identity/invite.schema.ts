import type { AcceptInvite, CreateInvite, Permissions, Role } from '@fielddesk/contracts';
import { acceptInviteSchema, createInviteSchema, idSchema, inviteTokenParamSchema } from '@fielddesk/contracts';
import type { MailProvider } from '@fielddesk/mail';
import type { RequestHandler } from 'express';
import { z } from 'zod';

export type { AcceptInvite, CreateInvite, Permissions, Role };
// MOD-08: input schemas and module types in a single place.
export { acceptInviteSchema, createInviteSchema, inviteTokenParamSchema };

export type InviteMailDeps = { mailProvider: MailProvider; inviteBaseUrl: string };
export type InviteRouterDeps = InviteMailDeps & { validToken: RequestHandler };

export type InviteResult = { id: string; sent: boolean };

export type CreateInviteInput = {
  tenant: string;
  email: string;
  role: Role;
  permissions?: Permissions;
  tokenHash: string;
  expiresAt: Date;
  invitedBy: string;
};

export type InvitePeek = { tenantName: string; email: string };

export type InviteWithTenant = {
  id: string;
  tenant: string;
  tenantName: string;
  email: string;
  role: Role;
  permissions?: Permissions;
  status: 'pending' | 'accepted' | 'revoked';
  expiresAt: Date;
};

// MEM-03: a pending invite of the office, with what the resend needs (profile and matrix).
export const inviteIdParamSchema = z.object({ id: idSchema }).strict();

export type PendingInvite = {
  id: string;
  email: string;
  role: Role;
  permissions?: Permissions;
  createdAt: string;
  expiresAt: string;
};
