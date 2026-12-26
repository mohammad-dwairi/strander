import { useEffect, useState } from "react";
import { useCreateWritings } from "../features/items/queries";
import { useWorkspaces } from "../features/workspaces/queries";
import { Entry } from "./Entry";
import { Frame } from "./Frame";
import { keepLastWorkspace } from "./lastWorkspace";

/** The window: the choice of a workspace first, and then that workspace until the person goes back to the choice. */
export function Window() {
  const workspaces = useWorkspaces();
  const [openId, setOpenId] = useState<string>();
  // Above both, because what could not be saved in one workspace stays when the person goes to another.
  const writings = useCreateWritings();
  const workspace = workspaces.data?.find(({ id }) => id === openId);

  // The app can quit without a word to the page, so what is typed is saved when the person turns to something else.
  useEffect(() => {
    window.addEventListener("blur", writings.saveAll);
    window.addEventListener("pagehide", writings.saveAll);
    return () => {
      window.removeEventListener("blur", writings.saveAll);
      window.removeEventListener("pagehide", writings.saveAll);
    };
  }, [writings]);

  if (workspace)
    return (
      <Frame
        key={workspace.id}
        workspace={workspace}
        writings={writings}
        onLeave={() => {
          writings.end();
          setOpenId(undefined);
        }}
      />
    );
  return (
    <Entry
      workspaces={workspaces.data}
      error={workspaces.error}
      writings={writings}
      onOpen={(id) => {
        keepLastWorkspace(id);
        setOpenId(id);
      }}
      onRetry={() => void workspaces.refetch()}
    />
  );
}
