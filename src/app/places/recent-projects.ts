import type { Project } from "../../ipc/types/project";
import { keepIds, keptIds } from "./kept-ids";

/** More than are ever shown, because some of them can be gone by then. */
const MOST = 20;

const keyOf = (workspaceId: string) => `recent-projects-${workspaceId}`;

/** The ids of the projects that the person opened last in the workspace on this Mac, the last one first. */
export const recentProjects = (workspaceId: string) =>
  keptIds(keyOf(workspaceId));

/** Puts a project first among them, and keeps them for the next launch. */
export function keepRecentProject(
  workspaceId: string,
  recent: readonly string[],
  id: string,
) {
  const ids = [id, ...recent.filter((other) => other !== id)].slice(0, MOST);
  keepIds(keyOf(workspaceId), ids);
  return ids;
}

/** The projects with the ones that the person opened last first, and then those that changed last. */
export function recentFirst(
  projects: readonly Project[],
  recent: readonly string[],
) {
  const opened = recent.flatMap(
    (id) => projects.find((project) => project.id === id) ?? [],
  );
  const others = projects
    .filter((project) => !opened.includes(project))
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  return [...opened, ...others];
}
