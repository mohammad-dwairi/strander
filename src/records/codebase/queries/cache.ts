import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import type { CommandError } from "../../../ipc/types/command-error";
import type { CodeFiles } from "../code-files";
import { isWithin } from "../places";

/** How often what is on screen is read again, in milliseconds: other programs change it too, and nothing tells of it. */
export const AGAIN = 2000;

/** How often the files that an item links to are looked for again, in milliseconds. */
export const LINKS_AGAIN = 5000;

/** The most folders that the core lists at once. */
export const MOST = 500;

export const codebasesKey = (workspaceId: string, projectId: string) => [
  "codebases",
  workspaceId,
  projectId,
];

/** Files or folders of a codebase that something is done to, once what is typed in them is saved. */
export async function settled(
  files: CodeFiles,
  codebase: CodebaseOfProject,
  paths: readonly string[],
) {
  const isMeant = (path: string) =>
    paths.some((entry) => isWithin(path, entry));
  if (await files.settle(codebase.id, isMeant)) return;
  const error: CommandError = {
    kind: "user",
    code: "code.unsaved",
    message: "What was typed could not be saved.",
  };
  throw error;
}
