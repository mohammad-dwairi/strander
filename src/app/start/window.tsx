import { useCallback, useEffect, useState } from "react";
import { ApprovalDialog } from "../../features/agents";
import type { Shown } from "../../ipc/types/shown";
import { useWatchAgents } from "../../records/agent";
import { useCreateCodeFiles } from "../../records/codebase";
import { useCreateWritings } from "../../records/item";
import { createTerminals } from "../../records/terminal";
import { useCreateTicketWritings } from "../../records/tracker";
import { useWorkspaces } from "../../records/workspace";
import { Frame } from "../frame";
import { createKeptPlaces, keepLastWorkspace, lastWorkspace } from "../places";
import { ClosingWindow } from "./closing-window";
import { Entry } from "./entry";
import { beginWindow } from "./window-start";

/** The workspace that is open, and what the person went there for. */
interface OpenWorkspace {
  readonly id?: string;
  readonly itemId?: string;
}

/**
 * The window: the workspace that was open last, or else Personal, until the person goes to another one. A window that was
 * opened beside another one begins where the person asked for.
 */
export function Window() {
  useWatchAgents();
  const workspaces = useWorkspaces();
  const [comesBack] = useState(beginWindow);
  const [open, setOpen] = useState<OpenWorkspace>(() => ({
    id: lastWorkspace(),
  }));
  // Above all of them, because what could not be saved in one workspace stays when the person goes to another.
  const writings = useCreateWritings();
  const codeFiles = useCreateCodeFiles();
  const ticketWritings = useCreateTicketWritings();
  // Above them too: a program goes on while the person is in another project or workspace.
  const [terminals] = useState(createTerminals);
  // And so does what is open in each, for when the person comes back.
  const [places] = useState(() => createKeptPlaces(comesBack));
  /** What a notification leads to, until it is in sight. */
  const [shown, setShown] = useState<Shown>();
  const endShown = useCallback(() => setShown(undefined), []);
  const { data } = workspaces;
  // One that was open last can be gone.
  const workspace =
    data?.find(({ id }) => id === open.id) ??
    data?.find(({ isPersonal }) => isPersonal);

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

  const frame = workspace ? (
    <Frame
      key={workspace.id}
      workspace={workspace}
      workspaces={data ?? []}
      kept={places}
      firstId={open.id === workspace.id ? open.itemId : undefined}
      writings={writings}
      codeFiles={codeFiles}
      ticketWritings={ticketWritings}
      terminals={terminals}
      shown={shown}
      onShown={endShown}
      onWorkspace={(id, itemId) => {
        if (id === workspace.id) return;
        writings.end();
        codeFiles.saveAll();
        ticketWritings.saveAll();
        keepLastWorkspace(id);
        setOpen({ id, itemId });
      }}
    />
  ) : (
    <Entry
      error={workspaces.error}
      writings={writings}
      codeFiles={codeFiles}
      ticketWritings={ticketWritings}
      onRetry={() => void workspaces.refetch()}
    />
  );
  return (
    <>
      {frame}
      <ApprovalDialog />
      <ClosingWindow
        writings={writings}
        codeFiles={codeFiles}
        ticketWritings={ticketWritings}
        terminals={terminals}
        onShow={setShown}
      />
    </>
  );
}
