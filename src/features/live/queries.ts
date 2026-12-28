import { useQueries, useQuery } from "@tanstack/react-query";
import { call } from "../../ipc/commands";
import type { FoundRecord } from "../../ipc/types/FoundRecord";
import type { RecordOfWorkspace } from "../../ipc/types/RecordOfWorkspace";
import { useWork } from "../trackers/queries";
import { progressOf, workIn } from "../trackers/work";
import { recentKey } from "../lastSaved";
import type { Progress } from "../../components/phases/readPhases";
import { recordAt } from "../../components/markdown/recordLinks";
import type { TrackerAt } from "../../ipc/types/TrackerAt";

const lookUp = ({ workspaceId, id }: RecordOfWorkspace) => ({
  // Read again whenever something is saved: it can have another name then, or be gone.
  queryKey: [...recentKey(workspaceId), "looked-up", id],
  queryFn: () => call("look_up_record", { workspaceId, id }),
});

/** What a link names and where it is, or null when the workspace has no such record. */
export const useLookedUp = (record: RecordOfWorkspace) =>
  useQuery(lookUp(record));

/** The same for the links of a text, in their order, and nothing for one that is not known yet. */
export const useAllLookedUp = (workspaceId: string, ids: readonly string[]) =>
  useQueries({
    queries: ids.map((id) => lookUp({ workspaceId, id })),
    combine: dataOf,
  });

/** How far the work is that some links lead to: a tracker, an epic or anything else in one. */
export function useProgress(workspaceId: string, hrefs: readonly string[]) {
  const records = useAllLookedUp(
    workspaceId,
    hrefs.map((href) => recordAt(href)!.id),
  );
  const trackers = new Map<string, TrackerAt>();
  const found = records.map((record) => {
    if (!record?.projectId) return undefined;
    const { what, projectId, id } = record;
    const trackerId =
      what.type === "tracker"
        ? id
        : what.type === "ticket"
          ? what.trackerId
          : undefined;
    if (!trackerId) return undefined;
    trackers.set(trackerId, { workspaceId, projectId, id: trackerId });
    return { trackerId, id };
  });
  const { works } = useWork([...trackers.values()]);
  const progress = new Map<string, Progress>();
  for (const [at, one] of found.entries()) {
    const work = one && works.get(one.trackerId);
    if (!work) continue;
    if (one.id === one.trackerId)
      progress.set(hrefs[at], {
        name: work.tracker.key,
        ...progressOf(work, workIn(work)),
      });
    const ticket = work.ticket(one.id);
    if (ticket)
      progress.set(hrefs[at], {
        name: work.keyOf(ticket),
        ...progressOf(work, workIn(work, ticket)),
      });
  }
  return progress;
}

const dataOf = (
  results: readonly { readonly data?: FoundRecord | null }[],
): readonly (FoundRecord | null | undefined)[] =>
  results.map(({ data }) => data);
