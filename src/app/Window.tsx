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
import { keepLastWorkspace, lastWorkspace } from "./lastWorkspace";
import { createKeptPlaces } from "./usePlaces";
import { windowStart } from "./windowStart";

/** The workspace that is open, and what the person went there for. */
interface OpenWorkspace {
  readonly id?: string;
  readonly itemId?: string;
}

/**
 * The window: the workspace that was open last, or else Personal, until the person goes to another one. A window that was
 * opened beside another one begins in the workspace of that one, and the next launch knows nothing of it.
 */
export function Window() {
  useWatchAgents();
  const workspaces = useWorkspaces();
  const [begun] = useState(windowStart);
  /** Where it begins, until the person leaves that workspace. */
  const [start, setStart] = useState(begun);
  const [open, setOpen] = useState<OpenWorkspace>(() => ({
    id: begun ? begun.workspaceId : lastWorkspace(),
  }));
  // Above all of them, because what could not be saved in one workspace stays when the person goes to another.
  const writings = useCreateWritings();
  const codeFiles = useCreateCodeFiles();
  const ticketWritings = useCreateTicketWritings();
  // Above them too: a program goes on while the person is in another project or workspace.
  const [terminals] = useState(createTerminals);
  // And so does what is open in each, for when the person comes back.
  const [places] = useState(() => createKeptPlaces(begun));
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

  const shown = workspace ? (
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
      start={start}
      onWorkspace={(id, itemId) => {
        if (id === workspace.id) return;
        writings.end();
        codeFiles.saveAll();
        ticketWritings.saveAll();
        setStart(undefined);
        if (!begun) keepLastWorkspace(id);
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
