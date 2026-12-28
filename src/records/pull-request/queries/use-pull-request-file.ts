import { skipToken, useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import type { FileOfPullRequest } from "../../../ipc/types/file-of-pull-request";
import { ofCodebase } from "./cache";

/** The text of a file before a pull request and after it. Nothing is read without a file. */
export function usePullRequestFile(
  codebase: CodebaseOfProject,
  commits: { readonly base: string; readonly head: string },
  file?: FileOfPullRequest,
) {
  const { base, head } = commits;
  return useQuery({
    queryKey: [...ofCodebase(codebase.id), "file", base, head, file?.path],
    queryFn: file
      ? () => {
          const { path, pathBefore } = file;
          const which = { codebase, base, head, path, pathBefore };
          return call("read_pull_request_file", which);
        }
      : skipToken,
    staleTime: Infinity,
  });
}
