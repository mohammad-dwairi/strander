import { useQueries } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { Board } from "../../../ipc/types/board";
import type { CommandError } from "../../../ipc/types/command-error";
import type { TrackerAt } from "../../../ipc/types/tracker-at";
import { type Work, workOf } from "../work";
import { boardKey } from "./cache";

/** Everything that the views of some trackers show, by the ids of these. */
export function useWork(trackers: readonly TrackerAt[]) {
  return useQueries({
    queries: trackers.map((tracker) => ({
      queryKey: boardKey(tracker),
      queryFn: () => call("read_board", { tracker }),
    })),
    combine: combineBoards,
  });
}

/** What was made of a board, so that one that did not change is not looked through again. */
const works = new WeakMap<Board, Work>();

function combineBoards(
  boards: readonly {
    readonly data?: Board;
    readonly error: Error | CommandError | null;
    readonly refetch: () => unknown;
  }[],
) {
  const all = new Map<string, Work>();
  for (const { data } of boards) {
    if (!data) continue;
    const work = works.get(data) ?? workOf(data);
    works.set(data, work);
    all.set(data.tracker.id, work);
  }
  const failed = boards.find(({ error }) => error);
  return {
    works: all as ReadonlyMap<string, Work>,
    error: failed?.error as CommandError | undefined,
    onRetry: () => void failed?.refetch(),
  };
}
