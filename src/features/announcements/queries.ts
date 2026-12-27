import {
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { call } from "../../ipc/commands";
import type { Announcement } from "../../ipc/types/Announcement";
import type { AnnouncementChange } from "../../ipc/types/AnnouncementChange";
import type { AnnouncementDeletion } from "../../ipc/types/AnnouncementDeletion";
import type { AnnouncementsOfPlace } from "../../ipc/types/AnnouncementsOfPlace";
import type { NewAnnouncement } from "../../ipc/types/NewAnnouncement";
import { noteSaved } from "../lastSaved";

const keyOf = ({ workspaceId, projectId }: AnnouncementsOfPlace) => [
  "announcements",
  workspaceId,
  projectId,
];

/** The announcements on the home page of a project, or on Home without one, the newest first. */
export function useAnnouncements(place: AnnouncementsOfPlace) {
  return useQuery({
    queryKey: keyOf(place),
    queryFn: () => call("list_announcements", place),
  });
}

/** Changes what is read already after a change was made. A read under way can be older than it. */
async function write(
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

/** Posts an announcement. The caller keeps the id for another try, so that one intent makes one. */
export function useCreateAnnouncement() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (announcement: NewAnnouncement) =>
      call("create_announcement", announcement),
    onSuccess: (created, place) =>
      write(cache, place, (announcements) => [
        created,
        ...announcements.filter(({ id }) => id !== created.id),
      ]),
  });
}

/** Changes an announcement. After a refusal all are read again, so another try is on what is there now. */
export function useChangeAnnouncement() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (change: AnnouncementChange) =>
      call("change_announcement", change),
    onSuccess: (changed, place) =>
      write(cache, place, (announcements) =>
        announcements.map((other) =>
          other.id === changed.id ? changed : other,
        ),
      ),
    onError: (_, place) => cache.invalidateQueries({ queryKey: keyOf(place) }),
  });
}

/** Deletes an announcement for good. */
export function useDeleteAnnouncement() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (deletion: AnnouncementDeletion) =>
      call("delete_announcement", deletion),
    onSuccess: (_, { id, ...place }) =>
      write(cache, place, (announcements) =>
        announcements.filter((other) => other.id !== id),
      ),
    onError: (_, place) => cache.invalidateQueries({ queryKey: keyOf(place) }),
  });
}
