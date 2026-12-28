import { keepPreviousData, skipToken, useQueries } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { Codebase } from "../../../ipc/types/codebase";
import { codebaseName } from "../places";
import { LINKS_AGAIN, MOST } from "./cache";

/**
 * Which files that an item links to are there, for each codebase: they are named with its folder first, such as
 * `shop/src/Price.java`. One is nothing while it is not known.
 */
export function useLinkedFiles(
  workspaceId: string,
  projectId: string | null,
  codebases: readonly Codebase[] = [],
  linked: ReadonlySet<string>,
) {
  return useQueries({
    queries: codebases.map((codebase) => {
      const { id } = codebase;
      const start = `${codebaseName(codebase)}/`;
      const files = [...linked]
        .filter((file) => file.startsWith(start))
        .slice(0, MOST);
      return {
        queryKey: ["linked-files", id, files],
        queryFn:
          projectId && files.length > 0
            ? async () => {
                const there = await call("check_code_files", {
                  codebase: { workspaceId, projectId, id },
                  paths: files.map((file) => file.slice(start.length)),
                });
                return Object.fromEntries(
                  files.map((file, at) => [file, there[at]]),
                );
              }
            : skipToken,
        refetchInterval: LINKS_AGAIN,
        // What is known of the others stays while a new one is looked for.
        placeholderData: keepPreviousData<Record<string, boolean>>,
        gcTime: 0,
      };
    }),
    combine: dataOf,
  });
}

const dataOf = (
  results: readonly { readonly data?: Record<string, boolean> }[],
) => results.map(({ data }) => data);
