import { keepPreviousData, skipToken, useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import type { CommandError } from "../../../ipc/types/command-error";
import type { FoundFiles } from "../../../ipc/types/found-files";
import type { FoundLines } from "../../../ipc/types/found-lines";
import { inCodeTurn } from "./cache";

/** The files whose names fit to a text, or the lines that have it in them. Nothing is looked for without one. */
export function useFoundCode<T extends FoundFiles | FoundLines>(
  command: T extends FoundFiles ? "find_code_files" : "find_code_lines",
  codebase?: CodebaseOfProject,
  sought?: string,
) {
  return useQuery<T, CommandError>({
    queryKey: [command, codebase?.id, sought],
    queryFn:
      codebase && sought
        ? ({ signal }) =>
            inCodeTurn(
              signal,
              () => call(command, { codebase, sought }) as Promise<T>,
            )
        : skipToken,
    // While the person types on, what was found before stays.
    placeholderData: (before, query) =>
      sought && query?.queryKey[1] === codebase?.id
        ? keepPreviousData(before)
        : undefined,
    gcTime: 0,
  });
}
