import {
  keepPreviousData,
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { call } from "../../ipc/commands";
import type { Codebase } from "../../ipc/types/Codebase";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { FileOfPullRequest } from "../../ipc/types/FileOfPullRequest";
import type { PullRequestRead } from "../../ipc/types/PullRequestRead";
import { codebasesKey } from "../code/queries";
import { noteSaved } from "../lastSaved";

/** How often GitHub is asked again while it is on screen, in milliseconds. It answers each person only so often. */
const AGAIN = 60_000;
/** How often the remote is looked up, which is on this Mac. */
const REMOTE = 10_000;

/** Everything that was asked of GitHub for a codebase. */
const ofCodebase = (codebaseId: string) => ["github", codebaseId];

/** Where the pull requests of a codebase are, or null when it has no remote. Nothing goes online for it. */
export function useGitHubPlace(codebase: CodebaseOfProject) {
  return useQuery({
    queryKey: ["github-place", codebase.id],
    queryFn: () => call("find_pull_requests", codebase),
    refetchInterval: REMOTE,
  });
}

/** The open pull requests. What was read last stays when GitHub cannot be asked. */
export function usePullRequests(codebase: CodebaseOfProject) {
  return useQuery({
    queryKey: [...ofCodebase(codebase.id), "list"],
    queryFn: () => call("list_pull_requests", codebase),
    refetchInterval: AGAIN,
  });
}

/** A pull request with its checks, its commits and what was said about it. */
export function usePullRequest(codebase: CodebaseOfProject, number: number) {
  return useQuery({
    queryKey: [...ofCodebase(codebase.id), "one", number],
    queryFn: () => call("read_pull_request", { codebase, number }),
    refetchInterval: AGAIN,
  });
}

/** The files that a pull request changes, as it was read. They stay on screen while those of a new commit are read. */
export function usePullRequestFiles(
  codebase: CodebaseOfProject,
  { number, base, head }: Pick<PullRequestRead, "number" | "base" | "head">,
) {
  return useQuery({
    queryKey: [...ofCodebase(codebase.id), "files", number, base, head],
    queryFn: () =>
      call("list_pull_request_files", { codebase, number, base, head }),
    // Two commits never change.
    staleTime: Infinity,
    placeholderData: keepPreviousData,
  });
}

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

/** Lets Strander read the pull requests of a repository for a codebase, or of none any more. */
export function useAllowPullRequests(codebase: CodebaseOfProject) {
  const cache = useQueryClient();
  const { workspaceId, projectId, id } = codebase;
  return useMutation({
    mutationFn: (repository: string | null) =>
      call("allow_pull_requests", { codebase, repository }),
    onSuccess: (changed) => {
      noteSaved(cache, workspaceId);
      cache.setQueryData<Codebase[]>(
        codebasesKey(workspaceId, projectId),
        (all) => all?.map((one) => (one.id === id ? changed : one)),
      );
      // What was read before is gone too.
      cache.removeQueries({ queryKey: ofCodebase(id) });
    },
  });
}

/** Opens a pull request on GitHub, or with null all of them, in the person's browser. */
export function useOpenOnGitHub(codebase: CodebaseOfProject) {
  return useMutation({
    mutationFn: (number: number | null) =>
      call("open_on_github", { codebase, number }),
  });
}

/** Opens the page where GitHub gives `gh`, in the person's browser. */
export function useOpenGhPage() {
  return useMutation({ mutationFn: () => call("open_gh_page", {}) });
}
