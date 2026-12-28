import {
  type QueryClient,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { call } from "../../ipc/commands";
import type { NewProject } from "../../ipc/types/NewProject";
import type { Project } from "../../ipc/types/Project";
import type { ProjectChange } from "../../ipc/types/ProjectChange";
import type { ProjectDeletion } from "../../ipc/types/ProjectDeletion";
import { noteSaved } from "../lastSaved";

const keyOf = (workspaceId: string) => ["projects", workspaceId];

/** How the projects of a workspace are read. */
export const projectsOf = (workspaceId: string) =>
  queryOptions({
    queryKey: keyOf(workspaceId),
    queryFn: () => call("list_projects", { workspaceId }),
  });

/** Every project of a workspace, the oldest first. */
export const useProjects = (workspaceId: string) =>
  useQuery(projectsOf(workspaceId));

/** Writes what a command answered into the list. A read under way can be older than it, so it is stopped first. */
async function write(
  cache: QueryClient,
  workspaceId: string,
  change: (projects: Project[]) => Project[],
) {
  const queryKey = keyOf(workspaceId);
  await cache.cancelQueries({ queryKey });
  cache.setQueryData<Project[]>(
    queryKey,
    (projects) => projects && change(projects),
  );
}

/** Creates a project. The caller makes the id once and keeps it for another try, so that one intent makes one project. */
export function useCreateProject() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (project: NewProject) => call("create_project", project),
    onSuccess: (created) =>
      write(cache, created.workspaceId, (projects) => [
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
      write(cache, changed.workspaceId, (projects) =>
        projects.map((project) =>
          project.id === changed.id ? changed : project,
        ),
      ),
    onError: (_, { workspaceId }) =>
      cache.invalidateQueries({ queryKey: keyOf(workspaceId) }),
  });
}

/** Deletes a project for good. */
export function useDeleteProject() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (deletion: ProjectDeletion) => call("delete_project", deletion),
    onSuccess: (_, { workspaceId, id }) => {
      noteSaved(cache, workspaceId);
      return write(cache, workspaceId, (projects) =>
        projects.filter((project) => project.id !== id),
      );
    },
    onError: (_, { workspaceId }) =>
      cache.invalidateQueries({ queryKey: keyOf(workspaceId) }),
  });
}
