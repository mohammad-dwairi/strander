import {
  keepPreviousData,
  skipToken,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useState } from "react";
import { call } from "../../ipc/commands";
import type { Codebase } from "../../ipc/types/Codebase";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { CommandError } from "../../ipc/types/CommandError";
import type { CodeEntryName } from "../../ipc/types/CodeEntryName";
import type { NewCodeEntry } from "../../ipc/types/NewCodeEntry";
import { noteSaved } from "../lastSaved";
import { codebaseName, isWithin } from "./places";
import { type CodeFiles, createCodeFiles } from "./codeFiles";

/** How often what is on screen is read again, in milliseconds: other programs change it too, and nothing tells of it. */
export const AGAIN = 2000;

/** How often the files that an item links to are looked for again, in milliseconds. */
const LINKS_AGAIN = 5000;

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

/** Creates an empty file or a folder, where nothing of that name is. */
export function useCreateCode() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (entry: NewCodeEntry) => call("create_code_entry", entry),
    onSuccess: (_, { codebase }) =>
      void cache.invalidateQueries({ queryKey: ["code-folders", codebase.id] }),
  });
}

/** Files or folders of a codebase that something is done to, once what is typed in them is saved. */
async function settled(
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

/** Renames a file or a folder where it is. */
export function useRenameCode(files: CodeFiles) {
  const cache = useQueryClient();
  return useMutation<null, CommandError, CodeEntryName>({
    mutationFn: async (entry) => {
      await settled(files, entry.codebase, [entry.path]);
      return call("rename_code_entry", entry);
    },
    onSuccess: (_, { codebase }) =>
      void cache.invalidateQueries({ queryKey: ["code-folders", codebase.id] }),
  });
}

/** What went to the Trash, and why the next one did not. */
interface Deleted {
  readonly gone: readonly string[];
  readonly error?: CommandError;
}

/** Moves files and folders to the Trash, one after another, until one of them does not go. */
export function useDeleteCode(files: CodeFiles) {
  const cache = useQueryClient();
  return useMutation<
    Deleted,
    CommandError,
    { readonly codebase: CodebaseOfProject; readonly paths: readonly string[] }
  >({
    mutationFn: async ({ codebase, paths }) => {
      await settled(files, codebase, paths);
      const gone: string[] = [];
      for (const path of paths) {
        try {
          await call("delete_code_entry", { codebase, path });
        } catch (error) {
          // What another program deleted meanwhile is as gone as the person wants it.
          if ((error as CommandError).code !== "code.not-found")
            return { gone, error: error as CommandError };
        }
        gone.push(path);
      }
      return { gone };
    },
    onSuccess: (_, { codebase }) =>
      void cache.invalidateQueries({ queryKey: ["code-folders", codebase.id] }),
  });
}

/** The text of a file as the disk has it, to look at alone, and once more every few seconds where it stays in sight. */
export function useCodeText(
  codebase: CodebaseOfProject,
  path?: string,
  { isWatched = false }: { readonly isWatched?: boolean } = {},
) {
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
    refetchInterval: isWatched && LINKS_AGAIN,
    // The text of the file before stays until that of this one is there.
    placeholderData: keepPreviousData,
    gcTime: 0,
  });
}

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

/** The apps on this Mac in which a file can be opened. */
export function useApps() {
  return useQuery({
    queryKey: ["apps"],
    queryFn: () => call("list_apps", {}),
    // They are asked for again with the next file: an app is seldom installed meanwhile.
    staleTime: 60_000,
  });
}

/** Opens a file in another app, at the line of the cursor, once the disk has what is typed. */
export function useOpenInApp(files: CodeFiles) {
  return useMutation<
    null,
    CommandError,
    { readonly id: string; readonly app: string }
  >({
    mutationFn: async ({ id, app }) => {
      await files.save(id);
      const { codebase, path, editor } = files.all().get(id)!;
      const line = editor?.line() ?? 1;
      return call("open_code_file", { codebase, path, line, app });
    },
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
