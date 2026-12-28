import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { ProjectChange } from "../../../ipc/types/project-change";
import { keyOf, write } from "./cache";

/** Replaces the details of a project. After a refusal the list is read again, so another try is on what is there now. */
export function useChangeProject() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (change: ProjectChange) => call("change_project", change),
    onSuccess: (changed) =>
      write(cache, changed.workspaceId, (projects) =>
        projects.map((project) =>
          project.id === changed.id ? changed : project,
        ),
      ),
    onError: (_, { workspaceId }) =>
      cache.invalidateQueries({ queryKey: keyOf(workspaceId) }),
  });
}
