import { useQuery } from "@tanstack/react-query";
import { projectsOf } from "./cache";

/** Every project of a workspace, the oldest first. */
export const useProjects = (workspaceId: string) =>
  useQuery(projectsOf(workspaceId));
