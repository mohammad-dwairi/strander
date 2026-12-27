import { useSyncExternalStore } from "react";
import { v7 as newId } from "uuid";
import { moved } from "../../components/moved";
import { createScreen, type Screen } from "../../components/terminal/screen";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { CommandError } from "../../ipc/types/CommandError";
import {
  closeTerminal,
  openTerminal,
  readTerminal,
  resizeTerminal,
  writeTerminal,
} from "./queries";

export interface OpenTerminal {
  readonly id: string;
  /** Where it started, such as "shop", or "Local" in the home folder, with "(2)" for another one, until the person names it. */
  readonly name: string;
  readonly screen: Screen;
}

export interface TerminalsState {
  readonly isShown: boolean;
  readonly list: readonly OpenTerminal[];
  /** The one on screen. */
  readonly currentId?: string;
  /** Why the last one did not open, or broke off. */
  readonly error?: CommandError;
}

/**
 * The terminals of the window and whether they are shown. They stand above every view, so that a program goes on while
 * they are hidden. Only what a person does opens one: nothing that is read, and no launch.
 */
export interface Terminals {
  readonly state: () => TerminalsState;
  readonly subscribe: (listener: () => void) => () => void;
  /** Shows them and gives the one on screen the focus. The first time, one is opened. */
  readonly show: () => void;
  /** Hides them, and gives the focus back to what had it before. */
  readonly hide: () => void;
  readonly hasFocus: () => boolean;
  /** Opens another one. */
  readonly open: () => void;
  /** Says which codebase the next ones start in. Without one it is the home folder. */
  readonly startIn: (start?: Start) => void;
  readonly select: (id: string) => void;
  readonly rename: (id: string, name: string) => void;
  /** Puts one before another, or at the end when that is null. What runs in them is not told. */
  readonly move: (id: string, beforeId: string | null) => void;
  /** Ends one with everything that runs in it. The last one takes the panel with it. */
  readonly close: (id: string) => void;
}

/** The codebase that a terminal starts in, and its name. */
export interface Start {
  readonly codebase: CodebaseOfProject;
  readonly name: string;
}

export const useTerminals = (terminals: Terminals) =>
  useSyncExternalStore(terminals.subscribe, terminals.state);

/** The most that is sent at once, in UTF-16 code units. In bytes it is under the limit of the core in every language. */
const PART = 16_000;

export function createTerminals(): Terminals {
  const listeners = new Set<() => void>();
  let state: TerminalsState = { isShown: false, list: [] };
  /** What had the focus before the terminals. */
  let before: Element | null = null;
  let start: Start | undefined;

  const set = (change: Partial<TerminalsState>) => {
    state = { ...state, ...change };
    for (const listener of listeners) listener();
  };
  const isOpen = (id: string) => state.list.some((one) => one.id === id);
  const current = () => state.list.find(({ id }) => id === state.currentId);
  const hasFocus = () => current()?.screen.hasFocus() ?? false;

  /** Takes one out of the list. Its neighbour takes its place, and the focus when it is to go on in the terminals. */
  const drop = (id: string, keepsFocus: boolean, error?: CommandError) => {
    const at = state.list.findIndex((one) => one.id === id);
    if (at < 0) return;
    const list = state.list.filter((one) => one.id !== id);
    const next =
      id === state.currentId
        ? (list[at] ?? list.at(-1))
        : list.find((one) => one.id === state.currentId);
    const { screen } = state.list[at];
    if (keepsFocus && next) next.screen.focus();
    if (keepsFocus && !next && !error) giveBack();
    set({
      list,
      currentId: next?.id,
      error,
      isShown: state.isShown && (list.length > 0 || error !== undefined),
    });
    screen.dispose();
  };

  const giveBack = () => {
    if (before instanceof HTMLElement && before.isConnected) before.focus();
    before = null;
  };

  const open = () => {
    const id = newId();
    const screen = createScreen(
      connect(id, start?.codebase, {
        onBytes: (bytes) => screen.write(bytes),
        onEnd: (error) =>
          drop(id, id === state.currentId && screen.hasFocus(), error),
        isOpen: () => isOpen(id),
      }),
    );
    screen.focus();
    const name = freeName(start?.name ?? "Local", state.list);
    set({
      isShown: true,
      list: [...state.list, { id, name, screen }],
      currentId: id,
      error: undefined,
    });
  };

  return {
    state: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    show() {
      if (!hasFocus()) before = document.activeElement;
      const shown = current();
      if (!shown) return open();
      shown.screen.focus();
      set({ isShown: true });
    },
    hide() {
      if (hasFocus()) giveBack();
      set({ isShown: false, error: undefined });
    },
    hasFocus,
    open,
    startIn(next) {
      start = next;
    },
    select(id) {
      state.list.find((one) => one.id === id)?.screen.focus();
      set({ currentId: id });
    },
    rename(id, name) {
      set({
        list: state.list.map((one) => (one.id === id ? { ...one, name } : one)),
      });
    },
    move(id, beforeId) {
      const ids = moved(
        state.list.map((one) => one.id),
        id,
        beforeId,
      );
      set({
        list: ids.map((id) => state.list.find((one) => one.id === id)!),
      });
    },
    close(id) {
      drop(id, true);
      void closeTerminal(id);
    },
  };
}

interface Listener {
  readonly onBytes: (bytes: Uint8Array) => Promise<void>;
  readonly onEnd: (error?: CommandError) => void;
  /** Whether the person still has it open. */
  readonly isOpen: () => boolean;
}

/**
 * Joins a screen to a terminal of the core, which starts once the screen knows its size. Commands can overtake each other
 * on their way, so what is typed waits for the answer to what was typed before.
 */
function connect(
  id: string,
  codebase: CodebaseOfProject | undefined,
  { onBytes, onEnd, isOpen }: Listener,
) {
  let typed = "";
  let size: readonly [number, number] | undefined;
  let hasStarted = false;
  let isRunning = false;
  let isSending = false;

  const start = async () => {
    const [columns, rows] = size!;
    size = undefined;
    try {
      await openTerminal(id, columns, rows, codebase);
      // Closed before it was there: nobody would close it later.
      if (!isOpen()) return void closeTerminal(id);
      isRunning = true;
      void send();
      for (;;) {
        const bytes = await readTerminal(id);
        if (bytes.length === 0) return onEnd();
        await onBytes(bytes);
      }
    } catch (error) {
      onEnd(error as CommandError);
    } finally {
      isRunning = false;
    }
  };
  const send = async () => {
    if (isSending || !isRunning) return;
    isSending = true;
    try {
      while (isRunning && (size || typed)) {
        if (size) {
          const [columns, rows] = size;
          size = undefined;
          await resizeTerminal(id, columns, rows);
        } else {
          const part = firstPart(typed);
          typed = typed.slice(part.length);
          await writeTerminal(id, part);
        }
      }
    } catch {
      // The shell has just ended, which the reading tells.
      typed = "";
    } finally {
      isSending = false;
    }
  };

  return {
    onInput(text: string) {
      typed += text;
      void send();
    },
    onSize(columns: number, rows: number) {
      size = [columns, rows];
      if (hasStarted) return void send();
      hasStarted = true;
      void start();
    },
  };
}

/** The start of a text, which ends between two signs and never inside one. */
export function firstPart(text: string) {
  if (text.length <= PART) return text;
  const last = text.charCodeAt(PART - 1);
  return text.slice(0, last >= 0xd800 && last < 0xdc00 ? PART - 1 : PART);
}

function freeName(first: string, list: readonly OpenTerminal[]) {
  for (let number = 1; ; number++) {
    const name = number === 1 ? first : `${first} (${number})`;
    if (!list.some((one) => one.name === name)) return name;
  }
}
