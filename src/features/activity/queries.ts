import {
  type QueryClient,
  skipToken,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { call } from "../../ipc/commands";
import type { ChangeRef } from "../../ipc/types/ChangeRef";
import { noteSaved, recentKey } from "../lastSaved";

/** What was done in a workspace, or in one project of it, the last first. */
export function useActivity(workspaceId: string, projectId: string | null) {
  return useQuery({
    // Read again with what was changed last, whenever something is saved.
    queryKey: [...recentKey(workspaceId), "activity", projectId],
    queryFn: () => call("list_activity", { workspaceId, projectId }),
  });
}

/** What a change says never changes. */
const changeOf = (change: ChangeRef) => ({
  queryKey: ["change", change.workspaceId, change.id],
  queryFn: () => call("read_change", change),
  staleTime: Infinity,
});

/** The text before and after a change, or nothing when it changed none. */
export const useChangedText = (change?: ChangeRef) =>
  useQuery(
    change
      ? changeOf(change)
      : { queryKey: ["change"], queryFn: skipToken, staleTime: Infinity },
  );

/** The same for several of them, without the ones that are not read. */
export const useChangedTexts = (changes: readonly ChangeRef[]) =>
  useQueries({
    queries: changes.map(changeOf),
    combine: (all) => all.flatMap(({ data }) => data ?? []),
  });

/** What is read of the records of a workspace, by the first word of its key. */
const records = [
  "announcements",
  "board",
  "folders",
  "review",
  "item",
  "items",
  "linked-tickets",
  "projects",
  "recent",
  "reminders",
  "saved-before",
  "ticket",
  "trackers",
];

/** Reads every record on screen again, after something else than a view of its own changed some of them. */
export const readRecordsAgain = (cache: QueryClient) =>
  cache.invalidateQueries({
    predicate: ({ queryKey }) => records.includes(String(queryKey[0])),
  });

/** Takes a change back. The change that did that can be taken back in turn. */
export function useUndoChange() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (change: ChangeRef) => call("undo_change", change),
    onSuccess: (_, { workspaceId }) => noteSaved(cache, workspaceId),
    onSettled: () => readRecordsAgain(cache),
  });
}
