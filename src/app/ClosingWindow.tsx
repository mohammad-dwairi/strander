import { useState } from "react";
import { Dialog } from "../components/Dialog";
import type { CodeFiles } from "../features/code/codeFiles";
import { nameOf } from "../features/code/places";
import { isUnsaved, type Writings } from "../features/items/writings";
import { isTerminalBusy } from "../features/terminal/queries";
import type { Terminals } from "../features/terminal/terminals";
import {
  isTicketUnsaved,
  type TicketWritings,
} from "../features/trackers/ticketWritings";
import { useEndWindow, useWatchWindow } from "../features/windows/queries";
import type { Shown } from "../ipc/types/Shown";
import { errorWords } from "../features/words";

/** How long a save can take until the person is asked whether to wait for it, in milliseconds. */
const LONGEST_SAVE = 3000;

interface Typed {
  readonly writings: Writings;
  readonly codeFiles: CodeFiles;
  readonly ticketWritings: TicketWritings;
}

export interface ClosingWindowProps extends Typed {
  readonly terminals: Terminals;
  /** Shows what the person pressed a notification about. */
  readonly onShow: (shown: Shown) => void;
}

/** What ends with the window. */
interface Lost {
  /** The names of what could not be saved. */
  readonly unsaved: readonly string[];
  /** The names of the terminals in which a program runs. */
  readonly busy: readonly string[];
  /** Whether a comment is typed that was not sent. */
  readonly hasComment: boolean;
}

const unsavedIn = ({ writings, codeFiles, ticketWritings }: Typed) => [
  ...[...writings.all().values()]
    .filter(isUnsaved)
    .map(({ saved }) => saved.title),
  ...[...codeFiles.all().values()]
    .filter((file) => file.isUnsaved)
    .map(({ path }) => nameOf(path)),
  ...[...ticketWritings.all().values()]
    .filter(isTicketUnsaved)
    .map(({ saved }) => saved.title),
];

/** Saves what is typed, and gives the names of what is not saved after that. */
async function saveAll(typed: Typed) {
  const all = [typed.writings, typed.codeFiles, typed.ticketWritings];
  all.forEach((one) => one.saveAll());
  const isSaving = () =>
    all.some((one) => [...one.all().values()].some((each) => each.isSaving));
  await new Promise<void>((resolve) => {
    const ends = [() => clearTimeout(late)];
    const end = () => {
      ends.forEach((stop) => stop());
      resolve();
    };
    const late = setTimeout(end, LONGEST_SAVE);
    // In a moment of its own, because what is typed meanwhile is saved right after the save before it.
    const look = () => queueMicrotask(() => !isSaving() && end());
    ends.push(...all.map((one) => one.subscribe(look)));
    look();
  });
  return unsavedIn(typed);
}

/**
 * What happens when the person closes this window while there are others: everything is saved, and the window ends. They are
 * asked first when something would be lost by it.
 */
export function ClosingWindow({
  terminals,
  onShow,
  ...typed
}: ClosingWindowProps) {
  const [lost, setLost] = useState<Lost>();
  const end = useEndWindow();
  const leave = () => {
    // A scratch without a word goes with the window, as everywhere that a person leaves one.
    typed.writings.leave();
    end.mutate();
  };
  useWatchWindow(async () => {
    const unsaved = await saveAll(typed);
    const { list } = terminals.state();
    const isBusy = await Promise.all(list.map(({ id }) => isTerminalBusy(id)));
    const busy = list.filter((_, at) => isBusy[at]).map(({ name }) => name);
    const hasComment = typed.ticketWritings.comments().size > 0;
    if (unsaved.length + busy.length > 0 || hasComment)
      setLost({ unsaved, busy, hasComment });
    else leave();
  }, onShow);
  if (!lost && !end.error) return null;
  const { unsaved = [], busy = [], hasComment = false } = lost ?? {};
  return (
    <Dialog
      isAlert
      kind="danger"
      title="Close this window?"
      action="Close window"
      isPending={end.isPending}
      problem={end.error ? errorWords(end.error) : undefined}
      onSubmit={leave}
      onClose={() => {
        setLost(undefined);
        end.reset();
      }}
    >
      {busy.length > 0 && (
        <p>
          {busy.length === 1
            ? `A program still runs in the terminal “${busy[0]}”, and ends with this window.`
            : `Programs still run in these terminals, and end with this window: ${busy.map((name) => `“${name}”`).join(", ")}.`}
        </p>
      )}
      {unsaved.length > 0 && (
        <p>
          What you typed last here is not saved, and will be lost:{" "}
          {unsaved.map((name) => `“${name}”`).join(", ")}.
        </p>
      )}
      {hasComment && (
        <p>You typed a comment and did not send it. It will be lost.</p>
      )}
    </Dialog>
  );
}
