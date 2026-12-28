import { mockIPC } from "@tauri-apps/api/mocks";
import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Activity } from "../../ipc/types/activity";
import type { ActivityOfPlace } from "../../ipc/types/activity-of-place";
import type { Agent } from "../../ipc/types/agent";
import type { AgentsState } from "../../ipc/types/agents-state";
import type { Item } from "../../ipc/types/item";
import type { ItemDetails } from "../../ipc/types/item-details";
import type { Project } from "../../ipc/types/project";
import type { Workspace } from "../../ipc/types/workspace";
import { App } from "../start/app";

const NOW = new Date(2027, 0, 13, 10, 34);

const id = (last: string) => `0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8${last}`;

const at = (hour: number, minute: number) =>
  new Date(2027, 0, 13, hour, minute).toISOString();

const dates = { createdAt: at(8, 0), updatedAt: at(8, 0) };

const workspace: Workspace = {
  ...{ id: id("ea1"), revision: 1, name: "Personal", isPersonal: true },
  ...dates,
};

const project: Project = {
  ...{ id: id("e01"), workspaceId: workspace.id, revision: 1, colour: "teal" },
  details: { name: "Checkout speed", description: "" },
  ...dates,
};

const plan = (steps: string[]): ItemDetails => ({
  title: "Under 400 ms",
  content: {
    ...{ kind: "plan", goal: "Fast.", approach: "", decisions: [], steps },
    openQuestions: "",
  },
});

const before = plan(["Price the basket"]);

const after = plan(["Price the basket", "Keep it open"]);

const place: ActivityOfPlace = {
  ...{ in: "item", id: id("eb1"), kind: "plan", title: "Under 400 ms" },
};

const claude: Agent = {
  ...{ id: id("ec1"), app: "Claude Code", status: { is: "working" } },
  at: at(10, 33),
  about: { workspaceId: workspace.id, projectId: project.id, place },
  ...{ summary: null, isHere: true },
};

const changed: Activity = {
  ...{ id: 7, app: "Claude Code", projectId: project.id, place },
  did: { do: "change", parts: ["steps"] },
  ...{ undoneBy: null, isKept: false, at: at(10, 33) },
};

let state: AgentsState;

let activity: Activity[];

let item: Item;

let asked: [command: string, args: unknown][];

let wake: () => void;

/** What the core tells the page next. */
const become = (change: Partial<AgentsState>) =>
  act(async () => {
    state = { ...state, ...change, version: state.version + 1 };
    wake();
    // The page rests between two answers.
    await new Promise((resolve) => setTimeout(resolve, 80));
  });

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  vi.stubGlobal("innerWidth", 1440);
  localStorage.clear();
  state = {
    ...{ version: 1, changes: 0, isOn: true, allowed: [], waiting: [] },
    helper: {
      name: "strander",
      path: "/Applications/Strander.app/strander-mcp",
      profile: null,
    },
    agents: [],
    claims: [],
  };
  activity = [];
  item = {
    ...{ id: place.id, projectId: project.id, folderId: null, place: 1 },
    ...{ details: before, revision: 1, format: [], ...dates },
  };
  asked = [];
  mockIPC(async (command, payload) => {
    const { args } = payload as { args: Record<string, unknown> };
    switch (command) {
      case "watch_agents":
        while (args.version === state.version)
          await new Promise<void>((resolve) => (wake = resolve));
        return state;
      case "list_workspaces":
        return [
          workspace,
          ...["Acme", "Family"].map((name, at) => ({
            ...workspace,
            ...{ id: id(`ea${at + 2}`), name, isPersonal: false },
          })),
        ];
      case "list_projects":
        return [project];
      case "read_last_saved":
        return { at: null };
      case "list_items":
        return args.projectId
          ? [
              {
                ...{ id: item.id, folderId: null, place: 1, kind: "plan" },
                ...{ title: item.details.title, revision: item.revision },
                ...{ linked: [], updatedAt: item.updatedAt },
              },
            ]
          : [];
      case "list_folders":
      case "list_recent_items":
      case "list_announcements":
      case "list_pins":
      case "list_reminders":
      case "list_codebases":
      case "list_trackers":
      case "list_linked_tickets":
        return [];
      case "read_item":
        return item;
      case "list_activity":
        return activity;
      case "read_change":
        return {
          ...{ app: changed.app, at: changed.at },
          states: { of: "item", before, after },
        };
      default:
        asked.push([command, args]);
        return null;
    }
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const user = userEvent.setup();

const button = (name: string | RegExp) => screen.findByRole("button", { name });

const activityPanel = () =>
  within(screen.getByRole("region", { name: "Activity" }));

const askedFor = (command: string) =>
  asked.filter(([name]) => name === command).map(([, args]) => args);

async function openPlan() {
  render(<App />);
  await user.click(await button("Choose a project"));
  await user.click(screen.getByRole("menuitem", { name: "All projects" }));
  await user.click(
    await screen.findByRole("option", { name: /^Checkout speed/ }),
  );
  await user.click(await screen.findByRole("row", { name: /^Under 400 ms/ }));
  await screen.findByRole("heading", { level: 1, name: "Under 400 ms" });
}

async function expectAccessible() {
  const { violations } = await axe.run(document.body, {
    rules: { "color-contrast": { enabled: false } },
  });
  expect(violations.map(({ id, nodes }) => [id, nodes[0].html])).toEqual([]);
}

describe("an app that asks to use Strander", () => {
  it("should be allowed by the person alone, who is told what it means", async () => {
    render(<App />);
    await screen.findByRole("heading", { level: 1 });

    await become({
      waiting: [{ name: "Claude Code", covered: null, usedPersonal: false }],
    });
    const dialog = within(
      await screen.findByRole("alertdialog", {
        name: "Let “Claude Code” use Strander?",
      }),
    );
    expect(
      dialog.getByText("Acme and Family, with everything in them."),
    ).toBeTruthy();
    // Nothing of Personal unless the person says so.
    const personal = dialog.getByRole<HTMLInputElement>("switch", {
      name: "Claude Code can use Personal",
    });
    expect(personal.checked).toBe(false);
    await expectAccessible();
    await user.click(dialog.getByRole("button", { name: "Allow" }));

    expect(askedFor("decide_agent")).toEqual([
      { app: "Claude Code", isAllowed: true, usesPersonal: false },
    ]);
    await become({ waiting: [] });
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("should be allowed once more when it can do more, with what is new", async () => {
    render(<App />);
    await screen.findByRole("heading", { level: 1 });

    await become({
      waiting: [{ name: "Claude Code", covered: 1, usedPersonal: true }],
    });
    const dialog = within(
      await screen.findByRole("alertdialog", {
        name: "Let “Claude Code” do more in Strander?",
      }),
    );
    expect(dialog.getByText("New since you allowed it")).toBeTruthy();
    expect(dialog.getByText(/^Create and change projects/)).toBeTruthy();
    await expectAccessible();
    // What the person said about Personal before stays, until they say something else.
    await user.click(dialog.getByRole("button", { name: "Allow" }));
    expect(askedFor("decide_agent")).toEqual([
      { app: "Claude Code", isAllowed: true, usesPersonal: true },
    ]);
  });

  it("should be refused by a dialog that is left", async () => {
    render(<App />);
    await screen.findByRole("heading", { level: 1 });
    await become({
      waiting: [{ name: "Codex", covered: null, usedPersonal: false }],
    });
    await screen.findByRole("alertdialog");

    await user.keyboard("{Escape}");

    expect(askedFor("decide_agent")).toEqual([
      { app: "Codex", isAllowed: false, usesPersonal: false },
    ]);
  });
});

describe("AI access", () => {
  it("should be turned on in the settings, which say how to connect an app", async () => {
    state = { ...state, isOn: false };
    render(<App />);
    await user.click(await button("Settings"));
    await user.click(screen.getByRole("menuitem", { name: "AI access…" }));
    const dialog = within(screen.getByRole("dialog", { name: "AI access" }));
    expect(dialog.queryByText("Connect an app")).toBeNull();

    await user.click(dialog.getByRole("switch"));

    expect(askedFor("turn_agent_access")).toEqual([{ isOn: true }]);
    await become({
      isOn: true,
      allowed: [
        {
          name: "Claude Code",
          allowedAt: at(10, 28),
          covers: 3,
          usesPersonal: false,
        },
      ],
    });
    expect(dialog.getByText(/^claude mcp add --scope user/)).toBeTruthy();
    expect(dialog.getByText("Allowed today at 10:28")).toBeTruthy();
    await expectAccessible();
    await user.click(
      dialog.getByRole("switch", { name: "Claude Code can use Personal" }),
    );
    expect(askedFor("allow_personal")).toEqual([
      { app: "Claude Code", usesPersonal: true },
    ]);
    await user.click(
      dialog.getByRole("button", { name: "Remove Claude Code" }),
    );
    expect(askedFor("forget_agent")).toEqual([{ app: "Claude Code" }]);
  });
});

describe("an app at work", () => {
  it("should be in the title bar, and lead to what it does", async () => {
    await openPlan();
    expect(screen.queryByRole("button", { name: /Claude Code/ })).toBeNull();

    await become({ agents: [claude] });
    await user.click(await button("Claude Code Working"));

    const card = within(screen.getByRole("region", { name: "Claude Code" }));
    expect(card.getByRole("status").textContent).toBe("Working");
    expect(screen.queryByRole("region", { name: "Details" })).toBeNull();
    expect(
      screen.getByRole("img", { name: "Claude Code is here" }),
    ).toBeTruthy();
    await expectAccessible();
  });

  it("should count as quiet once nothing is heard of it", async () => {
    await openPlan();
    await become({ agents: [{ ...claude, at: at(10, 20) }] });

    expect(await button("Claude Code Quiet since 10:20")).toBeTruthy();
    expect(screen.queryByRole("img", { name: /is here/ })).toBeNull();
  });

  it("should be answered with a choice or in other words", async () => {
    await openPlan();
    const question = {
      ...{ id: "q1", text: "How often?", choices: ["Once", "Twice"] },
    };
    await become({
      agents: [{ ...claude, status: { is: "asking", question } }],
    });
    await user.click(await button("Claude Code Needs your answer"));
    await expectAccessible();

    await user.click(await button("Twice"));
    await become({
      agents: [
        {
          ...claude,
          status: { is: "asking", question: { ...question, id: "q2" } },
        },
      ],
    });
    await user.type(
      screen.getByRole("textbox", { name: "Another answer" }),
      "Never{Enter}",
    );

    expect(askedFor("answer_agent")).toEqual([
      { questionId: "q1", text: "Twice" },
      { questionId: "q2", text: "Never" },
    ]);
  });

  it("should show what it writes where it writes it, and what that changed", async () => {
    await openPlan();
    item = { ...item, details: after, revision: 2 };
    activity = [changed];
    await become({ agents: [claude], changes: 1 });

    expect(await screen.findByDisplayValue("Keep it open")).toBeTruthy();
    expect(await screen.findByText("Claude Code, 10:33")).toBeTruthy();
    const step = screen.getByDisplayValue("Keep it open").closest("li")!;
    await waitFor(() => expect(step.dataset.fresh).toBe("true"));
    expect(
      screen.getByDisplayValue("Price the basket").closest("li")!.dataset.fresh,
    ).toBeUndefined();

    await user.click(await button(/^Claude Code Working/));
    await user.click(await button(/^Show changes/));
    const rows = within(await screen.findByRole("region", { name: "After" }));
    expect(
      rows.getAllByRole("listitem").map(({ textContent }) => textContent),
    ).toEqual(["1Price the basket", "2Keep it openAdded"]);
    await expectAccessible();

    await become({ agents: [{ ...claude, status: { is: "finished" } }] });
    await user.click(await button("Close Under 400 ms, changes"));
    await screen.findByDisplayValue("Keep it open");
    expect(screen.queryByText("Claude Code, 10:33")).toBeNull();
  });

  it("should have each of its changes taken back, and a creation after a question", async () => {
    activity = [
      changed,
      { ...changed, id: 6, did: { do: "comment" } },
      { ...changed, id: 5, undoneBy: 9 },
    ];
    await openPlan();
    await user.click(await button("Activity"));
    await activityPanel().findByText(/^Claude Code · Changed Steps/);

    await user.click(activityPanel().getByRole("button", { name: /^Redo/ }));
    await user.click(
      activityPanel().getByRole("button", { name: /^Undo: Changed/ }),
    );
    await user.click(
      activityPanel().getByRole("button", { name: /^Undo: Commented/ }),
    );
    expect(askedFor("undo_change")).toHaveLength(2);
    await user.click(
      within(
        screen.getByRole("dialog", { name: "Delete this comment?" }),
      ).getByRole("button", { name: "Delete it" }),
    );

    expect(
      askedFor("undo_change").map((args) => (args as { id: number }).id),
    ).toEqual([9, 7, 6]);
  });

  it("should be followed to a home page by what it did around the items", async () => {
    const other = {
      app: "Claude Code",
      undoneBy: null,
      isKept: false,
      at: at(10, 33),
    };
    activity = [
      {
        ...{ ...other, id: 8, projectId: project.id },
        place: { in: "folder", id: id("fd1"), title: "Drafts" },
        did: { do: "create" },
      },
      {
        ...{ ...other, id: 7, projectId: null },
        place: { in: "workspace" },
        did: { do: "sort" },
      },
      {
        ...{ ...other, id: 6, projectId: project.id, isKept: true },
        place: { in: "folder", id: id("fd2"), title: "Mine by now" },
        did: { do: "create" },
      },
    ];
    await openPlan();
    await user.click(await button("Activity"));
    await user.click(
      await activityPanel().findByRole("button", { name: /^Undo: Created/ }),
    );
    const dialog = within(
      screen.getByRole("dialog", { name: "Delete “Drafts”?" }),
    );
    expect(dialog.getByText(/What is in it stays/)).toBeTruthy();
    await user.click(dialog.getByRole("button", { name: "Cancel" }));
    expect(activityPanel().getByText("Mine by now")).toBeTruthy();
    expect(
      activityPanel().queryByRole("button", { name: /^Undo.*Mine by now/ }),
    ).toBeNull();

    await user.click(
      activityPanel().getByRole("button", { name: /^Drafts.*Created it/ }),
    );
    expect(
      await screen.findByRole("heading", { level: 1, name: "Checkout speed" }),
    ).toBeTruthy();
    await user.click(
      activityPanel().getByRole("button", { name: /^Personal.*Sorted/ }),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("heading", { level: 1, name: "Checkout speed" }),
      ).toBeNull(),
    );
  });

  it("should be told what the person has open, and only while apps can connect", async () => {
    state = { ...state, isOn: false };
    await openPlan();
    expect(askedFor("note_open")).toEqual([]);

    await become({ isOn: true });

    await waitFor(() =>
      expect(askedFor("note_open").at(-1)).toEqual({
        ...{ workspaceId: workspace.id, projectId: project.id },
        ...{ recordId: place.id, codebaseId: null, file: null },
        pullRequest: null,
      }),
    );
    cleanup();
  });
});
