import { keepPreviousData, skipToken, useQuery } from "@tanstack/react-query";
import { call } from "../../ipc/commands";
import type { Codebase } from "../../ipc/types/Codebase";
import type { CodebasesOfProject } from "../../ipc/types/CodebasesOfProject";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { CommandError } from "../../ipc/types/CommandError";
import type { FoundFiles } from "../../ipc/types/FoundFiles";
import type { FoundLines } from "../../ipc/types/FoundLines";
import type { FoundRecords } from "../../ipc/types/FoundRecords";

/** The workspace, or the one project of it, that is looked through. */
export interface SearchPlace {
  readonly workspaceId: string;
  readonly projectId: string | null;
}

/**
 * Asks for something once what was asked for before is there, unless nobody waits for it any more. So of all that a person
 * types only the last is looked for, and searches of a large codebase never pile up.
 */
function createTurns() {
  /** What was asked for last, whether it succeeded or not. */
  let last: Promise<unknown> = Promise.resolve();
  return <T>(signal: AbortSignal, ask: () => Promise<T>) => {
    const turn = last.then(() => {
      signal.throwIfAborted();
      return ask();
    });
    last = turn.catch(() => undefined);
    return turn;
  };
}
/** The code is on the disk and the records are in the database, so neither waits for the other. */
const inCodeTurn = createTurns();
const inRecordTurn = createTurns();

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

/** The projects, items, trackers and tickets that have the words. Nothing is looked for without any. */
export function useFoundRecords(place: SearchPlace, sought?: string) {
  const { workspaceId, projectId } = place;
  return useQuery<FoundRecords, CommandError>({
    queryKey: ["find_records", workspaceId, projectId, sought],
    queryFn: sought
      ? ({ signal }) =>
          inRecordTurn(signal, () =>
            call("find_records", { workspaceId, projectId, sought }),
          )
      : skipToken,
    placeholderData: (before) =>
      sought ? keepPreviousData(before) : undefined,
    gcTime: 0,
  });
}
