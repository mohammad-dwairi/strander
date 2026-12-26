import {
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { call } from "../../ipc/commands";
import type { NewProject } from "../../ipc/types/NewProject";
import type { Project } from "../../ipc/types/Project";
import type { ProjectChange } from "../../ipc/types/ProjectChange";
import type { ProjectDeletion } from "../../ipc/types/ProjectDeletion";

const key = ["projects"];

/** Every project, the oldest first. */
export function useProjects() {
  return useQuery({ queryKey: key, queryFn: () => call("list_projects", {}) });
}

/** Writes what a command answered into the list. A read under way can be older than it, so it is stopped first. */
async function write(
  cache: QueryClient,
  change: (projects: Project[]) => Project[],
) {
  await cache.cancelQueries({ queryKey: key });
  cache.setQueryData<Project[]>(
    key,
    (projects) => projects && change(projects),
  );
}

/** Creates a project. The caller makes the id once and keeps it for another try, so that one intent makes one project. */
export function useCreateProject() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (project: NewProject) => call("create_project", project),
    onSuccess: (created) =>
      write(cache, (projects) => [
        ...projects.filter(({ id }) => id !== created.id),
        created,
      ]),
  });
}

/** Replaces the details of a project. After a refusal the list is read again, so another try is on what is there now. */
export function useChangeProject() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (change: ProjectChange) => call("change_project", change),
    onSuccess: (changed) =>
      write(cache, (projects) =>
        projects.map((project) =>
          project.id === changed.id ? changed : project,
        ),
      ),
    onError: () => cache.invalidateQueries({ queryKey: key }),
  });
}

/** Deletes a project for good. */
export function useDeleteProject() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (deletion: ProjectDeletion) => call("delete_project", deletion),
    onSuccess: (_, { id }) =>
      write(cache, (projects) => projects.filter((p) => p.id !== id)),
    onError: () => cache.invalidateQueries({ queryKey: key }),
  });
}
