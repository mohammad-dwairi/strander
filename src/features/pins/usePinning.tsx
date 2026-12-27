import type { ReactNode } from "react";
import type { PinChoice } from "../../ipc/types/PinChoice";
import type { PinPage } from "../../ipc/types/PinPage";
import { PinItems } from "./PinItems";
import { usePins, useSetPin } from "./queries";

/** Pins what is in a project, or in the workspace itself without one, from any menu there. */
export function usePinning(workspaceId: string, projectId: string | null) {
  const onHome = usePins({ workspaceId, projectId: null }).data;
  const onPage = usePins({ workspaceId, projectId }).data;
  const set = useSetPin();
  const pages: readonly PinPage[] = projectId ? ["project", "home"] : ["home"];
  const pinsOf = (page: PinPage) => (page === "home" ? onHome : onPage) ?? [];
  const change = (choice: Omit<PinChoice, "workspaceId">) =>
    set.mutate({ workspaceId, ...choice });
  return {
    /** What the menu of the item or the tracker with that id offers. */
    menuOf: (id: string): ReactNode => (
      <PinItems
        pages={pages}
        isPinned={(page) => pinsOf(page).some((pin) => pin.id === id)}
        onPin={(page, isPinned) => change({ projectId, id, page, isPinned })}
      />
    ),
    error: set.error,
    reset: set.reset,
  };
}
