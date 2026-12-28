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
import { readKeymap, resetAll } from "../components/keymap/keymap";
import type { NewProject } from "../ipc/types/NewProject";
import type { NewWorkspace } from "../ipc/types/NewWorkspace";
import type { Project } from "../ipc/types/Project";
import type { ProjectChange } from "../ipc/types/ProjectChange";
import type { ProjectDeletion } from "../ipc/types/ProjectDeletion";
import type { ProjectsOfWorkspace } from "../ipc/types/ProjectsOfWorkspace";
import type { Workspace } from "../ipc/types/Workspace";
import type { WorkspaceChange } from "../ipc/types/WorkspaceChange";
import { App } from "./App";

const acme: Workspace = {
  id: "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ea1",
  revision: 1,
  name: "Acme",
  createdAt: "2026-12-01T08:00:00Z",
  updatedAt: "2026-12-01T08:00:00Z",
};
const personal: Workspace = {
  ...acme,
  id: "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ea2",
  name: "Personal",
};
const checkout: Project = {
  id: "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e01",
  workspaceId: acme.id,
  revision: 1,
  colour: "teal",
  details: {
    name: "Checkout speed",
    description: "Checkout answers in under 400 ms",
  },
  createdAt: "2026-12-01T08:00:00Z",
  updatedAt: "2026-12-20T08:00:00Z",
};
const teach: Project = {
  ...checkout,
  id: "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e02",
  colour: "red",
  details: {
    name: "Teach consensus",
    description: "I can teach Raft without slides",
  },
};

const garden: Project = {
  ...checkout,
  id: "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e03",
  workspaceId: personal.id,
  details: { name: "Garden", description: "Eat our own tomatoes in July" },
};

/** What the core holds, and the failure that the next call of a command meets. */
let workspaces: Workspace[];
let kept: Project[];
let failures: Record<string, string>;
let created: NewProject[];
let isFull: boolean;

beforeEach(() => {
  localStorage.clear();
  workspaces = [acme, personal];
  kept = [checkout, teach, garden];
  failures = {};
  created = [];
  isFull = false;
  const at = <Kept extends { id: string; revision: number }>(
    list: Kept[],
    kind: string,
    { id, revision }: { id: string; revision: number },
  ) => {
    const found = list.find((record) => record.id === id);
    const code = !found
      ? `${kind}.not-found`
      : found.revision !== revision && `${kind}.changed`;
    if (code) throw { kind: "user", code, message: code };
    return found!;
  };
  mockIPC((command, payload) => {
    if (command === "plugin:window|is_fullscreen") return isFull;
    if (command === "plugin:window|set_fullscreen") {
      isFull = (payload as { value: boolean }).value;
      return null;
    }
    const { args } = payload as { args: unknown };
    const code = failures[command];
    delete failures[command];
    if (code) throw { kind: "user", code, message: code };
    switch (command) {
      case "list_projects":
        return kept.filter(
          ({ workspaceId }) =>
            workspaceId === (args as ProjectsOfWorkspace).workspaceId,
        );
      case "list_workspaces":
        return workspaces;
      case "read_last_saved":
        return { at: null };
      case "list_folders":
      case "list_items":
      case "list_recent_items":
      case "list_announcements":
      case "list_pins":
      case "list_reminders":
        return [];
      case "create_workspace": {
        const workspace = { ...acme, ...(args as NewWorkspace) };
        workspaces = [...workspaces, workspace];
        return workspace;
      }
      case "change_workspace": {
        const { name, ...change } = args as WorkspaceChange;
        const workspace = at(workspaces, "workspace", change);
        const changed = {
          ...workspace,
          name,
          revision: workspace.revision + 1,
        };
        workspaces = workspaces.map((other) =>
          other === workspace ? changed : other,
        );
        return changed;
      }
      case "create_project": {
        const project: Project = {
          ...checkout,
          ...(args as NewProject),
          colour: "blue",
        };
        created.push(args as NewProject);
        kept = [...kept, project];
        return project;
      }
      case "change_project": {
        const change = args as ProjectChange;
        const project = at(kept, "project", change);
        const changed = {
          ...project,
          revision: project.revision + 1,
          details: change.details,
          colour: change.colour,
        };
        kept = kept.map((other) => (other === project ? changed : other));
        return changed;
      }
      case "delete_project": {
        const project = at(kept, "project", args as ProjectDeletion);
        kept = kept.filter((other) => other !== project);
        return null;
      }
    }
  });
});

const user = userEvent.setup();
const main = () => within(screen.getByRole("main"));
/** What is under a dialog cannot be reached until it closes. */
const mainAgain = async () => within(await screen.findByRole("main"));
const button = (name: string | RegExp) => main().getByRole("button", { name });
const description = () => field("Description (optional)");
const field = (name: string) => screen.getByRole("textbox", { name });

/** Starts Strander and enters the workspace that has the focus, then goes to a project of it. */
async function show(row?: string) {
  render(<App />);
  await main().findByRole("heading", { name: "Choose a workspace" });
  await user.keyboard("{Enter}");
  await atHome();
  // The page lists them once they are read.
  if (row) {
    await main().findByRole("listbox", { name: "Projects" });
    await goTo(row);
  }
}
/** Goes to the page with all projects. */
async function showAllProjects() {
  await main().findByRole("listbox", { name: "Projects" });
  await openProjects();
  await user.click(screen.getByRole("menuitem", { name: "All projects" }));
}
const atHome = () =>
  main().findByRole("textbox", { name: "Write something down" });
/** Goes to a project that was open last, by the title bar's menu. */
async function goTo(name: string) {
  await openProjects();
  await user.click(screen.getByRole("menuitem", { name }));
}

async function expectAccessible() {
  // jsdom lays nothing out, so contrast is checked on the tokens instead.
  const rules = { "color-contrast": { enabled: false } };
  const { violations } = await axe.run(document.body, { rules });
  expect(violations.map(({ id, nodes }) => [id, nodes[0].html])).toEqual([]);
}

const projectTab = (name: string) =>
  within(screen.getByRole("navigation", { name: "Open projects" })).queryByRole(
    "button",
    { name },
  );
/** The title bar's way to Home. */
const homeButton = () =>
  within(screen.getAllByRole("banner")[0]).getByRole("button", {
    name: "Home",
  });
/** Goes to the workspace's home from a project, which stays open. */
const goHome = async () => {
  await user.click(homeButton());
  await user.click(screen.getByRole("row", { name: "Home" }));
};
const openProjects = () =>
  user.click(
    screen.getByRole("button", {
      name: /^Choose a project$|go to another project$/,
    }),
  );
/** Picks what is done seldom, from the menu of the gear. */
async function pickSetting(name: string) {
  await user.click(screen.getByRole("button", { name: "Settings" }));
  await user.click(screen.getByRole("menuitem", { name }));
}
const title = () => main().getByRole("heading", { level: 1 }).textContent;

describe("the arrows in the title bar", () => {
  it("should be there until the person takes them out, also at the next launch", async () => {
    const arrows = () =>
      screen.queryAllByRole("button", { name: /^(Back|Forward)$/ });
    await show("Checkout speed");
    expect(arrows()).toHaveLength(2);

    await pickSetting("Back and forward arrows");
    expect(arrows()).toEqual([]);
    expect(localStorage.getItem("title-bar-arrows")).toBe("off");
    // The keys go on without them.
    await user.keyboard("{Meta>}[BracketLeft]{/Meta}");
    await atHome();

    await pickSetting("Back and forward arrows");
    expect(arrows()).toHaveLength(2);
  });
});

describe("the keyboard shortcuts", () => {
  const dialog = () =>
    within(screen.getByRole("dialog", { name: "Keyboard shortcuts" }));
  const add = (name: string) =>
    user.click(dialog().getByRole("button", { name: `Add keys for ${name}` }));
  const has = (keys: string, name: string) =>
    dialog().queryByRole("button", { name: `Remove ${keys} from ${name}` }) !==
    null;
  const recorded = () => dialog().queryAllByText("Press the keys…");

  beforeEach(resetAll);
  afterEach(resetAll);

  it("should list all, and be found by names and by keys", async () => {
    await show();
    await pickSetting("Keyboard shortcuts…");
    await expectAccessible();
    expect(dialog().getAllByRole("listitem").length).toBeGreaterThan(90);

    await user.keyboard("closing");
    expect(dialog().queryAllByRole("listitem")).toEqual([]);
    await user.clear(dialog().getByRole("searchbox"));
    await user.keyboard("terminal");
    expect(has("⌥F12", "Terminal")).toBe(true);
    expect(has("⌘[", "Back")).toBe(false);

    await user.click(
      dialog().getByRole("button", { name: "Find by pressing keys" }),
    );
    await user.keyboard("{Meta>}[BracketLeft]{/Meta}");
    expect(dialog().getAllByRole("listitem")).toHaveLength(1);
    expect(has("⌘[", "Back")).toBe(true);
  });

  it("should give an action other keys at once, also at the next launch", async () => {
    await show("Checkout speed");
    await pickSetting("Keyboard shortcuts…");
    await add("Home");
    expect(recorded()).toHaveLength(1);
    await user.keyboard("{Meta>}{Shift>}j{/Shift}{/Meta}");
    expect(has("⇧⌘J", "Home")).toBe(true);
    expect(recorded()).toEqual([]);
    expect(document.activeElement).toBe(
      dialog().getByRole("button", { name: "Add keys for Home" }),
    );
    await user.click(
      dialog().getByRole("button", { name: "Remove ⇧⌘H from Home" }),
    );
    await user.click(dialog().getByRole("button", { name: "Done" }));

    await user.keyboard("{Meta>}{Shift>}h{/Shift}{/Meta}");
    expect(title()).toBe("Checkout speed");
    await user.keyboard("{Meta>}{Shift>}j{/Shift}{/Meta}");
    await atHome();
    cleanup();
    readKeymap();

    await show("Checkout speed");
    await user.keyboard("{Meta>}{Shift>}j{/Shift}{/Meta}");
    await atHome();
  });

  it("should ask before keys are taken from something else, and give them back", async () => {
    await show();
    await pickSetting("Keyboard shortcuts…");
    await add("Home");
    await user.keyboard("{Meta>}n{/Meta}");
    expect(
      dialog().getByText("⌘N is used for “New” (Everywhere)."),
    ).toBeTruthy();
    expect(has("⌘N", "Home")).toBe(false);
    await user.click(
      dialog().getByRole("button", { name: "Use it here instead" }),
    );
    expect(has("⌘N", "Home")).toBe(true);
    expect(has("⌘N", "New")).toBe(false);

    await user.click(dialog().getByRole("button", { name: "Reset New" }));
    expect(has("⌘N", "Home")).toBe(false);
    expect(has("⌘N", "New")).toBe(true);
  });

  it("should refuse what macOS and writing need, and end with Escape alone", async () => {
    await show();
    await pickSetting("Keyboard shortcuts…");
    await add("Home");
    await user.keyboard("{Meta>}q{/Meta}");
    expect(dialog().getByText("macOS uses ⌘Q itself.")).toBeTruthy();
    await user.keyboard("k");
    expect(dialog().getByText("K types a sign. Add ⌘ or ⌃.")).toBeTruthy();
    expect(recorded()).toHaveLength(1);

    await user.keyboard("{Escape}");
    expect(recorded()).toEqual([]);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("should say where the keys still do something else, and reset all after a question", async () => {
    await show();
    await pickSetting("Keyboard shortcuts…");
    await add("Push");
    await user.keyboard("{Meta>}b{/Meta}");
    expect(dialog().getByText("In a text, ⌘B still does “Bold”.")).toBeTruthy();

    await user.click(dialog().getByRole("button", { name: "Reset all…" }));
    expect(has("⌘B", "Push")).toBe(true);
    await user.click(dialog().getByRole("button", { name: "Reset 1 action" }));
    expect(has("⌘B", "Push")).toBe(false);
  });

  it("should hide the panels, and show them again", async () => {
    await show("Checkout speed");
    const contents = () => screen.queryByRole("region", { name: "Contents" });
    expect(contents()).toBeTruthy();
    await user.keyboard("{Meta>}{Shift>}{F12}{/Shift}{/Meta}");
    expect(contents()).toBeNull();
    await user.keyboard("{Meta>}{Shift>}{F12}{/Shift}{/Meta}");
    expect(contents()).toBeTruthy();
    await user.keyboard("{Meta>}[Digit1]{/Meta}");
    expect(contents()).toBeNull();
  });

  it("should open the settings with ⌘,", async () => {
    await show();
    await user.keyboard("{Meta>},{/Meta}");
    expect(screen.getByRole("menu", { name: "Settings" })).toBeTruthy();
  });
});

describe("the first launch", () => {
  beforeEach(() => {
    workspaces = [];
    kept = [];
  });

  it("should start with a workspace to create, and then be at its home", async () => {
    render(<App />);
    await main().findByRole("heading", { level: 1 });
    expect(title()).toBe("Create your workspace");
    expect(screen.queryByRole("treegrid")).toBeNull();
    await expectAccessible();
    await user.click(button("Create workspace"));
    expect(screen.getByText("Give the workspace a name.")).toBeTruthy();

    await user.type(field("Name"), " Acme {Enter}");

    await atHome();
    expect(workspaces.map(({ name }) => name)).toEqual(["Acme"]);
    await user.click(
      await main().findByRole("button", { name: "Create your first project" }),
    );
    expect(screen.getByRole("dialog", { name: "New project" })).toBeTruthy();
  });

  it("should keep the name when the workspace is not created", async () => {
    failures.create_workspace = "app.internal";
    render(<App />);
    await main().findByRole("heading", { level: 1 });
    await user.type(field("Name"), "Acme{Enter}");
    await screen.findByRole("alert");

    await user.click(button("Create workspace"));

    await atHome();
    expect(workspaces).toHaveLength(1);
  });
});

describe("the choice of a workspace", () => {
  const rows = async () =>
    within(await main().findByRole("list", { name: "Workspaces" }))
      .getAllByRole("button")
      .map(({ textContent }) => textContent);

  it("should come before anything else, also after one was open", async () => {
    render(<App />);
    expect(await rows()).toEqual(["ACAcme", "PEPersonal"]);
    expect(screen.queryByRole("treegrid")).toBeNull();
    await user.keyboard("{Meta>}n{/Meta}");
    expect(screen.queryByRole("dialog")).toBeNull();
    await expectAccessible();

    await user.click(button(/Personal/));

    await main().findByRole("listbox", { name: "Projects" });
    await goTo("Garden");
    expect(title()).toBe("Garden");
    cleanup();
    render(<App />);
    expect(await rows()).toEqual(["ACAcme", "PEPersonalOpened last"]);
    expect(document.activeElement).toBe(button(/Personal/));
  });

  it("should offer the oldest one first when the last one is not there", async () => {
    localStorage.setItem("last-workspace", garden.id);
    render(<App />);

    expect(await rows()).toEqual(["ACAcme", "PEPersonal"]);
    expect(document.activeElement).toBe(button(/Acme/));
  });

  it("should be reached from the settings", async () => {
    await show("Checkout speed");

    await pickSetting("Switch workspace");
    await user.click(await main().findByRole("button", { name: /Personal/ }));

    await main().findByRole("listbox", { name: "Projects" });
    await openProjects();
    expect(screen.getByRole("menuitem", { name: "Garden" })).toBeTruthy();
    expect(screen.queryByText("Checkout speed")).toBeNull();
  });

  it("should not be asked for when there is only one, and be there for who wants another", async () => {
    workspaces = [acme];
    render(<App />);
    await screen.findByRole("textbox", { name: "Write something down" });

    await pickSetting("Switch workspace");

    expect(await rows()).toEqual(["ACAcme"]);
    expect(button("New workspace")).toBeTruthy();
  });

  it("should create one beside the others, and enter it", async () => {
    render(<App />);
    await rows();
    await user.click(button("New workspace"));

    await user.type(field("Name"), "Studio{Enter}");

    await (
      await mainAgain()
    ).findByRole("button", { name: "Create your first project" });
    expect(workspaces).toHaveLength(3);
  });

  it("should say why the workspaces cannot be read, and try again", async () => {
    failures.list_workspaces = "records.damaged";
    render(<App />);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Strander left it untouched");

    await user.click(button("Try again"));

    expect(await rows()).toHaveLength(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("a workspace", () => {
  it("should have a page with its own projects, each with what it is about", async () => {
    await show();
    await showAllProjects();

    expect(title()).toBe("Projects");
    expect(
      screen.getAllByRole("option").map(({ textContent }) => textContent),
    ).toEqual([
      "CSCheckout speedCheckout answers in under 400 ms",
      "TCTeach consensusI can teach Raft without slides",
    ]);
    await expectAccessible();
  });

  it("should be renamed, also after a change from elsewhere, which is told first", async () => {
    await show();
    await pickSetting("Rename workspace");
    workspaces = [{ ...acme, revision: 4 }, personal];
    await user.clear(field("Name"));
    await user.type(field("Name"), "Acme Labs{Enter}");
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("changed after you opened it");

    await user.click(screen.getByRole("button", { name: "Save" }));

    await mainAgain();
    await user.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.getByText("Workspace: Acme Labs")).toBeTruthy();
  });

  it("should say why its projects cannot be read, create none meanwhile, and try again", async () => {
    failures.list_projects = "records.damaged";
    await show();
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Strander left it untouched");
    expect(main().queryByRole("button", { name: "New project" })).toBeNull();

    await user.click(button("Try again"));

    await main().findByRole("listbox", { name: "Projects" });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("should show the new day once midnight has passed", async () => {
    vi.useFakeTimers({
      now: new Date(2027, 0, 12, 23, 59, 30),
      toFake: ["Date", "setInterval", "clearInterval"],
    });
    try {
      await show();
      expect(main().getByText("Tuesday, 12 January")).toBeTruthy();

      vi.advanceTimersByTime(60_000);

      await main().findByText("Wednesday, 13 January");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("a new project", () => {
  const startProject = async () => {
    await main().findByRole("listbox", { name: "Projects" });
    await user.click(button("New project"));
  };

  it("should be created in the open workspace, and then be at its home", async () => {
    await show();
    await startProject();
    await user.type(field("Name"), "First week");
    await user.type(description(), "For new people.{Enter}{Enter}They ship.");
    await expectAccessible();

    await user.click(screen.getByRole("button", { name: "Create project" }));

    await (await mainAgain()).findByRole("heading", { name: "First week" });
    expect(main().getByText(/For new people/)).toBeTruthy();
    expect(created).toEqual([
      {
        workspaceId: acme.id,
        id: expect.any(String),
        details: {
          name: "First week",
          description: "For new people.\n\nThey ship.",
        },
      },
    ]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("should need a name", async () => {
    await show();
    await startProject();

    await user.click(screen.getByRole("button", { name: "Create project" }));

    expect(screen.getByText("Give the project a name.")).toBeTruthy();
    expect(created).toEqual([]);
  });

  it("should keep what was typed when it fails", async () => {
    failures.create_project = "app.internal";
    await show();
    await startProject();
    await user.type(field("Name"), "First week{Enter}");
    await screen.findByRole("alert");

    await user.click(screen.getByRole("button", { name: "Create project" }));

    await (await mainAgain()).findByRole("heading", { name: "First week" });
    expect(created).toHaveLength(1);
  });
});

describe("a project", () => {
  it("should offer to change it in its settings alone, and get a description there", async () => {
    kept = [{ ...teach, details: { ...teach.details, description: "" } }];
    await show("Teach consensus");
    expect(
      screen
        .getAllByRole("button")
        .map((one) => one.getAttribute("aria-label") ?? one.textContent)
        .filter((name) => /edit|delete|rename|descri|more/i.test(name ?? "")),
    ).toEqual([]);
    await expectAccessible();
    await pickSetting("Project settings…");
    await expectAccessible();
    await user.type(description(), "Raft, by hand.");

    await user.click(screen.getByRole("button", { name: "Save" }));

    await (await mainAgain()).findByText("Raft, by hand.");
  });

  it("should get another colour in its settings, and keep the one it has on Cancel", async () => {
    const colour = () => document.documentElement.dataset.project;
    await show("Teach consensus");
    const choose = async () => {
      await pickSetting("Project settings…");
      expect(
        screen.getByRole<HTMLInputElement>("radio", { name: "Red" }).checked,
      ).toBe(true);
      await user.click(screen.getByRole("radio", { name: "Green" }));
    };

    await choose();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(colour()).toBe("red");

    await choose();
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(colour()).toBe("green"));
    expect(kept.find(({ id }) => id === teach.id)?.colour).toBe("green");
  });

  it("should have no settings on Home", async () => {
    await show();
    await user.click(screen.getByRole("button", { name: "Settings" }));

    expect(
      screen.getAllByRole("menuitem").map(({ textContent }) => textContent),
    ).toEqual([
      "Switch workspace",
      "Rename workspace",
      "AI access…",
      "Keyboard shortcuts…",
      "Back and forward arrows",
      "Appearance",
      "Code theme",
      "Document defaults",
    ]);
  });

  it("should give the app and the code the colours that the person chooses", async () => {
    const choose = async (menu: string, name: string) => {
      await user.click(screen.getByRole("button", { name: "Settings" }));
      await user.click(screen.getByRole("menuitem", { name: menu }));
      await user.click(await screen.findByRole("menuitem", { name }));
    };
    await show();
    const { dataset } = document.documentElement;
    await choose("Appearance", "Light");
    await choose("Code theme", "GitHub");
    expect([dataset.theme, dataset.code]).toEqual(["light", "github"]);
    await expectAccessible();
    await choose("Appearance", "Dark");
    await choose("Code theme", "Strander");
    expect([dataset.theme, dataset.code]).toEqual(["dark", "strander"]);
  });

  it("should keep how documents look only when the person turns it on", async () => {
    const press = async (name: string) => {
      await user.click(screen.getByRole("button", { name: "Settings" }));
      await user.click(
        screen.getByRole("menuitem", { name: "Document defaults" }),
      );
      await user.click(await screen.findByRole("menuitem", { name }));
    };
    const kept = () =>
      ["document-texture", "document-cable"].map((key) =>
        localStorage.getItem(key),
      );
    await show();
    expect(kept()).not.toContain("on");
    await press("Paper texture");
    expect(kept()).toEqual(["on", "off"]);
    await press("Cable to what it shows");
    expect(kept()).toEqual(["on", "on"]);
    await press("Paper texture");
    await press("Cable to what it shows");
    expect(kept()).toEqual(["off", "off"]);
  });

  it("should have a home with its name and what it is about", async () => {
    await show("Checkout speed");

    expect(title()).toBe("Checkout speed");
    expect(main().getByText("Checkout answers in under 400 ms")).toBeTruthy();
    await expectAccessible();
  });

  it("should be edited, also after a change from elsewhere, which is told first", async () => {
    await show("Teach consensus");
    await pickSetting("Project settings…");
    kept = [checkout, { ...teach, revision: 7 }, garden];
    await user.clear(field("Name"));
    await user.type(field("Name"), "Teach Raft{Enter}");
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("changed after you opened it");
    expect((field("Name") as HTMLInputElement).value).toBe("Teach Raft");

    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(kept[1].details.name).toBe("Teach Raft");
  });

  it("should be deleted once its name is typed, and lead back to Home", async () => {
    await show("Teach consensus");
    await pickSetting("Project settings…");
    await user.click(screen.getByRole("button", { name: "Delete project…" }));
    const dialog = within(
      screen.getByRole("dialog", { name: "Delete “Teach consensus”?" }),
    );
    await expectAccessible();
    await user.keyboard("{Enter}");
    expect(dialog.getByText(/This is not the name/)).toBeTruthy();
    await user.keyboard("teach{Enter}");
    expect(kept).toHaveLength(3);

    await user.clear(dialog.getByRole("textbox"));
    await user.keyboard(" Teach  consensus ");
    await user.click(dialog.getByRole("button", { name: "Delete project" }));

    await mainAgain();
    await atHome();
    expect(kept).toEqual([checkout, garden]);
    await openProjects();
    expect(screen.queryByText("Teach consensus")).toBeNull();
  });

  it("should keep what is typed in its settings when it is not deleted after all", async () => {
    await show("Teach consensus");
    await pickSetting("Project settings…");
    await user.type(field("Name"), " well");
    await user.click(screen.getByRole("button", { name: "Delete project…" }));

    await user.keyboard("{Escape}");

    expect((field("Name") as HTMLInputElement).value).toBe(
      "Teach consensus well",
    );
    expect(kept).toHaveLength(3);
  });
});

describe("hundreds of projects", () => {
  const nameOf = (at: number) => `Project ${at}`;
  const inMenu = (group: string) =>
    within(screen.getByRole("group", { name: group }))
      .getAllByRole("menuitem")
      .map(({ textContent }) => textContent?.slice(2));
  const recents = async () => {
    await main().findByRole("listbox", { name: "Projects" });
    await openProjects();
    const names = inMenu("Recent projects");
    await user.keyboard("{Escape}");
    return names;
  };
  const options = () =>
    screen.getAllByRole("option").map(({ textContent }) => textContent);

  beforeEach(() => {
    kept = Array.from({ length: 300 }, (_, at) => ({
      ...checkout,
      id: `0193b5e2-7c4a-7d3e-9f21-${String(at).padStart(12, "0")}`,
      details: { name: nameOf(at), description: "" },
      updatedAt: new Date(Date.UTC(2026, 0, 1, at)).toISOString(),
    }));
  });

  it("should have the six in the menu that the person opened last, before those that changed last", async () => {
    await show();
    expect(await recents()).toEqual([299, 298, 297, 296, 295, 294].map(nameOf));
    await goTo("Project 296");
    await user.click(homeButton());
    await openProjects();
    await user.click(screen.getByRole("menuitem", { name: "Project 296" }));
    await openProjects();
    await user.click(screen.getByRole("menuitem", { name: "Close project" }));
    expect(await recents()).toEqual([296, 299, 298, 297, 295, 294].map(nameOf));

    cleanup();
    await show();

    expect(await recents()).toEqual([296, 299, 298, 297, 295, 294].map(nameOf));
  });

  it("should be on a page of their own, by name, found by typing, and opened with Return", async () => {
    await show();
    await showAllProjects();
    expect(title()).toBe("Projects");
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole("searchbox")),
    );
    expect(options().slice(0, 3)).toEqual(
      ["P0", "P1", "P2"].map((mark) => `${mark}Project ${mark[1]}`),
    );
    await expectAccessible();

    await user.keyboard("no such");
    expect(screen.getByText("No project has that name.")).toBeTruthy();
    await user.clear(screen.getByRole("searchbox"));
    await user.keyboard("project 123");
    expect(options()).toEqual(["P1Project 123"]);
    await user.keyboard("{Enter}");

    expect(title()).toBe("Project 123");
  });

  it("should be reached from the title bar, whose menu has only the last ones", async () => {
    await show("Project 299");
    await openProjects();
    expect(inMenu("Open projects")).toEqual(["Project 299"]);
    expect(inMenu("Recent projects")).toEqual(
      [298, 297, 296, 295, 294, 293].map(nameOf),
    );
    await expectAccessible();

    await user.click(screen.getByRole("menuitem", { name: "All projects" }));

    expect(title()).toBe("Projects");
    expect(options()).toHaveLength(300);
    await user.click(screen.getByRole("option", { name: "Project 7" }));
    expect(title()).toBe("Project 7");
  });

  it("should start without the last ones when what was kept is not a list", async () => {
    localStorage.setItem(`recent-projects-${acme.id}`, "{");

    await show();

    expect((await recents())[0]).toBe("Project 299");
  });
});

describe("the projects that are open", () => {
  const tabs = () =>
    within(screen.getByRole("navigation", { name: "Open projects" }))
      .getAllByRole("button")
      .filter((tab) => !tab.getAttribute("aria-label"))
      .map(({ textContent }) => textContent?.replace(/^[A-Z]{2}/, ""));
  const current = () =>
    within(screen.getByRole("navigation", { name: "Open projects" }))
      .getAllByRole("button")
      .find((tab) => tab.getAttribute("aria-current"))
      ?.textContent?.replace(/^[A-Z]{2}/, "");
  const tabButton = (name: string) =>
    within(screen.getByRole("navigation", { name: "Open projects" }))
      .getAllByRole("button", { name: new RegExp(`${name}$`) })
      .find((button) => !button.getAttribute("aria-label"))!;
  const openBoth = async () => {
    await show("Checkout speed");
    await openProjects();
    await user.click(screen.getByRole("menuitem", { name: "Teach consensus" }));
  };

  it("should each have one tab from the second one on, which leads to it", async () => {
    await show();
    expect(screen.queryByRole("navigation", { name: /Open/ })).toBeNull();
    expect(homeButton().getAttribute("aria-current")).toBe("page");
    await main().findByRole("listbox", { name: "Projects" });
    await goTo("Checkout speed");
    expect(screen.queryByRole("navigation", { name: /Open/ })).toBeNull();
    expect(homeButton().getAttribute("aria-current")).toBeNull();
    await openProjects();
    await user.click(screen.getByRole("menuitem", { name: "Teach consensus" }));
    expect(tabs()).toEqual(["Checkout speed", "Teach consensus"]);
    expect(current()).toBe("Teach consensus");
    await expectAccessible();

    await user.click(homeButton());
    await atHome();
    // They stay open, and have no place on Home.
    expect(screen.queryByRole("navigation")).toBeNull();
    await goTo("Checkout speed");

    expect(title()).toBe("Checkout speed");
    expect(tabs()).toEqual(["Checkout speed", "Teach consensus"]);
  });

  it("should give the window the colour of the one on screen, and Home its own", async () => {
    const colour = () => document.documentElement.dataset.project;
    await openBoth();
    expect(colour()).toBe("red");
    await user.click(projectTab("Checkout speed")!);
    expect(colour()).toBe("teal");
    await user.click(homeButton());
    await atHome();
    expect(colour()).toBeUndefined();
  });

  it("should give their place to a neighbour when they are closed, and at last to the workspace", async () => {
    await openBoth();
    await user.click(projectTab("Close Teach consensus")!);
    expect(title()).toBe("Checkout speed");

    await openProjects();
    await user.click(screen.getByRole("menuitem", { name: "Close project" }));

    await atHome();
    await openProjects();
    expect(screen.queryByRole("group", { name: "Open projects" })).toBeNull();
    expect(
      screen.queryByRole("menuitem", { name: "Close project" }),
    ).toBeNull();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("navigation", { name: /Open/ })).toBeNull();
    expect(kept).toHaveLength(3);
  });

  it("should leave the one on screen when another is closed", async () => {
    await openBoth();

    await user.click(projectTab("Close Checkout speed")!);

    expect(title()).toBe("Teach consensus");
    expect(screen.queryByRole("navigation", { name: /Open/ })).toBeNull();
  });

  it("should be reached with ⌥⌘] and ⌥⌘[, around the ends", async () => {
    await openBoth();
    const next = () =>
      user.keyboard("{Meta>}{Alt>}[BracketRight]{/Alt}{/Meta}");

    const previous = () =>
      user.keyboard("{Meta>}{Alt>}[BracketLeft]{/Alt}{/Meta}");

    await next();
    expect(title()).toBe("Checkout speed");
    await previous();
    expect(title()).toBe("Teach consensus");
    await user.click(homeButton());
    await previous();
    expect(title()).toBe("Teach consensus");
    await user.click(homeButton());
    await next();
    expect(title()).toBe("Checkout speed");
  });

  it("should give way to Home with ⇧⌘H, but not behind a dialog", async () => {
    const home = () => user.keyboard("{Meta>}{Shift>}h{/Shift}{/Meta}");
    await show("Checkout speed");
    await pickSetting("Project settings…");
    await home();
    expect(screen.getByRole("dialog")).toBeTruthy();
    await user.keyboard("{Escape}");
    expect(title()).toBe("Checkout speed");

    await home();

    await atHome();
    // From a page of Home it leads to its first one.
    await openProjects();
    await user.click(screen.getByRole("menuitem", { name: "All projects" }));
    expect(title()).toBe("Projects");
    await home();
    await atHome();
  });

  it("should be open again at the next launch, which starts at the workspace's home, without one that is gone", async () => {
    await openBoth();
    cleanup();
    kept = [teach, garden];

    await show();

    await atHome();
    await openProjects();
    expect(
      within(screen.getByRole("group", { name: "Open projects" })).getAllByRole(
        "menuitem",
      ),
    ).toHaveLength(1);
  });

  it("should stand in the order that the person gives them, also at the next launch", async () => {
    await openBoth();
    act(() => tabButton("Teach consensus").focus());
    await user.keyboard("{Meta>}{Alt>}{ArrowLeft}{/Alt}{/Meta}");
    expect(tabs()).toEqual(["Teach consensus", "Checkout speed"]);
    expect(current()).toBe("Teach consensus");
    cleanup();

    await show("Checkout speed");

    expect(tabs()).toEqual(["Teach consensus", "Checkout speed"]);
  });

  it("should never offer to create another from inside one", async () => {
    await show("Checkout speed");

    await user.keyboard("{Meta>}n{/Meta}");

    expect(
      within(screen.getByRole("menu", { name: "New" }))
        .getAllByRole("menuitem")
        .map(({ textContent }) => textContent),
    ).toEqual([
      "New plan",
      "New document",
      "New canvas",
      "New page from HTML file…",
      "New folder",
      "New scratch",
      "New announcement",
    ]);
  });
});

describe("the frame", () => {
  it("should keep the workspace out of sight, but for its settings", async () => {
    await show("Checkout speed");

    expect(screen.queryByText(/Acme/)).toBeNull();
    await user.click(screen.getByRole("button", { name: "Settings" }));

    expect(screen.getByText("Workspace: Acme")).toBeTruthy();
    await expectAccessible();
  });

  it("should make the contents wider and narrower, within limits, and keep their width", async () => {
    const edge = () =>
      screen.getByRole("separator", { name: "Resize contents" });
    const width = () => edge().getAttribute("aria-valuenow");
    const drag = (to: number) =>
      user.pointer([
        { keys: "[MouseLeft>]", target: edge(), coords: { clientX: 300 } },
        { target: edge(), coords: { clientX: to } },
        { keys: "[/MouseLeft]", target: edge(), coords: { clientX: to } },
      ]);
    await show();
    expect(width()).toBe("298");
    await drag(350);
    expect(width()).toBe("348");
    edge().focus();
    await user.keyboard("{ArrowRight}{ArrowRight}{ArrowLeft}");
    expect(width()).toBe("364");

    cleanup();
    await show();

    expect(width()).toBe("364");
    await drag(-900);
    expect(width()).toBe("220");
    await drag(9000);
    expect(width()).toBe("640");
    await user.dblClick(edge());
    expect(width()).toBe("298");
  });

  it("should draw the window's buttons in full screen alone, where the Mac hides its own", async () => {
    await show();
    const close = () => screen.queryByRole("button", { name: "Close window" });
    expect(close()).toBeNull();

    isFull = true;
    window.dispatchEvent(new Event("resize"));
    await waitFor(() => expect(close()).toBeTruthy());
    await expectAccessible();
    await user.click(screen.getByRole("button", { name: "Leave full screen" }));
    window.dispatchEvent(new Event("resize"));

    await waitFor(() => expect(close()).toBeNull());
  });

  it("should have the contents of what is open alone, and lead home and to other projects from the title bar", async () => {
    await show("Teach consensus");
    const rows = (name = "Contents") =>
      within(screen.getByRole("treegrid", { name }))
        .getAllByRole("row")
        .map(({ textContent }) => textContent);
    expect(rows()).toEqual(["Home"]);

    await openProjects();
    await user.click(screen.getByRole("menuitem", { name: "Checkout speed" }));
    expect(title()).toBe("Checkout speed");
    await goHome();

    await atHome();
    expect(rows("Personal")).toEqual(["Home"]);
  });

  it("should hide the contents, also at the next launch, and bring them back", async () => {
    await show();
    const home = () => screen.queryByRole("row", { name: "Home" });
    await user.click(screen.getByRole("button", { name: "Hide contents" }));
    expect(home()).toBeNull();
    cleanup();
    await show();
    expect(home()).toBeNull();

    await user.click(screen.getByRole("button", { name: "Contents" }));

    expect(home()).toBeTruthy();
  });

  it("should leave the drag of the window to the bar alone, never to a control in it", async () => {
    await show("Checkout speed");

    const regions = [...document.querySelectorAll("[data-tauri-drag-region]")];
    expect(regions).toHaveLength(2);
    expect(regions.filter((region) => region.matches("button"))).toEqual([]);
  });
});

it("should say that the window failed, and log the kind of the error alone", async () => {
  const lines: unknown[] = [];
  vi.spyOn(console, "error").mockImplementation(() => {});
  mockIPC((command, payload) => {
    if (command === "write_log") lines.push(payload);
    if (command === "watch_agents") return new Promise(() => {});
    // A workspace without its dates breaks the drawing.
    return [{ details: null, name: "What a person wrote" }];
  });

  render(<App />);

  expect((await screen.findByRole("alert")).textContent).toContain(
    "What you saved is safe",
  );
  expect(lines[0]).toEqual({
    args: {
      level: "error",
      message: "The window could not be drawn: RangeError",
    },
  });
});
