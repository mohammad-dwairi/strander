const KEY = "last-workspace";

/** The id of the workspace that was open last on this Mac, which the next launch opens again. */
export function lastWorkspace() {
  try {
    return localStorage.getItem(KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

/** Keeps the id for the next launch. Without it, Personal is opened. */
export function keepLastWorkspace(id: string) {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    // Storage that is refused or full changes only what the next launch opens.
  }
}
