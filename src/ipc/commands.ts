import { invoke } from "@tauri-apps/api/core";
import type { CommandError } from "./types/CommandError";
import type { NewProject } from "./types/NewProject";
import type { NewWorkspace } from "./types/NewWorkspace";
import type { PageLine } from "./types/PageLine";
import type { Project } from "./types/Project";
import type { ProjectChange } from "./types/ProjectChange";
import type { ProjectDeletion } from "./types/ProjectDeletion";
import type { ProjectsOfWorkspace } from "./types/ProjectsOfWorkspace";
import type { Workspace } from "./types/Workspace";
import type { WorkspaceChange } from "./types/WorkspaceChange";

/** Every command of the core, with what it takes and what it gives. */
interface Commands {
  change_project: { args: ProjectChange; result: Project };
  change_workspace: { args: WorkspaceChange; result: Workspace };
  create_project: { args: NewProject; result: Project };
  create_workspace: { args: NewWorkspace; result: Workspace };
  delete_project: { args: ProjectDeletion; result: null };
  list_projects: { args: ProjectsOfWorkspace; result: Project[] };
  list_workspaces: { args: Record<string, never>; result: Workspace[] };
  write_log: { args: PageLine; result: null };
}

export type CommandName = keyof Commands;

/** The names in `Commands`, which a test compares with the core's own list. */
export const commandNames = Object.keys({
  change_project: true,
  change_workspace: true,
  create_project: true,
  create_workspace: true,
  delete_project: true,
  list_projects: true,
  list_workspaces: true,
  write_log: true,
} satisfies Record<CommandName, true>);

/**
 * Calls a command of the core. A failed call rejects with a `CommandError`. Tauri refuses a command the window was
 * not granted with a text instead, which becomes an internal error, because the page never calls such a command.
 */
export async function call<Name extends CommandName>(
  name: Name,
  args: Commands[Name]["args"],
): Promise<Commands[Name]["result"]> {
  try {
    return await invoke<Commands[Name]["result"]>(name, { args });
  } catch (error) {
    throw isCommandError(error) ? error : internal(String(error));
  }
}

/** Writes an error of the page to the log, never with what a person wrote. A line that cannot be written is lost. */
export function logError(message: string) {
  call("write_log", { level: "error", message: message.slice(0, 2000) }).catch(
    () => {},
  );
}

function isCommandError(error: unknown): error is CommandError {
  return (
    typeof error === "object" &&
    error !== null &&
    "kind" in error &&
    "code" in error
  );
}

function internal(message: string): CommandError {
  return { kind: "internal", code: "app.internal", message };
}
