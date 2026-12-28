import { useEffect, useState } from "react";
import { ApprovalDialog } from "../features/agents/ApprovalDialog";
import { useWatchAgents } from "../features/agents/queries";
import { useCreateCodeFiles } from "../features/code/queries";
import { useCreateWritings } from "../features/items/queries";
import { useCreateTicketWritings } from "../features/trackers/queries";
import { createTerminals } from "../features/terminal/terminals";
import { useWorkspaces } from "../features/workspaces/queries";
import { ClosingWindow } from "./ClosingWindow";
import { Entry } from "./Entry";
import { Frame } from "./Frame";
import { keepLastWorkspace } from "./lastWorkspace";
import { windowStart } from "./windowStart";

/**
 * The window: the choice of a workspace first, unless there is only one, and then that workspace until the person goes
 * back to the choice. A window that was opened beside another one begins in the workspace of that one.
 */
export function Window() {
  useWatchAgents();
  const workspaces = useWorkspaces();
  const [begun] = useState(windowStart);
  /** Where it begins, until the person leaves that workspace. */
  const [start, setStart] = useState(begun);
  const [openId, setOpenId] = useState(start?.workspaceId);
  // Above both, because what could not be saved in one workspace stays when the person goes to another.
  const writings = useCreateWritings();
  const codeFiles = useCreateCodeFiles();
  const ticketWritings = useCreateTicketWritings();
  // Above both too: a program goes on while the person is in another project or workspace.
  const [terminals] = useState(createTerminals);
  /** Whether the person asked for the choice, which is there also when it has one workspace. */
  const [isChoosing, setChoosing] = useState(false);
  const { data } = workspaces;
  const only = !isChoosing && data?.length === 1 ? data[0] : undefined;
  const workspace = data?.find(({ id }) => id === openId) ?? only;

  // The app can quit without a word to the page, so what is typed is saved when the person turns to something else.
  useEffect(() => {
    const saveAll = () => {
      writings.saveAll();
      codeFiles.saveAll();
      ticketWritings.saveAll();
    };
    window.addEventListener("blur", saveAll);
    window.addEventListener("pagehide", saveAll);
    return () => {
      window.removeEventListener("blur", saveAll);
      window.removeEventListener("pagehide", saveAll);
    };
  }, [writings, codeFiles, ticketWritings]);

  const shown = workspace ? (
    <Frame
      key={workspace.id}
      workspace={workspace}
      writings={writings}
      codeFiles={codeFiles}
      ticketWritings={ticketWritings}
      terminals={terminals}
      start={start}
      isBeside={begun !== undefined}
      onLeave={() => {
        setStart(undefined);
        writings.end();
        codeFiles.saveAll();
        setOpenId(undefined);
        setChoosing(true);
      }}
    />
  ) : (
    <Entry
      workspaces={workspaces.data}
      error={workspaces.error}
      writings={writings}
      codeFiles={codeFiles}
      ticketWritings={ticketWritings}
      onOpen={(id) => {
        keepLastWorkspace(id);
        setOpenId(id);
      }}
      onRetry={() => void workspaces.refetch()}
    />
  );
  return (
    <>
      {shown}
      <ApprovalDialog />
      <ClosingWindow
        writings={writings}
        codeFiles={codeFiles}
        ticketWritings={ticketWritings}
        terminals={terminals}
      />
    </>
  );
}
