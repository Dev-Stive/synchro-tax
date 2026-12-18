import { useQuery } from '@tanstack/react-query';

import { notificationsKeys } from '@/lib/state/query-keys';

import { notificationsApi } from '../notifications/api';

/** Loads the current user's notification preview with a short cache window. */
export function useNotificationsQuery(userId: string | null, limit = 4) {
  return useQuery({
    queryKey: notificationsKeys.notifications.list({ userId, limit }),
    queryFn: () => notificationsApi.list(limit),
    enabled: Boolean(userId),
    staleTime: 60_000,
  });
}
