import { useQuery } from '@tanstack/react-query';
import { pendingInvitesQuery, userDirectoryQuery } from '../@query/user-directory.js';

export function useUsersPage() {
  const query = useQuery(userDirectoryQuery);
  const invites = useQuery(pendingInvitesQuery);
  return { query, invites: invites.data ?? [] };
}
