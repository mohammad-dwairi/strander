import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import { AGAIN, MOST } from "./cache";

/** What is in the folder of a codebase, and in those of its folders that are open, as it is on the disk by now. */
export function useCodeFolders(
  codebase: CodebaseOfProject,
  open: readonly string[],
) {
  const folders = ["", ...open].slice(0, MOST);
  return useQuery({
    queryKey: ["code-folders", codebase.id, folders],
    queryFn: () => call("list_code_folders", { codebase, folders }),
    refetchInterval: AGAIN,
    // While a folder opens, the others stay.
    placeholderData: (before, query) =>
      query?.queryKey[1] === codebase.id ? keepPreviousData(before) : undefined,
    gcTime: 0,
  });
}
