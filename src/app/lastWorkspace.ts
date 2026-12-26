const KEY = "last-workspace";

/** The id of the workspace that was open last on this Mac, which Rover starts in. */
export function lastWorkspace() {
  try {
    return localStorage.getItem(KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

/** Keeps the id for the next launch. Without it, Rover starts in the oldest workspace. */
export function keepLastWorkspace(id: string) {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    // Storage that is refused or full changes only where the next launch starts.
  }
}
