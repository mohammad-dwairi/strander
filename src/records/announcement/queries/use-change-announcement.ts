import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { AnnouncementChange } from "../../../ipc/types/announcement-change";
import { keyOf, write } from "./cache";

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
