import { useMutation } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";

/** Opens a pull request on GitHub, or with null all of them, in the person's browser. */
export function useOpenOnGitHub(codebase: CodebaseOfProject) {
  return useMutation({
    mutationFn: (number: number | null) =>
      call("open_on_github", { codebase, number }),
  });
}
