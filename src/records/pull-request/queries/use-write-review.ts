import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import type { Review } from "../../../ipc/types/review";
import type { Verdict } from "../../../ipc/types/verdict";
import { noteSaved } from "../../saving";
import type { OpenComment } from "../places";
import { ofCodebase, reviewKey } from "./cache";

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
