import { recordAt } from "../../../components/links";
import type { Progress } from "../../../components/phases";
import type { TrackerAt } from "../../../ipc/types/tracker-at";
import { progressOf, useWork, workIn } from "../../tracker";
import { useAllLookedUp } from "./use-all-looked-up";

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
