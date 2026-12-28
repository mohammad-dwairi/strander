import { beginStorage, windowLabel } from "../components/windowStorage";
import { codeTabAt } from "../features/code/places";
import { keepOpenCodebase } from "../features/code/useOpenCodebase";
import { trackerTabAt } from "../features/trackers/places";
import { keepLastWorkspace } from "./lastWorkspace";
import { keepPanelShown } from "./panelWidths";
import { beginWith } from "./usePlaces";

/**
 * Reads in the address of the page how this window begins, and tells whether it comes back with what was on its screen.
 *
 * One that was opened beside another one begins at a place that stands there. It is kept as if this window had been there
 * before, so it is the same from then on as for one that a launch opens again. Nothing of it has to be there: it is looked
 * up like whatever else the window shows.
 */
export function beginWindow() {
  const said = new URLSearchParams(window.location.search);
  const workspaceId = said.get("workspace");
  if (!workspaceId) return said.has("again");

  const projectId = said.get("project");
  const tabId = said.get("tab");
  const codebaseId = said.get("codebase");
  beginStorage();
  keepLastWorkspace(workspaceId);
  beginWith({ workspaceId, projectId, tabId, codebaseId });
  const tab = tabId ?? undefined;
  const codebase = codebaseId ?? codeTabAt(tab)?.codebaseId;
  if (projectId && codebase) keepOpenCodebase(projectId, codebase);
  // A window for a codebase begins with its files, and one for a tracker with all the room for its board.
  if (codebaseId || trackerTabAt(tab)) {
    keepPanelShown("code", codebaseId !== null);
    for (const panel of [
      "contents",
      "trackers",
      "commit",
      "pull-requests",
    ] as const)
      keepPanelShown(panel, false);
  }
  // Loaded again, it goes on from where the person is by then.
  history.replaceState(null, "", `?window=${windowLabel()}&again=yes`);
  return true;
}
