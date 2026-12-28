import { keepPreviousData, skipToken, useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { Codebase } from "../../../ipc/types/codebase";
import type { CodebasesOfProject } from "../../../ipc/types/codebases-of-project";
import type { CommandError } from "../../../ipc/types/command-error";
import { inCodeTurn } from "./cache";

/** The files of several codebases whose names fit to a text, one codebase after another. Nothing is looked for without one. */
export function useFoundFiles(
  { workspaceId, projectId }: CodebasesOfProject,
  codebases: readonly Codebase[],
  sought: string,
) {
  return useQuery<
    readonly { readonly codebase: Codebase; readonly path: string }[],
    CommandError
  >({
    queryKey: ["files-to-link", codebases.map(({ id }) => id), sought],
    queryFn: sought
      ? ({ signal }) =>
          inCodeTurn(signal, async () => {
            const found = [];
            for (const codebase of codebases) {
              signal.throwIfAborted();
              const { files } = await call("find_code_files", {
                codebase: { workspaceId, projectId, id: codebase.id },
                sought,
              });
              found.push(...files.map(({ path }) => ({ codebase, path })));
            }
            return found;
          })
      : skipToken,
    placeholderData: keepPreviousData,
    gcTime: 0,
  });
}
