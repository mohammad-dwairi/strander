/** The workspace, or the one project of it, that is looked through. */
export interface SearchPlace {
  readonly workspaceId: string;
  readonly projectId: string | null;
}

/**
 * Asks for something once what was asked for before is there, unless nobody waits for it any more. So of all that a person
 * types only the last is looked for, and searches of a large codebase never pile up.
 */
export function createTurns() {
  /** What was asked for last, whether it succeeded or not. */
  let last: Promise<unknown> = Promise.resolve();
  return <T>(signal: AbortSignal, ask: () => Promise<T>) => {
    const turn = last.then(() => {
      signal.throwIfAborted();
      return ask();
    });
    last = turn.catch(() => undefined);
    return turn;
  };
}

/** The code is on the disk and the records are in the database, so neither waits for the other. */
export const inCodeTurn = createTurns();
