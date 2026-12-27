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
import { noteSaved } from "../lastSaved";
import { type CodeFiles, createCodeFiles } from "./codeFiles";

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
