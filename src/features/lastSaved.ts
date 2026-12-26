import { type QueryClient, skipToken, useQuery } from "@tanstack/react-query";

/** The key of the items that were changed last in a workspace. */
export const recentKey = (workspaceId: string) => ["recent", workspaceId];
const keyOf = (workspaceId: string) => ["last-saved", workspaceId];

/**
 * Keeps that something in the workspace was saved just now. The dates of its records do not tell it all: a record that
 * was deleted takes its date with it, and a link has none. What was changed last is another item then, perhaps.
 */
export function noteSaved(cache: QueryClient, workspaceId: string) {
  cache.setQueryData(keyOf(workspaceId), new Date().toISOString());
  void cache.invalidateQueries({ queryKey: recentKey(workspaceId) });
}

/** When something in the workspace was last saved since the window opened, or nothing when nothing was. */
export function useLastSaved(workspaceId?: string) {
  return useQuery<string>({
    queryKey: keyOf(workspaceId ?? ""),
    queryFn: skipToken,
    gcTime: Infinity,
  }).data;
}
