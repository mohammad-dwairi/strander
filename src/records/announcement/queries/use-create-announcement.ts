import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { NewAnnouncement } from "../../../ipc/types/new-announcement";
import { write } from "./cache";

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
