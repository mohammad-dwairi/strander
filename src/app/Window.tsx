import { useEffect, useState } from "react";
import { useCreateWritings } from "../features/items/queries";
import { createTerminals } from "../features/terminal/terminals";
import { useWorkspaces } from "../features/workspaces/queries";
import { Entry } from "./Entry";
import { Frame } from "./Frame";
import { keepLastWorkspace } from "./lastWorkspace";

/**
 * The window: the choice of a workspace first, unless there is only one, and then that workspace until the person goes
 * back to the choice.
 */
export function Window() {
  const workspaces = useWorkspaces();
  const [openId, setOpenId] = useState<string>();
  // Above both, because what could not be saved in one workspace stays when the person goes to another.
  const writings = useCreateWritings();
  // Above both too: a program goes on while the person is in another project or workspace.
  const [terminals] = useState(createTerminals);
  /** Whether the person asked for the choice, which is there also when it has one workspace. */
  const [isChoosing, setChoosing] = useState(false);
  const { data } = workspaces;
  const only = !isChoosing && data?.length === 1 ? data[0] : undefined;
  const workspace = data?.find(({ id }) => id === openId) ?? only;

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
        terminals={terminals}
        onLeave={() => {
          writings.end();
          setOpenId(undefined);
          setChoosing(true);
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
