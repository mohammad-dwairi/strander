import { mockIPC } from "@tauri-apps/api/mocks";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Screen, ScreenProps } from "../../../components/terminal/screen";
import { TerminalPanel } from "../../../features/terminal/terminal-panel";
import { createTerminals, firstPart, type Terminals } from "../terminals";
import { useTerminals } from "../use-terminals";

/** A screen that keeps what is written, because jsdom lays nothing out. */
interface Drawn {
  readonly props: ScreenProps;
  shown: string;
}

let drawn: Drawn[];

vi.mock("../../../components/terminal/screen", () => ({
  createScreen(props: ScreenProps): Screen {
    const element = document.createElement("textarea");
    const it: Drawn = { props, shown: "" };
    drawn.push(it);
    let wantsFocus = false;
    return {
      mount(host) {
        host.append(element);
        props.onSize(80, 24);
        if (wantsFocus) element.focus();
        wantsFocus = false;
        return () => element.remove();
      },
      write(bytes) {
        it.shown += new TextDecoder().decode(bytes);
        return Promise.resolve();
      },
      focus() {
        if (element.isConnected) element.focus();
        else wantsFocus = true;
      },
      hasFocus: () => document.activeElement === element,
      dispose: () => element.remove(),
    };
  },
}));

type Args = { id: string; text?: string; columns?: number; rows?: number };

/** What the page called, and the shells of the core, each of which answers a read when a test has it write or end. */
let calls: [string, Args][];

let shells: Map<string, (bytes: string) => void>;

let busy: boolean;

let refusal: string | undefined;

let answerWrite: (() => void)[] | undefined;

beforeEach(() => {
  drawn = [];
  calls = [];
  shells = new Map();
  busy = false;
  refusal = undefined;
  answerWrite = undefined;
  mockIPC((command, payload) => {
    const { args } = payload as { args: Args };
    calls.push([command, args]);
    if (command === "open_terminal" && refusal)
      throw { kind: "user", code: refusal, message: "" };
    if (command === "is_terminal_busy") return busy;
    if (command === "read_terminal")
      return new Promise((resolve) =>
        shells.set(args.id, (text) =>
          resolve([...new TextEncoder().encode(text)]),
        ),
      );
    if (command === "write_terminal" && answerWrite)
      return new Promise<void>((resolve) => answerWrite!.push(resolve));
    return null;
  });
});

const called = (name: string) =>
  calls.filter(([command]) => command === name).map(([, args]) => args);

function Shown({ terminals }: { readonly terminals: Terminals }) {
  const { isShown } = useTerminals(terminals);
  return (
    <>
      <button>Elsewhere</button>
      {isShown && <TerminalPanel terminals={terminals} />}
    </>
  );
}

/** Shows the terminals, with the first one open. */
async function start() {
  const terminals = createTerminals();
  const user = userEvent.setup();
  const view = render(<Shown terminals={terminals} />);
  await user.click(screen.getByRole("button", { name: "Elsewhere" }));
  expect(calls).toEqual([]);
  terminals.show();
  await waitFor(() => expect(shells.size).toBe(1));
  return { terminals, user, view, id: called("open_terminal")[0].id };
}

const tabs = () =>
  within(screen.getByRole("group", { name: "Terminals" }))
    .getAllByRole("button")
    .map((button) => button.textContent)
    .filter(Boolean);

describe("the terminals", () => {
  it("should start a shell of the size of the screen, show what it writes, and send what is typed", async () => {
    const { id, view } = await start();
    expect(called("open_terminal")).toEqual([
      { id, columns: 80, rows: 24, codebase: null },
    ]);
    expect(terminalHasFocus()).toBe(true);

    shells.get(id)!("$ ");
    await waitFor(() => expect(drawn[0].shown).toBe("$ "));
    drawn[0].props.onInput("ls\r");

    await waitFor(() =>
      expect(called("write_terminal")).toEqual([{ id, text: "ls\r" }]),
    );
    const found = await axe.run(view.container, {
      rules: {
        "color-contrast": { enabled: false },
        region: { enabled: false },
      },
    });
    // The text area here only stands in for the screen.
    expect(found.violations.filter(({ id }) => id !== "label")).toEqual([]);
  });

  it("should send what is typed in order, and the last size alone", async () => {
    const { id } = await start();
    answerWrite = [];
    const { onInput, onSize } = drawn[0].props;

    onInput("a");
    onInput("b");
    onSize(90, 24);
    onInput("c");
    onSize(100, 30);
    expect(called("write_terminal")).toEqual([{ id, text: "a" }]);
    answerWrite.shift()!();

    await waitFor(() =>
      expect(called("write_terminal").at(-1)).toEqual({ id, text: "bc" }),
    );
    expect(called("resize_terminal")).toEqual([{ id, columns: 100, rows: 30 }]);
  });

  it("should go on while they are hidden, and give the focus back", async () => {
    const { terminals, id } = await start();

    terminals.hide();
    await waitFor(() =>
      expect(screen.queryByRole("region", { name: "Terminal" })).toBeNull(),
    );
    expect(screen.getByRole("button", { name: "Elsewhere" })).toBe(
      document.activeElement,
    );
    shells.get(id)!("done");
    await waitFor(() => expect(drawn[0].shown).toBe("done"));
    terminals.show();

    await waitFor(() => expect(terminalHasFocus()).toBe(true));
    expect(called("open_terminal")).toHaveLength(1);
    expect(called("close_terminal")).toHaveLength(0);
  });

  it("should open another one beside the first, and take the name that is free", async () => {
    const { user } = await start();
    await user.click(screen.getByRole("button", { name: "New terminal" }));
    await waitFor(() => expect(shells.size).toBe(2));
    expect(tabs()).toEqual(["Local", "Local (2)"]);

    await user.click(screen.getByRole("button", { name: "Close Local" }));
    await waitFor(() => expect(tabs()).toEqual(["Local (2)"]));
    await user.keyboard("{Meta>}t{/Meta}");

    await waitFor(() => expect(tabs()).toEqual(["Local (2)", "Local"]));
  });

  it("should take the name that the person gives in the menu of a tab, and keep it", async () => {
    const { user } = await start();
    await user.click(screen.getByRole("button", { name: "New terminal" }));
    await user.pointer({
      keys: "[MouseRight]",
      target: screen.getByRole("button", { name: "Local" }),
    });
    await user.click(await screen.findByRole("menuitem", { name: "Rename…" }));
    const field = await screen.findByRole("textbox", { name: "Name" });
    expect(field).toHaveProperty("value", "Local");

    await user.clear(field);
    await user.keyboard("{Enter}");
    expect(screen.getByRole("dialog").textContent).toContain(
      "Give the terminal a name.",
    );
    await user.type(field, " Server {Enter}");

    await waitFor(() => expect(tabs()).toEqual(["Server", "Local (2)"]));
    await waitFor(() => expect(terminalHasFocus()).toBe(true));
    await user.click(screen.getByRole("button", { name: "New terminal" }));
    await waitFor(() =>
      expect(tabs()).toEqual(["Server", "Local (2)", "Local"]),
    );
  });

  it("should rename and open the menu with the keys of a tab, and leave the name with Escape", async () => {
    const { user } = await start();
    const tab = screen.getByRole("button", { name: "Local" });
    act(() => tab.focus());

    await user.keyboard("{Shift>}{F6}{/Shift}");
    await user.type(await screen.findByRole("textbox", { name: "Name" }), "x");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(tabs()).toEqual(["Local"]);
    await waitFor(() => expect(document.activeElement).toBe(tab));
    await user.keyboard("{Shift>}{F10}{/Shift}");
    await user.click(await screen.findByRole("menuitem", { name: "Close" }));

    await waitFor(() => expect(called("close_terminal")).toHaveLength(1));
  });

  it("should change places without a word to what runs in them, and stay on screen", async () => {
    const { user } = await start();
    await user.click(screen.getByRole("button", { name: "New terminal" }));
    await waitFor(() => expect(shells.size).toBe(2));
    const before = calls.length;
    await user.pointer({
      keys: "[MouseRight]",
      target: screen.getByRole("button", { name: "Local" }),
    });
    await user.click(
      await screen.findByRole("menuitem", { name: /Move right/ }),
    );

    expect(tabs()).toEqual(["Local (2)", "Local"]);
    await waitFor(() => expect(terminalHasFocus()).toBe(true));
    expect(calls).toHaveLength(before);
    expect(
      screen
        .getByRole("button", { name: "Local (2)" })
        .getAttribute("aria-current"),
    ).toBe("true");
  });

  it("should close with the last shell that ends", async () => {
    const { id, terminals } = await start();

    shells.get(id)!("");

    await waitFor(() => expect(terminals.state().isShown).toBe(false));
    expect(terminals.state().list).toEqual([]);
  });

  it("should ask before it ends a program, and end it only then", async () => {
    const { user, id, terminals } = await start();
    busy = true;

    await user.click(screen.getByRole("button", { name: "Close Local" }));
    const dialog = await screen.findByRole("dialog");
    expect(called("close_terminal")).toEqual([]);
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(terminals.state().list).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Close Local" }));
    await user.click(
      await screen.findByRole("button", { name: "Close terminal" }),
    );

    await waitFor(() => expect(called("close_terminal")).toEqual([{ id }]));
    expect(terminals.state().isShown).toBe(false);
  });

  it("should say why one did not open", async () => {
    refusal = "terminal.too-many";
    const terminals = createTerminals();
    render(<Shown terminals={terminals} />);

    terminals.show();

    expect((await screen.findByRole("alert")).textContent).toContain(
      "There are 20 terminals open",
    );
    expect(terminals.state().list).toEqual([]);
  });
});

const terminalHasFocus = () =>
  document.activeElement instanceof HTMLTextAreaElement;

it("should cut a long text between two signs", () => {
  const text = `${"a".repeat(15_999)}😀b`;

  expect(firstPart(text)).toBe("a".repeat(15_999));
  expect(firstPart("short")).toBe("short");
});
