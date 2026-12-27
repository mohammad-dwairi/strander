import {
  keepPreviousData,
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useState } from "react";
import { call } from "../../ipc/commands";
import type { Codebase } from "../../ipc/types/Codebase";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { CommandError } from "../../ipc/types/CommandError";
import type { FoundFiles } from "../../ipc/types/FoundFiles";
import type { FoundLines } from "../../ipc/types/FoundLines";
import { noteSaved } from "../lastSaved";
import { createCodeFiles } from "./codeFiles";

/** How often what is on screen is read again, in milliseconds: other programs change it too, and nothing tells of it. */
export const AGAIN = 2000;

/** The most folders that the core lists at once. */
const MOST = 500;

export const codebasesKey = (workspaceId: string, projectId: string) => [
  "codebases",
  workspaceId,
  projectId,
];

/** Every codebase of a project, the one that was linked first at the start. Nothing is read without a project. */
export function useCodebases(workspaceId: string, projectId?: string) {
  return useQuery({
    queryKey: codebasesKey(workspaceId, projectId ?? ""),
    queryFn: projectId
      ? () => call("list_codebases", { workspaceId, projectId })
      : skipToken,
  });
}

/** Lets the person choose a folder and links it. It gives nothing when they choose none. */
export function useLinkCodebase() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (codebase: CodebaseOfProject) =>
      call("link_codebase", codebase),
    onSuccess: (linked, { workspaceId, projectId }) => {
      if (!linked) return;
      noteSaved(cache, workspaceId);
      cache.setQueryData<Codebase[]>(
        codebasesKey(workspaceId, projectId),
        (all = []) => [...all.filter(({ id }) => id !== linked.id), linked],
      );
    },
  });
}

/** Takes a codebase out of its project. Its folder stays as it is. */
export function useUnlinkCodebase() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (codebase: CodebaseOfProject) =>
      call("unlink_codebase", codebase),
    onSuccess: (_, { workspaceId, projectId, id }) => {
      noteSaved(cache, workspaceId);
      cache.setQueryData<Codebase[]>(
        codebasesKey(workspaceId, projectId),
        (all) => all?.filter((one) => one.id !== id),
      );
      // The links of tickets to its pull requests went with it.
      void cache.invalidateQueries({ queryKey: ["board"] });
      void cache.invalidateQueries({ queryKey: ["ticket"] });
    },
  });
}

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

/** What was asked for last, whether it succeeded or not. */
let last: Promise<unknown> = Promise.resolve();

/**
 * Asks for something once what was asked for before is there, unless nobody waits for it any more. So of all that a person
 * types only the last is looked for, and searches of a large codebase never pile up.
 */
function inTurn<T>(signal: AbortSignal, ask: () => Promise<T>) {
  const turn = last.then(() => {
    signal.throwIfAborted();
    return ask();
  });
  last = turn.catch(() => undefined);
  return turn;
}

/** The files whose names fit to a text, or the lines that have it in them. Nothing is looked for without one. */
export function useFound(
  command: "find_code_files" | "find_code_lines",
  codebase: CodebaseOfProject,
  sought?: string,
) {
  return useQuery<FoundFiles | FoundLines, CommandError>({
    queryKey: [command, codebase.id, sought],
    queryFn: sought
      ? ({ signal }) =>
          inTurn(signal, () => call(command, { codebase, sought }))
      : skipToken,
    // While the person types on, what was found before stays.
    placeholderData: (before, query) =>
      sought &&
      query?.queryKey[0] === command &&
      query.queryKey[1] === codebase.id
        ? keepPreviousData(before)
        : undefined,
    gcTime: 0,
  });
}

/** The text of a file as the disk has it, to look at alone. */
export function useCodeText(codebase: CodebaseOfProject, path?: string) {
  return useQuery({
    queryKey: ["code-text", codebase.id, path],
    queryFn:
      path === undefined
        ? skipToken
        : async () => {
            const file = await call("read_code_file", {
              codebase,
              path,
              known: null,
            });
            return { path, text: file!.text };
          },
    // The text of the file before stays until that of this one is there.
    placeholderData: keepPreviousData,
    gcTime: 0,
  });
}

/** The files that are open in the window, which its views come and go without. */
export function useCreateCodeFiles() {
  const [files] = useState(() =>
    createCodeFiles({
      read: (file) => call("read_code_file", file),
      save: (change) => call("write_code_file", change),
    }),
  );
  return files;
}
