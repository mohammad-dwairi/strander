import { invoke } from "@tauri-apps/api/core";
import type { Branch } from "./types/Branch";
import type { BranchOfCodebase } from "./types/BranchOfCodebase";
import type { Codebase } from "./types/Codebase";
import type { CodebaseOfProject } from "./types/CodebaseOfProject";
import type { CodebasesOfProject } from "./types/CodebasesOfProject";
import type { CodeFile } from "./types/CodeFile";
import type { CodeFileChange } from "./types/CodeFileChange";
import type { CodeFileRead } from "./types/CodeFileRead";
import type { CodeFolder } from "./types/CodeFolder";
import type { CodeFolders } from "./types/CodeFolders";
import type { CommandError } from "./types/CommandError";
import type { CommittedFile } from "./types/CommittedFile";
import type { Folder } from "./types/Folder";
import type { FolderChange } from "./types/FolderChange";
import type { FolderDeletion } from "./types/FolderDeletion";
import type { FolderMove } from "./types/FolderMove";
import type { FolderSort } from "./types/FolderSort";
import type { GitState } from "./types/GitState";
import type { Item } from "./types/Item";
import type { ItemChange } from "./types/ItemChange";
import type { ItemDeletion } from "./types/ItemDeletion";
import type { ItemLink } from "./types/ItemLink";
import type { ItemMove } from "./types/ItemMove";
import type { ItemOfPlace } from "./types/ItemOfPlace";
import type { ItemsOfPlace } from "./types/ItemsOfPlace";
import type { ItemSummary } from "./types/ItemSummary";
import type { LastSaved } from "./types/LastSaved";
import type { NewCommit } from "./types/NewCommit";
import type { NewFolder } from "./types/NewFolder";
import type { NewItem } from "./types/NewItem";
import type { NewProject } from "./types/NewProject";
import type { NewTerminal } from "./types/NewTerminal";
import type { NewWorkspace } from "./types/NewWorkspace";
import type { OpenTerminal } from "./types/OpenTerminal";
import type { PageLine } from "./types/PageLine";
import type { NewReminder } from "./types/NewReminder";
import type { Project } from "./types/Project";
import type { ProjectChange } from "./types/ProjectChange";
import type { ProjectDeletion } from "./types/ProjectDeletion";
import type { ProjectsOfWorkspace } from "./types/ProjectsOfWorkspace";
import type { Pull } from "./types/Pull";
import type { RecentItem } from "./types/RecentItem";
import type { RecentItems } from "./types/RecentItems";
import type { Reminder } from "./types/Reminder";
import type { ReminderChange } from "./types/ReminderChange";
import type { ReminderDeletion } from "./types/ReminderDeletion";
import type { RemindersOfWorkspace } from "./types/RemindersOfWorkspace";
import type { Rollback } from "./types/Rollback";
import type { SavedInWorkspace } from "./types/SavedInWorkspace";
import type { TerminalInput } from "./types/TerminalInput";
import type { TerminalSize } from "./types/TerminalSize";
import type { Workspace } from "./types/Workspace";
import type { WorkspaceChange } from "./types/WorkspaceChange";

/** Every command of the core, with what it takes and what it gives. */
interface Commands {
  change_folder: { args: FolderChange; result: Folder };
  change_item: { args: ItemChange; result: Item };
  change_project: { args: ProjectChange; result: Project };
  change_reminder: { args: ReminderChange; result: Reminder };
  change_workspace: { args: WorkspaceChange; result: Workspace };
  close_terminal: { args: OpenTerminal; result: null };
  commit_files: { args: NewCommit; result: null };
  create_branch: { args: BranchOfCodebase; result: null };
  create_folder: { args: NewFolder; result: Folder };
  create_item: { args: NewItem; result: Item };
  create_project: { args: NewProject; result: Project };
  create_reminder: { args: NewReminder; result: Reminder };
  create_workspace: { args: NewWorkspace; result: Workspace };
  delete_folder: { args: FolderDeletion; result: null };
  delete_item: { args: ItemDeletion; result: null };
  delete_project: { args: ProjectDeletion; result: null };
  delete_reminder: { args: ReminderDeletion; result: null };
  fetch_commits: { args: CodebaseOfProject; result: null };
  is_terminal_busy: { args: OpenTerminal; result: boolean };
  /** Asks the person for the folder, and gives nothing when they choose none. */
  link_codebase: { args: CodebaseOfProject; result: Codebase | null };
  link_items: { args: ItemLink; result: null };
  list_branches: { args: CodebaseOfProject; result: Branch[] };
  list_code_folders: { args: CodeFolders; result: CodeFolder[] };
  list_codebases: { args: CodebasesOfProject; result: Codebase[] };
  list_folders: { args: ItemsOfPlace; result: Folder[] };
  list_items: { args: ItemsOfPlace; result: ItemSummary[] };
  list_projects: { args: ProjectsOfWorkspace; result: Project[] };
  list_recent_items: { args: RecentItems; result: RecentItem[] };
  list_reminders: { args: RemindersOfWorkspace; result: Reminder[] };
  list_workspaces: { args: Record<string, never>; result: Workspace[] };
  move_folder: { args: FolderMove; result: null };
  pull_commits: { args: Pull; result: null };
  push_commits: { args: CodebaseOfProject; result: null };
  /** Nothing when the last commit has no such file. */
  read_committed_file: { args: CommittedFile; result: string | null };
  /** Nothing when it has no Git. */
  read_git_state: { args: CodebaseOfProject; result: GitState | null };
  rollback_files: { args: Rollback; result: null };
  sort_folder: { args: FolderSort; result: null };
  move_item: { args: ItemMove; result: null };
  open_terminal: { args: NewTerminal; result: null };
  /** Nothing when the file still is as the page has it. */
  read_code_file: { args: CodeFileRead; result: CodeFile | null };
  read_item: { args: ItemOfPlace; result: Item };
  read_last_saved: { args: SavedInWorkspace; result: LastSaved };
  /** Bytes, which come as a list of numbers when Tauri has to take its slower way. */
  read_terminal: { args: OpenTerminal; result: ArrayBuffer | number[] };
  resize_terminal: { args: TerminalSize; result: null };
  switch_branch: { args: BranchOfCodebase; result: null };
  unlink_codebase: { args: CodebaseOfProject; result: null };
  unlink_items: { args: ItemLink; result: null };
  write_code_file: { args: CodeFileChange; result: string };
  write_log: { args: PageLine; result: null };
  write_terminal: { args: TerminalInput; result: null };
}

export type CommandName = keyof Commands;

/** The names in `Commands`, which a test compares with the core's own list. */
export const commandNames = Object.keys({
  change_folder: true,
  change_item: true,
  change_project: true,
  change_reminder: true,
  change_workspace: true,
  close_terminal: true,
  commit_files: true,
  create_branch: true,
  create_folder: true,
  create_item: true,
  create_project: true,
  create_reminder: true,
  create_workspace: true,
  delete_folder: true,
  delete_item: true,
  delete_project: true,
  delete_reminder: true,
  fetch_commits: true,
  is_terminal_busy: true,
  link_codebase: true,
  link_items: true,
  list_branches: true,
  list_code_folders: true,
  list_codebases: true,
  list_folders: true,
  list_items: true,
  list_projects: true,
  list_recent_items: true,
  list_reminders: true,
  list_workspaces: true,
  move_folder: true,
  move_item: true,
  open_terminal: true,
  pull_commits: true,
  push_commits: true,
  read_code_file: true,
  read_committed_file: true,
  read_git_state: true,
  read_item: true,
  read_last_saved: true,
  rollback_files: true,
  sort_folder: true,
  read_terminal: true,
  resize_terminal: true,
  switch_branch: true,
  unlink_codebase: true,
  unlink_items: true,
  write_code_file: true,
  write_log: true,
  write_terminal: true,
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

/** Whether the window fills the screen. An answer that does not come counts as no. */
export const isFullScreen = () =>
  invoke<unknown>("plugin:window|is_fullscreen").then(
    (isFull) => isFull === true,
    () => false,
  );

/** Lets the window fill the screen, as the Mac's green button does. */
export function enterFullScreen() {
  invoke("plugin:window|set_fullscreen", { value: true }).catch(() =>
    logError("The window could not fill the screen"),
  );
}

/** Gives the window its size and the Mac's own frame back. */
export function leaveFullScreen() {
  invoke("plugin:window|set_fullscreen", { value: false }).catch(() =>
    logError("The window could not leave full screen"),
  );
}

/** Closes the window as its own button does. */
export function closeWindow() {
  invoke("plugin:window|close").catch(() =>
    logError("The window could not be closed"),
  );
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
