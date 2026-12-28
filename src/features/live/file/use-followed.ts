import { useMemo } from "react";
import { followLines, type LineRange, linesOf } from "../../../components/code";
import { useCommitFile } from "../../../records/git";
import type { LiveLinesProps } from "./live-lines";

/** What is shown of the lines that a link names: where they are by now, and whether they are still what they were. */
export function useFollowed({ codebase, path, text, at }: LiveLinesProps) {
  const { from, to, commit } = at;
  const { data, isPending } = useCommitFile(codebase, commit, path);
  const then = data?.after ?? undefined;
  return useMemo(() => {
    if (commit && isPending) return undefined;
    const followed =
      then === undefined ? undefined : followLines(then, text, { from, to });
    if (followed) return { ...followed, isKnown: true };
    const lines = linesOf(text, { from, to });
    const now: LineRange | undefined =
      lines.length > 0 ? { from, to: from + lines.length - 1 } : undefined;
    // A commit that is not in this repository says nothing about these lines.
    return { now, isChanged: false, lines, isKnown: !commit };
  }, [commit, from, isPending, text, then, to]);
}
