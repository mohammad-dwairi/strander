import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import type { CommandError } from "../../../ipc/types/command-error";
import type { PullKind } from "../../../ipc/types/pull-kind";

/** What a person can ask Git to do. */
export type GitTask =
  | {
      readonly do: "commit";
      readonly message: string;
      readonly paths: string[];
      readonly isPushed: boolean;
    }
  | { readonly do: "rollback"; readonly paths: string[] }
  | { readonly do: "switch"; readonly name: string }
  /** `at` is the hash of the commit where it starts, or null for what is checked out. */
  | {
      readonly do: "create";
      readonly name: string;
      readonly at: string | null;
    }
  | { readonly do: "pull"; readonly kind: PullKind }
  | { readonly do: "fetch" | "push" };

/** What stands in the way of a task when something that is typed could not be saved. */
export const unsaved: CommandError = {
  kind: "user",
  code: "git.unsaved",
  message: "A file could not be saved.",
};

export function carryOut(codebase: CodebaseOfProject, task: GitTask) {
  switch (task.do) {
    case "commit": {
      const { message, paths } = task;
      return call("commit_files", { codebase, message, paths });
    }
    case "rollback":
      return call("rollback_files", { codebase, paths: task.paths });
    case "switch":
      return call("switch_branch", { codebase, name: task.name });
    case "create":
      return call("create_branch", {
        codebase,
        name: task.name,
        at: task.at,
      });
    case "pull":
      return call("pull_commits", { codebase, kind: task.kind });
    case "fetch":
      return call("fetch_commits", codebase);
    case "push":
      return call("push_commits", codebase);
  }
}
