import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { TrackerAt } from "../../../ipc/types/tracker-at";
import { readAll, readAround, type SprintTask } from "./cache";

/** Does something to a sprint, and reads the tracker again, because its tickets can be elsewhere then. */
export function useSprintTask(tracker: TrackerAt) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...task
    }: SprintTask & { readonly id: string }) => {
      const at = { tracker, id };
      switch (task.do) {
        case "create":
          return call("create_sprint", { ...at, details: task.details });
        case "change":
        case "start": {
          const { revision, details } = task;
          const command =
            task.do === "start" ? "start_sprint" : "change_sprint";
          return call(command, { ...at, revision, details });
        }
        case "finish":
          return call("finish_sprint", { ...at, nextId: task.nextId });
        case "delete":
          return call("delete_sprint", { ...at, revision: task.revision });
      }
    },
    onSuccess: () => readAround(cache, tracker),
    onSettled: () => readAll(cache, tracker),
  });
}
