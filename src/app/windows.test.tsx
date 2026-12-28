import { mockIPC } from "@tauri-apps/api/mocks";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Screen, ScreenProps } from "../components/terminal/screen";
import { noteOtherWindows } from "../ipc/commands";
import type { NewsSince } from "../ipc/types/NewsSince";
import type { Project } from "../ipc/types/Project";
import type { WindowNews } from "../ipc/types/WindowNews";
import type { WindowStart } from "../ipc/types/WindowStart";
import type { Workspace } from "../ipc/types/Workspace";
import { App } from "./App";

/** A screen without a size, because jsdom lays nothing out. */
vi.mock("../components/terminal/screen", () => ({
  createScreen: ({ onSize }: ScreenProps): Screen => ({
    mount: () => {
      onSize(80, 24);
      return () => {};
    },
    write: () => Promise.resolve(),
    focus: () => {},
    hasFocus: () => false,
    dispose: () => {},
  }),
}));

const acme: Workspace = {
  id: "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ea1",
  revision: 1,
  name: "Acme",
  createdAt: "2026-12-01T08:00:00Z",
  updatedAt: "2026-12-01T08:00:00Z",
};
const checkout: Project = {
  id: "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e01",
  workspaceId: acme.id,
  revision: 1,
  colour: "teal",
  details: { name: "Checkout speed", description: "" },
  createdAt: "2026-12-01T08:00:00Z",
  updatedAt: "2026-12-20T08:00:00Z",
};
const garden: Project = {
  ...checkout,
  id: "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e02",
  details: { name: "Garden", description: "" },
};

const user = userEvent.setup();
let projects: Project[];
let opened: WindowStart[];
let ended: number;
/** Whether a program runs in every terminal. */
let isBusy: boolean;
let news: WindowNews;
let wake: () => void;

/** Has the core tell the page something new. */
function tell(change: Partial<WindowNews>) {
  news = { ...news, ...change, version: news.version + 1 };
  wake();
}

beforeEach(() => {
  localStorage.clear();
  projects = [checkout, garden];
  opened = [];
  ended = 0;
  isBusy = false;
  news = { version: 1, changes: 0, closings: 0, isAlone: false };
  wake = () => {};
  mockIPC(async (command, payload) => {
    if (command.startsWith("plugin:")) return false;
    const { args } = payload as { args: unknown };
    switch (command) {
      case "list_workspaces":
        return [acme];
      case "list_projects":
        return projects;
      case "read_last_saved":
        return { at: null };
      case "open_window":
        opened.push(args as WindowStart);
        return null;
      case "end_window":
        ended++;
        return null;
      case "is_terminal_busy":
        return isBusy;
      case "watch_window":
        if ((args as NewsSince).version === news.version)
          await new Promise<void>((resolve) => (wake = resolve));
        return news;
      case "watch_agents":
      case "read_terminal":
        return new Promise(() => {});
      case "open_terminal":
      case "resize_terminal":
      case "close_terminal":
      case "note_open":
      case "tell_windows":
        return null;
      default:
        if (command.startsWith("list_")) return [];
        throw { kind: "user", code: "app.internal", message: command };
    }
  });
});

afterEach(() => {
  history.replaceState(null, "", "/");
  noteOtherWindows(false);
});

const title = () => screen.queryByRole("heading", { level: 1 })?.textContent;
const beginAt = (start: Record<string, string>) =>
  history.replaceState(null, "", `/?${new URLSearchParams(start).toString()}`);
/** Shows the window beside another one, with a project. */
async function showBeside() {
  beginAt({ workspace: acme.id, project: checkout.id });
  render(<App />);
  await waitFor(() => expect(title()).toBe("Checkout speed"));
}

describe("a window that was opened beside another one", () => {
  it("should begin in its project, and keep nothing for the next launch", async () => {
    const key = `open-projects-${acme.id}`;
    localStorage.setItem(key, JSON.stringify([garden.id]));

    await showBeside();

    expect(document.title).toBe("Checkout speed");
    expect(screen.queryByRole("navigation", { name: "Open projects" })).toBe(
      null,
    );
    expect(localStorage.getItem(key)).toBe(JSON.stringify([garden.id]));
  });

  it("should read again what another window changed", async () => {
    await showBeside();

    projects = [
      { ...checkout, details: { name: "Faster checkout", description: "" } },
    ];
    tell({ changes: 1 });

    await waitFor(() => expect(title()).toBe("Faster checkout"));
  });

  it("should leave a project that another window deleted", async () => {
    await showBeside();

    projects = [garden];
    tell({ changes: 1 });

    await waitFor(() => expect(document.title).toBe("Home"));
  });
});

describe("to open another window", () => {
  it("should be offered for a project, by its menu on Home and by the keys in it", async () => {
    render(<App />);
    const list = await screen.findByRole("listbox", { name: "Projects" });
    fireEvent.contextMenu(within(list).getByRole("option", { name: "Garden" }));
    await user.click(
      screen.getByRole("menuitem", { name: "Open in new window" }),
    );
    const start = {
      workspaceId: acme.id,
      projectId: garden.id,
      tabId: null,
      codebaseId: null,
    };
    await waitFor(() => expect(opened).toEqual([start]));

    await user.click(within(list).getByRole("option", { name: "Garden" }));
    await waitFor(() => expect(title()).toBe("Garden"));
    await user.keyboard("{Shift>}{F4}{/Shift}");
    await waitFor(() => expect(opened).toEqual([start, start]));
  });
});

describe("to close one of several windows", () => {
  it("should end it without a question when nothing is lost", async () => {
    await showBeside();
    tell({ closings: 1 });
    await waitFor(() => expect(ended).toBe(1));
    expect(screen.queryByRole("alertdialog")).toBe(null);
  });

  it("should ask first when a program runs in one of its terminals", async () => {
    await showBeside();
    await user.click(screen.getByRole("button", { name: "Terminal" }));
    await screen.findByRole("region", { name: "Terminal" });
    isBusy = true;

    tell({ closings: 1 });
    const question = () =>
      screen.findByRole("alertdialog", { name: "Close this window?" });
    await question();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBe(null);
    expect(ended).toBe(0);

    tell({ closings: 2 });
    await question();
    await user.click(screen.getByRole("button", { name: "Close window" }));
    await waitFor(() => expect(ended).toBe(1));
  });
});
