import { keepPreviousData, useQueries } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { PullRequest } from "../../../ipc/types/pull-request";
import type { AskedOf } from "../linked";
import { AGAIN, ofCodebase } from "./cache";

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
