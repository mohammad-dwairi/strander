import { useMemo } from "react";
import type { TrackerAt } from "../../../ipc/types/tracker-at";

/** The places of the trackers of a project, the same as long as nothing about them changed. */
export function useTrackersAt(
  workspaceId: string,
  projectId: string | undefined,
  ids: readonly string[],
): readonly TrackerAt[] {
  const all = ids.join(" ");
  return useMemo(
    () =>
      projectId && all
        ? all.split(" ").map((id) => ({ workspaceId, projectId, id }))
        : [],
    [workspaceId, projectId, all],
  );
}
