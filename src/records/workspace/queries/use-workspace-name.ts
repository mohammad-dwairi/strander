import { useWorkspaces } from "./use-workspaces";

/** The name of a workspace, for what is in none of its projects, or nothing until it is read. */
export const useWorkspaceName = (workspaceId: string) =>
  useWorkspaces().data?.find(({ id }) => id === workspaceId)?.name;
