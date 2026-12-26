import { type QueryClient, skipToken, useQuery } from "@tanstack/react-query";

const keyOf = (workspaceId: string) => ["last-saved", workspaceId];

/**
 * Keeps that something in the workspace was saved just now. The dates of its records do not tell it all: a record that
 * was deleted takes its date with it, and a link has none.
 */
export function noteSaved(cache: QueryClient, workspaceId: string) {
  cache.setQueryData(keyOf(workspaceId), new Date().toISOString());
}

/** When something in the workspace was last saved since the window opened, or nothing when nothing was. */
export function useLastSaved(workspaceId?: string) {
  return useQuery<string>({
    queryKey: keyOf(workspaceId ?? ""),
    queryFn: skipToken,
    gcTime: Infinity,
  }).data;
}
