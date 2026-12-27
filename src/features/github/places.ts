/** A pull request of a codebase. */
export interface PullRequestPlace {
  readonly codebaseId: string;
  readonly number: number;
}

const TAB = /^pull-request:([^:]+):(\d+)$/;

/** The id of the tab of a pull request. No item has it, because theirs are UUIDs. */
export const pullRequestTabId = ({ codebaseId, number }: PullRequestPlace) =>
  `pull-request:${codebaseId}:${number}`;

/** The pull request whose tab has that id, or nothing for a tab of anything else. */
export function pullRequestTabAt(id?: string): PullRequestPlace | undefined {
  const [, codebaseId, number] = (id && TAB.exec(id)) || [];
  return codebaseId ? { codebaseId, number: Number(number) } : undefined;
}

/** What a person looks at in a pull request. */
export interface PullRequestView {
  readonly part: "overview" | "commits" | "files";
  /** The way of the file that is chosen, or nothing for the first one. */
  readonly path?: string;
}

export const firstView: PullRequestView = { part: "overview" };
