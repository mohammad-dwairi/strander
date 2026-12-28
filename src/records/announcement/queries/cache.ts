import type { QueryClient } from "@tanstack/react-query";
import type { Announcement } from "../../../ipc/types/announcement";
import type { AnnouncementsOfPlace } from "../../../ipc/types/announcements-of-place";
import { noteSaved } from "../../saving";

export const keyOf = ({ workspaceId, projectId }: AnnouncementsOfPlace) => [
  "announcements",
  workspaceId,
  projectId,
];

/** Changes what is read already after a change was made. A read under way can be older than it. */
export async function write(
  cache: QueryClient,
  place: AnnouncementsOfPlace,
  change: (announcements: readonly Announcement[]) => Announcement[],
) {
  const queryKey = keyOf(place);
  noteSaved(cache, place.workspaceId);
  await cache.cancelQueries({ queryKey });
  cache.setQueryData<Announcement[]>(queryKey, (announcements) =>
    announcements ? change(announcements) : undefined,
  );
  await cache.invalidateQueries({ queryKey });
}
