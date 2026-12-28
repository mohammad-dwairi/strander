import { mockIPC } from "@tauri-apps/api/mocks";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Announcement } from "../../ipc/types/announcement";
import type { AnnouncementChange } from "../../ipc/types/announcement-change";
import type { AnnouncementDeletion } from "../../ipc/types/announcement-deletion";
import type { ItemKind } from "../../ipc/types/item-kind";
import type { ItemSummary } from "../../ipc/types/item-summary";
import type { NewAnnouncement } from "../../ipc/types/new-announcement";
import type { NewItem } from "../../ipc/types/new-item";
import type { NewReminder } from "../../ipc/types/new-reminder";
import type { NewsSince } from "../../ipc/types/news-since";
import type { NoticeChoices } from "../../ipc/types/notice-choices";
import type { NotificationsState } from "../../ipc/types/notifications-state";
import type { Pin } from "../../ipc/types/pin";
import type { PinChoice } from "../../ipc/types/pin-choice";
import type { Project } from "../../ipc/types/project";
import type { RecentItem } from "../../ipc/types/recent-item";
import type { Reminder } from "../../ipc/types/reminder";
import type { ReminderChange } from "../../ipc/types/reminder-change";
import type { ReminderDeletion } from "../../ipc/types/reminder-deletion";
import type { WindowNews } from "../../ipc/types/window-news";
import type { Workspace } from "../../ipc/types/workspace";
import { App } from "../start/app";

/** A Wednesday. */
const NOW = new Date(2027, 0, 13, 9, 30);

const TODAY = "2027-01-13";

const TOMORROW = "2027-01-14";

const id = (last: string) => `0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8${last}`;

const dates = {
  createdAt: "2026-12-01T08:00:00Z",
  updatedAt: "2026-12-01T08:00:00Z",
};

const workspace: Workspace = {
  id: id("ea1"),
  revision: 1,
  name: "Personal",
  isPersonal: true,
  ...dates,
};

/** One that is not the person's alone. */
const acme: Workspace = {
  ...workspace,
  id: id("ea9"),
  name: "Acme",
  isPersonal: false,
};

const checkout: Project = {
  id: id("e01"),
  workspaceId: workspace.id,
  revision: 1,
  colour: "teal",
  details: { name: "Checkout speed", description: "" },
  ...dates,
};

const recent = (
  last: string,
  kind: ItemKind,
  title: string,
  projectId: string | null,
  at: Date,
): RecentItem => ({
  projectId,
  item: {
    id: id(last),
    folderId: null,
    place: 1,
    kind,
    title,
    revision: 1,
    linked: [],
    updatedAt: at.toISOString(),
  },
});

const reminder = (
  last: string,
  text: string,
  day: string,
  doneAt: Date | null = null,
  time: string | null = null,
): Reminder => ({
  id: id(last),
  revision: 1,
  details: { text, day, time },
  doneAt: doneAt && doneAt.toISOString(),
  ...dates,
});

const announcement = (
  last: string,
  title: string,
  authorApp: string | null = null,
): Announcement => ({
  id: id(last),
  revision: 1,
  details: { title, text: "Only fixes." },
  authorId: id("aa1"),
  authorApp,
  createdAt: "2027-01-12T08:00:00Z",
  updatedAt: "2027-01-12T08:00:00Z",
});

/** What the core holds, what it was asked to keep, and the failure that each command meets. */
let projects: Project[];

let recents: RecentItem[];

let reminders: Reminder[];

/** Those of each home page, by its project, or "" for Home. */
let announcements: Record<string, Announcement[]>;

/** Those of each home page, in the same way. */
let pins: Record<string, Pin[]>;

let scratches: NewItem[];

let failures: Record<string, string>;

let asked: string[];

let notifications: NotificationsState;

let news: WindowNews;

const summaryOf = ({ id, details }: NewItem): ItemSummary => ({
  ...recent("eb9", details.content.kind, details.title, null, NOW).item,
  id,
});

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  vi.stubGlobal("innerWidth", 1440);
  localStorage.clear();
  projects = [checkout];
  recents = [];
  reminders = [];
  announcements = {};
  pins = {};
  scratches = [];
  failures = {};
  asked = [];
  notifications = {
    choices: { reminders: true, agents: true },
    standing: "allowed",
  };
  news = {
    ...{ version: 1, changes: 0, closings: 0 },
    ...{ isAlone: true, shows: null },
  };
  mockIPC((command, payload) => {
    const { args } = payload as { args: unknown };
    const refuse = (code: string) => {
      throw { kind: "user", code, message: code };
    };
    if (command.includes("reminder") || command === "create_item")
      asked.push((args as { id: string }).id);
    if (failures[command]) refuse(failures[command]);
    const at = ({ id, revision }: { id: string; revision: number }) => {
      const found = reminders.find((reminder) => reminder.id === id);
      if (!found) return refuse("reminder.not-found");
      if (found.revision !== revision) return refuse("reminder.changed");
      return found;
    };
    switch (command) {
      case "list_workspaces":
        return [workspace, acme];
      case "list_projects":
        return projects.map((one) => ({
          ...one,
          workspaceId: (args as { workspaceId: string }).workspaceId,
        }));
      case "read_last_saved":
        return { at: null };
      case "list_folders":
        return [];
      case "list_items": {
        const { projectId } = args as { projectId: string | null };
        return [
          ...recents.filter((one) => one.projectId === projectId),
          ...(projectId ? [] : scratches.map((item) => ({ item }))),
        ].map(({ item }) =>
          "details" in item ? summaryOf(item as NewItem) : item,
        );
      }
      case "list_recent_items":
        return recents;
      case "list_activity":
        return recents.map(({ projectId, item }, at) => ({
          ...{
            id: 100 - at,
            app: null,
            projectId,
            undoneBy: null,
            isKept: false,
          },
          place: {
            in: "item",
            id: item.id,
            kind: item.kind,
            title: item.title,
          },
          ...{ did: { do: "create" }, at: item.updatedAt },
        }));
      case "list_pins": {
        const { projectId } = args as { projectId: string | null };
        return pins[projectId ?? ""] ?? [];
      }
      case "set_pin": {
        const { id, projectId, page, isPinned } = args as PinChoice;
        const key = page === "home" ? "" : projectId!;
        const others = (pins[key] ?? []).filter((pin) => pin.id !== id);
        const { kind, title } = recents.find(
          ({ item }) => item.id === id,
        )!.item;
        const pin: Pin = { id, projectId, kind, title };
        pins[key] = isPinned ? [...others, pin] : others;
        return null;
      }
      case "list_announcements": {
        const { projectId } = args as { projectId: string | null };
        return announcements[projectId ?? ""] ?? [];
      }
      case "create_announcement": {
        const { id, projectId, details } = args as NewAnnouncement;
        const created = { ...announcement("ed9", ""), id, details };
        const key = projectId ?? "";
        announcements[key] = [created, ...(announcements[key] ?? [])];
        return created;
      }
      case "change_announcement": {
        const { id, projectId, revision, details } = args as AnnouncementChange;
        const key = projectId ?? "";
        const before = announcements[key].find((one) => one.id === id)!;
        if (before.revision !== revision) refuse("announcement.changed");
        const changed = {
          ...before,
          revision: revision + 1,
          details,
          updatedAt: NOW.toISOString(),
        };
        announcements[key] = announcements[key].map((one) =>
          one === before ? changed : one,
        );
        return changed;
      }
      case "delete_announcement": {
        const { id, projectId } = args as AnnouncementDeletion;
        const key = projectId ?? "";
        announcements[key] = announcements[key].filter((one) => one.id !== id);
        return null;
      }
      case "list_reminders":
        return reminders;
      case "create_item": {
        scratches.push(args as NewItem);
        const { id, details } = args as NewItem;
        return {
          ...{ id, details, projectId: null, folderId: null, place: 9 },
          ...{ revision: 1, format: [], ...dates },
        };
      }
      case "read_item": {
        const found = recents.find(
          ({ item }) => item.id === (args as { id: string }).id,
        )!;
        const { id, title } = found.item;
        return {
          ...{ id, projectId: found.projectId, folderId: null, place: 1 },
          details: {
            title,
            content: { kind: "document", text: "One.", screens: "headings" },
          },
          ...{ revision: 1, format: [], ...dates },
        };
      }
      case "read_notifications":
        return notifications;
      case "choose_notifications":
        notifications = {
          ...notifications,
          choices: args as NoticeChoices,
        };
        return notifications;
      case "watch_window":
        return (args as NewsSince).version === news.version
          ? new Promise(() => {})
          : news;
      case "create_reminder": {
        const { id, details } = args as NewReminder;
        const created = { ...reminder("ed9", "", ""), id, details };
        reminders = [...reminders, created];
        return created;
      }
      case "change_reminder": {
        const change = args as ReminderChange;
        const before = at(change)!;
        const changed = {
          ...before,
          revision: before.revision + 1,
          details: change.details,
          doneAt: change.isDone ? new Date().toISOString() : null,
        };
        reminders = reminders.map((one) => (one === before ? changed : one));
        return changed;
      }
      case "delete_reminder": {
        const gone = at(args as ReminderDeletion);
        reminders = reminders.filter((one) => one !== gone);
        return null;
      }
    }
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const user = userEvent.setup();

const main = () => within(screen.getByRole("main"));

const line = () =>
  main().getByRole<HTMLInputElement>("textbox", {
    name: "Write something down",
  });

const button = (name: string | RegExp) => main().getByRole("button", { name });

const choose = (name: string | RegExp) =>
  user.click(screen.getByRole("menuitem", { name }));

/** The words of each row of a list, in order. */
const inList = async (name: string) =>
  within(await main().findByRole("list", { name }))
    .getAllByRole("listitem")
    .map(({ textContent }) => textContent);

const check = (text: string) =>
  main().getByRole<HTMLInputElement>("checkbox", { name: text });

async function show() {
  render(<App />);
  await (projects.length
    ? screen.findByRole("listbox", { name: "Projects" })
    : screen.findByRole("button", { name: "Create your first project" }));
}

/** The panel at the right, when it is open. */
const activity = () => screen.queryByRole("region", { name: "Activity" });

async function expectAccessible() {
  // jsdom lays nothing out, so contrast is checked on the tokens instead.
  const rules = { "color-contrast": { enabled: false } };
  const { violations } = await axe.run(document.body, { rules });
  expect(violations.map(({ id, nodes }) => [id, nodes[0].html])).toEqual([]);
}

describe("Home", () => {
  it("should be titled with the day, and say on the first one what it is for", async () => {
    projects = [];
    await show();

    expect(main().getByRole("heading").textContent).toBe(
      "Wednesday, 13 January",
    );
    expect(main().getByText(/What you need to do today/)).toBeTruthy();
    expect(screen.queryByRole("navigation", { name: "Tabs" })).toBeNull();
    expect(
      within(activity()!).getByText("What you change will be listed here."),
    ).toBeTruthy();
    await expectAccessible();
    await user.click(button("Create your first project"));

    expect(screen.getByRole("dialog", { name: "New project" })).toBeTruthy();
  });

  it("should have the person's own things beside it, and offer what can be created there", async () => {
    recents = [recent("eb1", "plan", "My year", null, NOW)];
    await show();
    const tree = within(screen.getByRole("treegrid", { name: "Personal" }));
    await tree.findByRole("row", { name: "My year" });

    await user.keyboard("{Meta>}n{/Meta}");

    expect(
      screen.getAllByRole("menuitem").map(({ textContent }) => textContent),
    ).toEqual([
      "New plan",
      "New document",
      "New canvas",
      "New page from HTML file…",
      "New folder",
      "New scratch",
      "New reminder",
    ]);
  });

  it("should show the contents for what ⌘N offers, when they are hidden", async () => {
    await show();
    await user.click(screen.getByRole("button", { name: "Hide contents" }));

    await user.keyboard("{Meta>}n{/Meta}");
    await choose("New plan");

    expect(screen.getByRole("dialog", { name: "New plan" })).toBeTruthy();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("treegrid", { name: "Personal" })).toBeTruthy();
  });

  it("should list every project in a list of its own, the one opened last first", async () => {
    projects = Array.from({ length: 300 }, (_, at) => ({
      ...checkout,
      id: `0193b5e2-7c4a-7d3e-9f21-${String(at).padStart(12, "0")}`,
      details: { name: `Project ${at}`, description: "" },
    }));
    localStorage.setItem(
      `recent-projects-${workspace.id}`,
      JSON.stringify([projects[7].id]),
    );
    await show();
    const list = within(main().getByRole("listbox", { name: "Projects" }));
    expect(list.getAllByRole("option")).toHaveLength(300);
    expect(list.getAllByRole("option")[0].textContent).toBe("P7Project 7");
    await expectAccessible();

    await user.click(list.getByRole("option", { name: "Project 200" }));

    await main().findByRole("heading", { level: 1, name: "Project 200" });
  });
});

describe("what comes to mind", () => {
  it("should be kept as a scratch with Return, on one line, and make room for the next", async () => {
    await show();
    expect(main().queryByRole("button", { name: "Remind me" })).toBeNull();
    await user.click(line());
    await user.paste("  Ask Lena\tabout the retries ");
    await expectAccessible();
    await user.keyboard("{Enter}");

    await main().findByText("Kept in Scratches");
    expect(line().value).toBe("");
    expect(document.activeElement).toBe(line());
    expect(scratches).toMatchObject([
      {
        projectId: null,
        folderId: null,
        details: {
          title: "Ask Lena about the retries",
          content: { kind: "scratch", text: "" },
        },
      },
    ]);
    expect(
      await screen.findByRole("row", { name: "Ask Lena about the retries" }),
    ).toBeTruthy();
  });

  it("should be the text of a scratch when it is too long for a name", async () => {
    await show();
    await user.click(line());
    await user.paste("Long ".repeat(40));
    await user.keyboard("{Enter}");

    await main().findByText("Kept in Scratches");
    expect(scratches[0].details).toEqual({
      title: "scratch1",
      content: { kind: "scratch", text: "Long ".repeat(40).trim() },
    });
  });

  it("should be a reminder once it has a day", async () => {
    await show();
    await user.type(line(), "Send the numbers");
    await user.click(button("Remind me"));
    expect(
      screen.getAllByRole("menuitem").map(({ textContent }) => textContent),
    ).toEqual([
      "Today13 January",
      "Tomorrow14 January",
      "Monday18 January",
      "Another day…",
      "Set a time…",
    ]);
    await expectAccessible();
    await choose(/Today/);
    await waitFor(() => expect(document.activeElement).toBe(line()));
    expect(button(/^Reminder/)).toBeTruthy();
    await user.keyboard("{Enter}");

    await main().findByText("Reminder set for today");
    expect(await inList("Today")).toEqual(["Send the numbersToday"]);
    expect(reminders[0].details).toEqual({
      ...{ text: "Send the numbers", day: TODAY, time: null },
    });
    expect(scratches).toEqual([]);
    // The next one has no day until it is given one.
    await user.type(line(), "More");
    expect(button("Remind me")).toBeTruthy();
  });

  it("should be a reminder at a time, which is for today unless another day was chosen", async () => {
    await show();
    await user.type(line(), "Call the bank");
    await user.click(button("Remind me"));
    await choose("Set a time…");
    const time = await screen.findByRole("textbox", { name: "Time" });
    expect(document.activeElement).toBe(time);
    await expectAccessible();
    await user.type(time, "soon{Enter}");
    expect(
      await screen.findByText("Write a time, such as 14:30."),
    ).toBeTruthy();
    await user.clear(time);
    await user.type(time, "2 pm{Enter}");

    await main().findByRole("button", { name: /^Remind me: Today, 14:00/ });
    await waitFor(() => expect(document.activeElement).toBe(line()));
    await user.keyboard("{Enter}");

    await main().findByText("Reminder set for today, 14:00");
    expect(reminders[0].details).toEqual({
      ...{ text: "Call the bank", day: TODAY, time: "14:00" },
    });
    expect(await inList("Today")).toEqual(["Call the bank14:00"]);
  });

  it("should be for any other day of a calendar, but none that is over, and for none again", async () => {
    await show();
    await user.type(line(), "Renew the passport");
    await user.click(button("Remind me"));
    await choose("Another day…");
    const calendar = within(await screen.findByRole("dialog"));
    expect(
      calendar
        .getByRole("button", { name: /12 January/ })
        .getAttribute("aria-disabled"),
    ).toBe("true");
    await expectAccessible();
    await user.click(calendar.getByRole("button", { name: /28 January/ }));

    await user.click(button(/^Remind me: 28 January/));
    await choose("No reminder");

    expect(button("Remind me")).toBeTruthy();
    expect(button(/^Scratch/)).toBeTruthy();
  });

  it("should stay while the person is elsewhere, and after a failure, which makes one scratch in the end", async () => {
    await show();
    failures.create_item = "app.internal";
    await user.type(line(), "Ask Lena{Enter}");
    await main().findByRole("alert");
    expect(line().value).toBe("Ask Lena");
    const [first] = asked.filter(Boolean);
    failures = {};
    await user.click(button("Try again"));
    await main().findByText("Kept in Scratches");
    expect(scratches.map(({ id }) => id)).toEqual([first]);
    expect(main().queryByRole("alert")).toBeNull();

    await user.type(line(), "Half a tho");
    await user.click(main().getByRole("option", { name: "Checkout speed" }));
    await main().findByRole("heading", { name: "Checkout speed" });
    await user.click(screen.getAllByRole("button", { name: "Home" })[0]);

    expect(line().value).toBe("Half a tho");
  });

  it("should not be kept when there is nothing of it", async () => {
    await show();
    await user.type(line(), "   {Enter}");

    expect(scratches).toEqual([]);
  });
});

describe("the announcements", () => {
  beforeEach(() => localStorage.setItem("last-workspace", acme.id));

  const all = async () =>
    within(await main().findByRole("region", { name: "Announcements" }));
  const post = async (title: string) => {
    await user.keyboard("{Meta>}n{/Meta}");
    await choose("New announcement");
    const dialog = within(
      screen.getByRole("dialog", { name: "New announcement" }),
    );
    if (title) await user.type(dialog.getByLabelText("Title"), title);
    await user.click(dialog.getByRole("button", { name: "Post" }));
    return dialog;
  };

  it("should be at the top of the home page of a workspace, with who wrote each and when", async () => {
    announcements[""] = [
      announcement("ea2", "Office closed", "Claude Code"),
      announcement("ea3", "Code freeze"),
    ];
    announcements[checkout.id] = [announcement("ea4", "Only there")];
    await show();

    const list = await all();
    expect(
      list.getAllByRole("listitem").map(({ textContent }) => textContent),
    ).toEqual([
      "Office closedOnly fixes.Claude Code · 12 January",
      "Code freezeOnly fixes.You · 12 January",
    ]);
    const region = main().getByRole("region", { name: "Announcements" });
    const projects = main().getByRole("listbox", { name: "Projects" });
    expect(
      region.compareDocumentPosition(projects) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await expectAccessible();
  });

  it("should take no room when there is none", async () => {
    await show();

    expect(main().queryByRole("region", { name: "Announcements" })).toBeNull();
  });

  it("should be posted to the project that is open, and lead to its home page", async () => {
    await show();
    await user.click(main().getByRole("option", { name: "Checkout speed" }));
    await main().findByRole("heading", { level: 1, name: "Checkout speed" });
    const dialog = await post("");
    expect(dialog.getByText("Give the announcement a title.")).toBeTruthy();
    expect(dialog.getByText(/the home page of Checkout speed/)).toBeTruthy();
    await user.type(dialog.getByLabelText("Title"), " Code freeze ");
    await user.click(dialog.getByRole("button", { name: "Post" }));

    await (await all()).findByRole("heading", { name: "Code freeze" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(announcements).toMatchObject({
      [checkout.id]: [{ details: { title: "Code freeze", text: "" } }],
    });
  });

  it("should be edited, and say so", async () => {
    announcements[""] = [announcement("ea3", "Code freeze")];
    await show();
    await user.click((await all()).getByRole("button", { name: "More" }));
    await choose("Edit…");
    const title = screen.getByLabelText<HTMLInputElement>("Title");
    expect(title.value).toBe("Code freeze");
    await user.type(title, " until Monday");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await main().findByRole("heading", { name: "Code freeze until Monday" });
    expect(main().getByText(/· edited$/)).toBeTruthy();
  });

  it("should be deleted once the person says so", async () => {
    announcements[""] = [announcement("ea3", "Code freeze")];
    await show();
    await user.click((await all()).getByRole("button", { name: "More" }));
    await choose("Delete…");
    expect(screen.getByText(/This can’t be undone\.$/)).toBeTruthy();
    expect(announcements[""]).toHaveLength(1);
    await user.click(
      screen.getByRole("button", { name: "Delete announcement" }),
    );

    await waitFor(() =>
      expect(
        main().queryByRole("region", { name: "Announcements" }),
      ).toBeNull(),
    );
    expect(announcements[""]).toEqual([]);
  });

  it("should say why one cannot be posted, and keep what was typed", async () => {
    failures.create_announcement = "announcement.too-many";
    await show();
    const dialog = await post("One more");

    expect((await dialog.findByRole("alert")).textContent).toContain(
      "6 announcements at most",
    );
    expect(dialog.getByLabelText<HTMLInputElement>("Title").value).toBe(
      "One more",
    );
  });
});

describe("what is pinned", () => {
  beforeEach(() => {
    recents = [recent("eb2", "document", "Raft in one page", checkout.id, NOW)];
  });

  it("should be pinned to either home page from the menu of a row, and open from there", async () => {
    await show();
    await user.click(main().getByRole("option", { name: "Checkout speed" }));
    const pin = async (words: string) => {
      const row = await screen.findByRole("row", { name: "Raft in one page" });
      await user.pointer({ keys: "[MouseRight]", target: row });
      await choose(words);
    };
    await pin("Pin to the project’s home");
    expect(await inList("Pinned")).toEqual(["Raft in one page"]);
    await pin("Pin to Home");
    await waitFor(() => expect(pins[""]).toHaveLength(1));
    await expectAccessible();

    await user.click(
      within(screen.getAllByRole("banner")[0]).getByRole("button", {
        name: "Home",
      }),
    );

    expect(await inList("Pinned")).toEqual(["Raft in one pageCheckout speed"]);
    await user.click(
      within(main().getByRole("list", { name: "Pinned" })).getByRole("button"),
    );
    await main().findByText("One.");
  });

  it("should be unpinned where it is", async () => {
    const [{ item }] = recents;
    pins[""] = [
      {
        ...{ id: item.id, kind: "document", title: item.title },
        projectId: checkout.id,
      },
    ];
    await show();
    const list = await main().findByRole("list", { name: "Pinned" });
    await user.pointer({
      keys: "[MouseRight]",
      target: within(list).getByRole("button"),
    });
    await choose("Unpin from Home");

    await waitFor(() =>
      expect(main().queryByRole("region", { name: "Pinned" })).toBeNull(),
    );
    expect(pins[""]).toEqual([]);
  });

  it("should say why something cannot be pinned", async () => {
    failures.set_pin = "pin.too-many";
    await show();
    await user.click(main().getByRole("option", { name: "Checkout speed" }));
    const row = await screen.findByRole("row", { name: "Raft in one page" });
    await user.pointer({ keys: "[MouseRight]", target: row });
    await choose("Pin to Home");

    expect((await main().findByRole("alert")).textContent).toContain(
      "12 pinned things at most",
    );
  });
});

describe("the reminders", () => {
  beforeEach(() => {
    reminders = [
      reminder("ed1", "Review the budget", "2027-01-28"),
      reminder("ed2", "Answer Omar", TODAY),
      reminder("ed3", "Book the room", "2027-01-11"),
      reminder("ed4", "Call the bank", TODAY, new Date(2027, 0, 13, 8)),
      reminder("ed5", "Buy a cake", "2027-01-12", new Date(2027, 0, 12, 8)),
    ];
  });

  it("should be those of today, with what is late and what was done, and the later ones behind a line", async () => {
    await show();

    expect(await inList("Today")).toEqual([
      "Book the roomMonday",
      "Answer OmarToday",
      "Call the bankToday",
    ]);
    expect(check("Call the bank").checked).toBe(true);
    expect(main().queryByText("Buy a cake")).toBeNull();
    expect(main().queryByText("Review the budget")).toBeNull();
    await user.click(button("1 later"));
    expect(await inList("Later")).toEqual(["Review the budget28 January"]);
    await expectAccessible();
  });

  it("should be done and not done with one press", async () => {
    await show();
    await user.click(
      await main().findByRole("checkbox", { name: "Answer Omar" }),
    );
    await waitFor(() => expect(check("Answer Omar").checked).toBe(true));
    expect(reminders[1].doneAt).toBeTruthy();

    await user.click(check("Answer Omar"));

    await waitFor(() => expect(check("Answer Omar").checked).toBe(false));
    expect(reminders[1]).toMatchObject({ doneAt: null, revision: 3 });
  });

  it("should be put off, and deleted", async () => {
    await show();
    await main().findByRole("checkbox", { name: "Book the room" });
    await user.click(button(/change the day of “Book the room”/));
    await choose(/Tomorrow/);
    await main().findByRole("button", { name: "2 later" });
    expect(reminders[2].details.day).toBe(TOMORROW);
    expect(await inList("Today")).toHaveLength(2);

    await user.click(button(/change the day of “Answer Omar”/));
    await choose("Delete reminder");

    await waitFor(() => expect(main().queryByText("Answer Omar")).toBeNull());
    expect(reminders).toHaveLength(4);
  });

  it("should stand in the order of their times, which can be changed and taken away", async () => {
    reminders = [
      reminder("ed1", "Join the call", TODAY, null, "15:30"),
      reminder("ed2", "Water the plants", TODAY),
      reminder("ed3", "Eat", TODAY, null, "12:00"),
    ];
    await show();
    expect(await inList("Today")).toEqual([
      "Water the plantsToday",
      "Eat12:00",
      "Join the call15:30",
    ]);

    await user.click(button(/^Today, 15:30, change the day of/));
    await choose(/Change time…/);
    const time = await screen.findByRole("textbox", { name: "Time" });
    await user.clear(time);
    await user.type(time, "11{Enter}");
    await waitFor(() =>
      expect(reminders[0].details).toEqual({
        ...{ text: "Join the call", day: TODAY, time: "11:00" },
      }),
    );
    await user.click(await main().findByRole("button", { name: /11:00/ }));
    await choose(/Tomorrow/);
    await waitFor(() =>
      expect(reminders[0].details).toMatchObject({
        ...{ day: TOMORROW, time: "11:00" },
      }),
    );
    await user.click(button(/12:00/));
    await choose("Remove time");
    await waitFor(() => expect(reminders[2].details.time).toBeNull());
  });

  it("should say so when macOS lets nothing notify, or the person turned it off", async () => {
    notifications.standing = "refused";
    await show();
    await main().findByText(/allow it in System Settings/);
    await expectAccessible();
    cleanup();
    notifications.choices.reminders = false;
    await show();
    await main().findByText(/Notifications of reminders are off/);
  });

  it("should be in sight with the one that a notification led to, from another workspace too", async () => {
    localStorage.setItem("last-workspace", acme.id);
    news.shows = { is: "reminders", id: reminders[1].id };
    render(<App />);

    await waitFor(() =>
      expect(document.activeElement).toBe(check("Answer Omar")),
    );
    expect(localStorage.getItem("last-workspace")).toBe(workspace.id);
  });

  it("should come back into sight on Home of Personal only once for each notification", async () => {
    news.shows = { is: "reminders", id: null };
    await show();
    await main().findByRole("list", { name: "Today" });
    await user.click(main().getByRole("option", { name: /Checkout/ }));
    await screen.findByRole("heading", { name: "Checkout speed", level: 1 });
  });

  it("should say that one changed elsewhere, and show it as it is now", async () => {
    await show();
    await main().findByRole("checkbox", { name: "Answer Omar" });
    reminders = reminders.map((one) => ({ ...one, revision: 7 }));
    await user.click(check("Answer Omar"));
    expect((await main().findByRole("alert")).textContent).toContain(
      "changed after you opened Home",
    );
    expect(check("Answer Omar").checked).toBe(false);

    await user.click(check("Answer Omar"));

    await waitFor(() => expect(check("Answer Omar").checked).toBe(true));
    expect(main().queryByRole("alert")).toBeNull();
  });

  it("should say why they cannot be read, and try again", async () => {
    failures.list_reminders = "reminder.damaged";
    await show();
    expect((await main().findByRole("alert")).textContent).toContain(
      "Strander left it untouched",
    );
    failures = {};

    await user.click(button("Try again"));

    expect(await inList("Today")).toHaveLength(3);
  });
});

describe("what was worked on last", () => {
  beforeEach(() => {
    recents = [
      recent("eb1", "scratch", "scratch1", null, NOW),
      recent("eb2", "document", "Raft in one page", checkout.id, NOW),
      recent("eb3", "plan", "My year", null, new Date(2027, 0, 12, 18, 5)),
      recent(
        "eb4",
        "plan",
        "Under 400 ms",
        checkout.id,
        new Date(2027, 0, 11, 9),
      ),
      recent("eb5", "document", "Old", checkout.id, new Date(2026, 10, 2, 9)),
    ];
  });

  it("should have three to go on with, which open in their project", async () => {
    await show();
    expect(await inList("Continue")).toEqual([
      "Raft in one pageCheckout speed",
      "My yearPersonal",
      "Under 400 msCheckout speed",
    ]);
    await expectAccessible();

    await user.click(button(/Raft in one page/));

    await main().findByRole("heading", { level: 1, name: "Raft in one page" });
    expect(screen.getByRole("treegrid", { name: "Contents" })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: /^Checkout speed, go to/ }),
    ).toBeTruthy();
  });

  it("should be beside Home by day, all of it, and open from there", async () => {
    await show();
    const panel = within(activity()!);
    await panel.findByRole("heading", { name: "Yesterday" });
    expect(
      panel.getAllByRole("heading").map(({ textContent }) => textContent),
    ).toEqual(["Activity", "Today", "Yesterday", "Monday", "2 November 2026"]);
    expect(
      within(panel.getByRole("list", { name: "Yesterday" })).getByRole("button")
        .textContent,
    ).toBe("My yearCreated it · Personal · 18:05");
    await expectAccessible();

    await user.click(panel.getByRole("button", { name: /Under 400 ms/ }));

    await main().findByRole("heading", { level: 1, name: "Under 400 ms" });
    // In a project it takes turns with the details, which are there until the person asks for it.
    expect(activity()).toBeNull();
    expect(screen.getByRole("region", { name: "Details" })).toBeTruthy();
  });

  it("should be hidden there, also at the next launch, and brought back", async () => {
    await show();
    await user.click(screen.getByRole("button", { name: "Hide activity" }));
    expect(activity()).toBeNull();
    cleanup();
    await show();
    expect(activity()).toBeNull();

    await user.click(screen.getByRole("button", { name: "Activity" }));

    expect(activity()).toBeTruthy();
  });

  it("should start hidden in a window without room for it", async () => {
    vi.stubGlobal("innerWidth", 1000);
    await show();

    expect(activity()).toBeNull();
  });

  it("should say why it cannot be read, and try again", async () => {
    failures.list_recent_items = "item.damaged";
    await show();
    await user.click(screen.getByRole("button", { name: "Hide activity" }));
    await main().findByRole("alert");
    failures = {};

    await user.click(button("Try again"));

    expect(await inList("Continue")).toHaveLength(3);
    cleanup();
  });
});

describe("the notifications", () => {
  const open = async () => {
    await user.click(screen.getByRole("button", { name: "Settings" }));
    await user.click(
      await screen.findByRole("menuitem", { name: "Notifications" }),
    );
    return screen.findByRole("menuitem", { name: "Reminders" });
  };

  it("should be turned on and off, each kind by itself", async () => {
    await show();
    await open();
    await expectAccessible();
    await choose("AI apps that wait for me");
    await waitFor(() =>
      expect(notifications.choices).toEqual({ reminders: true, agents: false }),
    );
    await user.keyboard("{Escape}{Escape}");
    await user.click(await open());
    await waitFor(() =>
      expect(notifications.choices).toEqual({
        reminders: false,
        agents: false,
      }),
    );
  });

  it("should say that macOS refuses them, and not be there where there are none", async () => {
    notifications.standing = "refused";
    await show();
    await open();
    expect(
      screen.getByRole("group", { name: "Not allowed in System Settings" }),
    ).toBeTruthy();
    cleanup();
    notifications.standing = "unavailable";
    await show();
    await user.click(screen.getByRole("button", { name: "Settings" }));
    expect(
      screen.queryByRole("menuitem", { name: "Notifications" }),
    ).toBeNull();
  });

  it("should lead to Activity for an AI app that waits", async () => {
    await show();
    await user.click(screen.getByRole("button", { name: "Activity" }));
    expect(activity()).toBeNull();
    cleanup();
    news.shows = { is: "agents" };

    await show();

    await waitFor(() => expect(activity()).toBeTruthy());
  });
});
