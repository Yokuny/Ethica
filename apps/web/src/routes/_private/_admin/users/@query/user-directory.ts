import type { Permissions, Practice, Role, UpdateMember } from '@fielddesk/contracts';
import { type QueryClient, queryOptions } from '@tanstack/react-query';
import { del, get, patch, post } from '@/lib/api/client.api.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { userKeys } from '@/query/user.js';

// REG-07/08 (AD-071): users screen directory and pending invites, admin only. Single
// consumer, hence local; the key lives under userKeys.all to be invalidated together.
export type UserDirectoryEntry = {
  id: string;
  name: string;
  email: string;
  role: Array<'admin' | 'manager' | 'operator'>;
  // Effective matrix (AD-137): admin with everything.
  permissions: Permissions;
  active: boolean;
  practice: Practice;
  createdAt: string;
  // Versioned photo path (ACC-09), missing without a photo.
  avatar?: string;
};

export const userDirectoryQuery = queryOptions({
  queryKey: [...userKeys.all, 'directory'] as const,
  queryFn: async (): Promise<UserDirectoryEntry[]> => {
    const res = await get<UserDirectoryEntry[]>('/auth/users/directory');
    if (!res.success || !res.data) throw new Error(res.message ?? t('load_error'));
    return res.data;
  },
});

export type PendingInvite = {
  id: string;
  email: string;
  role: Role;
  permissions?: Permissions;
  createdAt: string;
  expiresAt: string;
};

export const pendingInvitesQuery = queryOptions({
  queryKey: [...userKeys.all, 'pending-invites'] as const,
  queryFn: async (): Promise<PendingInvite[]> => {
    const res = await get<PendingInvite[]>('/tenant/invites');
    if (!res.success || !res.data) throw new Error(res.message ?? t('load_error'));
    return res.data;
  },
});

const done = (res: { success: boolean; message?: string }) => {
  if (!res.success) throw new Error(res.message ?? t('action_error'));
};

// Member management (AD-148, AD-333): every change refreshes the whole team (directory and invites).
const refresh = (queryClient: QueryClient) => ({
  onSettled: () => queryClient.invalidateQueries({ queryKey: userKeys.all }),
});

export const updateMemberMutation = (queryClient: QueryClient) => ({
  mutationFn: async ({ userId, ...data }: UpdateMember & { userId: string }) =>
    done(await patch(`/auth/users/${userId}`, data)),
  ...refresh(queryClient),
});

export const memberActiveMutation = (queryClient: QueryClient) => ({
  mutationFn: async ({ userId, active }: { userId: string; active: boolean }) =>
    done(await patch(`/auth/users/${userId}/active`, { active })),
  ...refresh(queryClient),
});

export const deleteMemberMutation = (queryClient: QueryClient) => ({
  mutationFn: async (userId: string) => done(await del(`/auth/users/${userId}`)),
  ...refresh(queryClient),
});

// The resend is the invite again: the API revokes the pending one and issues another (FND-13).
// A message back means the invite was saved but the e-mail did not go out (202, FND-12).
export const resendInviteMutation = (queryClient: QueryClient) => ({
  mutationFn: async ({ email, role, permissions }: PendingInvite): Promise<string | undefined> => {
    const res = await post('/tenant/invites', { email, role, permissions });
    done(res);
    return res.message;
  },
  ...refresh(queryClient),
});

export const cancelInviteMutation = (queryClient: QueryClient) => ({
  mutationFn: async (id: string) => done(await del(`/tenant/invites/${id}`)),
  ...refresh(queryClient),
});
