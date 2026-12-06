import { useCallback, useSyncExternalStore } from "react";
import { presenceStore, type PresenceStore } from "./presenceStore";

/**
 * React hook to observe real-time online status for a specific user.
 * Feeds from presenceStore (which is updated live via WebSocket "presence" events)
 * with initial fallback from REST data.
 */
export function useUserPresence(
  userId: number | null | undefined,
  initialOnline?: boolean,
  store: PresenceStore = presenceStore,
): boolean | undefined {
  // If initialOnline is provided and no live event has arrived, seed it
  if (userId != null && initialOnline !== undefined) {
    store.seed(userId, initialOnline);
  }

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (userId == null) return () => {};
      return store.subscribe(userId, () => {
        onStoreChange();
      });
    },
    [userId, store],
  );

  const getSnapshot = useCallback(() => {
    if (userId == null) return undefined;
    const cached = store.getPresence(userId);
    return cached !== undefined ? cached : initialOnline;
  }, [userId, initialOnline, store]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
