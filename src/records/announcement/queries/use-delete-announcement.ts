import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { AnnouncementDeletion } from "../../../ipc/types/announcement-deletion";
import { keyOf, write } from "./cache";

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
