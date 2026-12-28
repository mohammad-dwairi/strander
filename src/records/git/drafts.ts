import type { GitChange } from "../../ipc/types/git-change";

/** A commit that is being prepared. */
export interface CommitDraft {
  readonly message: string;
  /** What the person said of a file, against what is usual: whether it goes into the commit. */
  readonly chosen: Readonly<Record<string, boolean>>;
}

export const emptyDraft: CommitDraft = { message: "", chosen: {} };

/** Whether a file goes into the commit. One that Git does not know yet does only when the person says so. */
export const isChosen = ({ chosen }: CommitDraft, { path, kind }: GitChange) =>
  // What is in conflict has to be resolved first.
  kind !== "conflicted" &&
  (Object.hasOwn(chosen, path) ? chosen[path] : kind !== "untracked");

/** Says of some files whether they go into the commit. */
export const choose = (
  draft: CommitDraft,
  changes: readonly GitChange[],
  isChosen: boolean,
): CommitDraft => ({
  ...draft,
  chosen: {
    ...draft.chosen,
    ...Object.fromEntries(changes.map(({ path }) => [path, isChosen])),
  },
});
