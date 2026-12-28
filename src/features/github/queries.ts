import {
  keepPreviousData,
  skipToken,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { call } from "../../ipc/commands";
import type { Codebase } from "../../ipc/types/Codebase";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { FileOfPullRequest } from "../../ipc/types/FileOfPullRequest";
import type { NewPullRequest } from "../../ipc/types/NewPullRequest";
import type { PullRequest } from "../../ipc/types/PullRequest";
import type { PullRequestRead } from "../../ipc/types/PullRequestRead";
import type { Review } from "../../ipc/types/Review";
import type { Verdict } from "../../ipc/types/Verdict";
import { codebasesKey } from "../code/queries";
import { noteSaved } from "../lastSaved";
import type { AskedOf } from "./linked";
import type { OpenComment } from "./places";

/** How often GitHub is asked again while it is on screen, in milliseconds. It answers each person only so often. */
const AGAIN = 60_000;
/** How often the remote is looked up, which is on this Mac. */
const REMOTE = 10_000;

/** Everything that was asked of GitHub for a codebase. */
const ofCodebase = (codebaseId: string) => ["github", codebaseId];
/** A review is a record, which is read again once an app wrote in it. */
const reviewKey = ({ id }: CodebaseOfProject, number: number) => [
  "review",
  id,
  number,
];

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

/**
 * What the pull requests come to that the tickets on screen are linked to, by codebase. Of one that GitHub cannot be asked
 * about there is what was read last, or nothing: its own page says why.
 */
export function useLinkedPulls(
  workspaceId: string,
  projectId: string | undefined,
  asked: readonly AskedOf[],
) {
  return useQueries({
    queries: projectId
      ? asked.map(({ codebaseId: id, numbers }) => ({
          queryKey: [...ofCodebase(id), "linked", numbers],
          queryFn: () =>
            call("list_pull_requests_by_number", {
              codebase: { workspaceId, projectId, id },
              numbers: [...numbers],
            }).then((pulls) => ({ id, pulls })),
          refetchInterval: AGAIN,
          placeholderData: keepPreviousData,
        }))
      : [],
    combine: combinePulls,
  });
}

const combinePulls = (
  all: readonly {
    readonly data?: { readonly id: string; readonly pulls: PullRequest[] };
  }[],
): ReadonlyMap<string, readonly PullRequest[]> =>
  new Map(all.flatMap(({ data }) => (data ? [[data.id, data.pulls]] : [])));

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

const startKey = (codebaseId: string) => [...ofCodebase(codebaseId), "start"];

/** What a pull request of the checked-out branch would say, or what stands in its way. It is asked anew each time. */
export function usePullRequestStart(
  codebase: CodebaseOfProject,
  branch: string | null,
  into: string | null = null,
) {
  return useQuery({
    queryKey: [...startKey(codebase.id), branch, into],
    queryFn: () => call("start_pull_request", { codebase, into }),
    gcTime: 0,
    refetchOnWindowFocus: false,
    // Another branch to merge into leaves the fields where they are.
    placeholderData: keepPreviousData,
  });
}

/** The same once after a push, for what is offered then. */
export function useStartAfterPush(
  codebase: CodebaseOfProject,
  branch: string | null,
  pushedAt: number,
) {
  return useQuery({
    queryKey: [...startKey(codebase.id), branch, "pushed", pushedAt],
    queryFn: () => call("start_pull_request", { codebase, into: null }),
    staleTime: Infinity,
  });
}

/** Creates a pull request on GitHub, and gives its number. */
export function useCreatePullRequest(codebase: CodebaseOfProject) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async (pull: NewPullRequest) => ({
      number: await call("create_pull_request", { codebase, new: pull }),
    }),
    // It can be there also when the answer was lost.
    onSettled() {
      void cache.invalidateQueries({ queryKey: startKey(codebase.id) });
      void cache.invalidateQueries({
        queryKey: [...ofCodebase(codebase.id), "list"],
      });
    },
  });
}

/** What the person wants to say of a pull request and did not send yet. It is on this Mac. */
export function useReview(codebase: CodebaseOfProject, number: number) {
  return useQuery({
    queryKey: reviewKey(codebase, number),
    queryFn: () => call("read_review", { codebase, number }),
    staleTime: Infinity,
  });
}

/** Changes the review of a pull request. Nothing of it leaves this Mac before `send`. */
export function useWriteReview(codebase: CodebaseOfProject, number: number) {
  const cache = useQueryClient();
  const at = { codebase, number };
  const onSuccess = (review: Review) => {
    noteSaved(cache, codebase.workspaceId);
    cache.setQueryData(reviewKey(codebase, number), review);
  };
  return {
    keep: useMutation({
      mutationFn: ({ id, spot, text, revision }: OpenComment) =>
        revision === undefined
          ? call("add_review_comment", { ...at, id, spot, text })
          : call("change_review_comment", { ...at, id, revision, text }),
      onSuccess,
    }),
    remove: useMutation({
      mutationFn: (comment: {
        readonly id: string;
        readonly revision: number;
      }) => call("delete_review_comment", { ...at, ...comment }),
      onSuccess,
    }),
    summarize: useMutation({
      mutationFn: (written: {
        readonly revision: number;
        readonly summary: string;
      }) => call("write_review_summary", { ...at, ...written }),
      onSuccess,
    }),
    send: useMutation({
      mutationFn: (review: {
        readonly head: string;
        readonly verdict: Verdict;
      }) => call("send_review", { ...at, ...review }),
      onSuccess(left) {
        onSuccess(left);
        void cache.invalidateQueries({
          queryKey: [...ofCodebase(codebase.id), "one", number],
        });
        void cache.invalidateQueries({
          queryKey: [...ofCodebase(codebase.id), "list"],
        });
      },
      // A part of it can be on GitHub already.
      onError: () =>
        cache.invalidateQueries({
          queryKey: reviewKey(codebase, number),
        }),
    }),
  };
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
