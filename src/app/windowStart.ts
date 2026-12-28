import type { WindowStart } from "../ipc/types/WindowStart";

/**
 * Where this window begins, which stands in the address of its page, or nothing for the first window. Nothing of it has to
 * be there: it is looked up like whatever else the window shows.
 */
export function windowStart(search = window.location.search) {
  const said = new URLSearchParams(search);
  const workspaceId = said.get("workspace");
  if (!workspaceId) return undefined;
  return {
    workspaceId,
    projectId: said.get("project"),
    tabId: said.get("tab"),
    codebaseId: said.get("codebase"),
  } satisfies WindowStart;
}
