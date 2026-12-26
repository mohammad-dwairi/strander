const KEY = "last-workspace";

/** The id of the workspace that was open last on this Mac, which the choice of a workspace offers first. */
export function lastWorkspace() {
  try {
    return localStorage.getItem(KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

/** Keeps the id for the next launch. Without it, the oldest workspace is offered first. */
export function keepLastWorkspace(id: string) {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    // Storage that is refused or full changes only what the next choice offers first.
  }
}
