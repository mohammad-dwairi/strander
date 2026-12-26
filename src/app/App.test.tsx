import { mockIPC } from "@tauri-apps/api/mocks";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NewProject } from "../ipc/types/NewProject";
import type { Project } from "../ipc/types/Project";
import type { ProjectChange } from "../ipc/types/ProjectChange";
import type { ProjectDeletion } from "../ipc/types/ProjectDeletion";
import { App } from "./App";

const checkout: Project = {
  id: "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e01",
  revision: 1,
  colour: "teal",
  details: {
    name: "Checkout speed",
    goal: {
      statement: "Checkout answers in under 400 ms by 26 February",
      measure: { start: 940, current: 610, target: 400, unit: "ms" },
    },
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
    goal: { statement: "I can teach Raft without slides", measure: null },
  },
};

/** What the core holds, and the failure that the next call of a command meets. */
let kept: Project[];
let failures: Record<string, string>;
let created: NewProject[];

beforeEach(() => {
  kept = [checkout, teach];
  failures = {};
  created = [];
  const at = ({ id, revision }: { id: string; revision: number }) => {
    const found = kept.find((project) => project.id === id);
    const code = !found
      ? "project.not-found"
      : found.revision !== revision && "project.changed";
    if (code) throw { kind: "user", code, message: code };
    return found!;
  };
  mockIPC((command, payload) => {
    const { args } = payload as { args: unknown };
    const code = failures[command];
    delete failures[command];
    if (code) throw { kind: "user", code, message: code };
    switch (command) {
      case "list_projects":
        return kept;
      case "create_project": {
        const { id, details } = args as NewProject;
        created.push({ id, details });
        const project: Project = { ...checkout, id, details, colour: "blue" };
        kept = [...kept, project];
        return project;
      }
      case "change_project": {
        const change = args as ProjectChange;
        const project = at(change);
        const changed = {
          ...project,
          revision: project.revision + 1,
          details: change.details,
        };
        kept = kept.map((other) => (other === project ? changed : other));
        return changed;
      }
      case "delete_project": {
        const project = at(args as ProjectDeletion);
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
const field = (name: string) => screen.getByRole("textbox", { name });

async function show(row?: string) {
  render(<App />);
  await main().findByRole("heading", { level: 1 });
  if (row) await user.click(button(new RegExp(row)));
}

async function expectAccessible() {
  // jsdom lays nothing out, so contrast is checked on the tokens instead.
  const rules = { "color-contrast": { enabled: false } };
  const { violations } = await axe.run(document.body, { rules });
  expect(violations.map(({ id, nodes }) => [id, nodes[0].html])).toEqual([]);
}

describe("Home", () => {
  it("should show the day, and the goal of each project with how far it is", async () => {
    await show();

    const rows = within(screen.getByRole("list", { name: "Projects" }));
    expect(
      rows.getAllByRole("button").map(({ textContent }) => textContent),
    ).toEqual([
      "CSCheckout answers in under 400 ms by 26 FebruaryCheckout speed610 ms, from 940",
      "TCI can teach Raft without slidesTeach consensus",
    ]);
    await expectAccessible();
  });

  it("should offer the first project when there is none", async () => {
    kept = [];
    await show();

    await user.click(button("Create your first project"));

    expect(screen.getByRole("dialog", { name: "New project" })).toBeTruthy();
  });

  it("should say why the projects cannot be read, create nothing meanwhile, and try again", async () => {
    failures.list_projects = "project.damaged";
    render(<App />);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Rover left it untouched");
    expect(button("New project").hasAttribute("disabled")).toBe(true);
    await user.keyboard("{Meta>}n{/Meta}");
    expect(screen.queryByRole("dialog")).toBeNull();

    await user.click(button("Try again"));

    await main().findByText("Teach consensus");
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
  it("should be created with one goal and its number, and then open", async () => {
    await show();
    await user.keyboard("{Meta>}n{/Meta}");
    await user.type(field("Name"), "First week");
    await user.type(field("Goal"), "A new engineer ships in a week");
    await user.click(screen.getByRole("checkbox"));
    await user.type(field("Target"), "9");
    await user.type(field("Unit"), "steps ready");
    await expectAccessible();

    await user.keyboard("{Enter}");

    await (
      await mainAgain()
    ).findByRole("heading", {
      name: "A new engineer ships in a week",
    });
    expect(created.map(({ details }) => details)).toEqual([
      {
        name: "First week",
        goal: {
          statement: "A new engineer ships in a week",
          measure: { start: 0, current: 0, target: 9, unit: "steps ready" },
        },
      },
    ]);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(main().getByText("0 of 9 steps ready")).toBeTruthy();
  });

  it("should need a name, a goal and a target away from the start", async () => {
    await show();
    await user.click(button("New project"));
    await user.click(screen.getByRole("checkbox"));
    await user.type(field("Target"), "0");

    await user.click(screen.getByRole("button", { name: "Create project" }));

    expect(screen.getByText("Give the project a name.")).toBeTruthy();
    expect(
      screen.getByText("Every project has one goal. Write it here."),
    ).toBeTruthy();
    expect(screen.getByText("The target is where it started.")).toBeTruthy();
    expect(created).toEqual([]);
  });

  it("should keep what was typed when it fails", async () => {
    failures.create_project = "app.internal";
    await show();
    await user.click(button("New project"));
    await user.type(field("Name"), "First week");
    await user.type(field("Goal"), "Ship{Enter}");
    await screen.findByRole("alert");

    await user.click(screen.getByRole("button", { name: "Create project" }));

    await (await mainAgain()).findByRole("heading", { name: "Ship" });
    expect(created).toHaveLength(1);
  });
});

describe("a project", () => {
  it("should say where its goal is now, and take a new number", async () => {
    await show("Checkout speed");
    await expectAccessible();
    const now = field("Now at");
    await user.clear(now);
    await user.type(now, "480.5{Enter}");

    await (await mainAgain()).findByText("480.5 ms, from 940");
    expect(kept[0].details.goal.measure?.current).toBe(480.5);
    // The next number is on the revision that this one made.
    await user.clear(field("Now at"));
    await user.type(field("Now at"), "390{Enter}");
    await (await mainAgain()).findByText("390 ms, from 940");
  });

  it("should be edited, also after a change from elsewhere, which is told first", async () => {
    await show("Teach consensus");
    await user.click(button("Edit project"));
    kept = [checkout, { ...teach, revision: 7 }];
    await user.clear(field("Name"));
    await user.type(field("Name"), "Teach Raft{Enter}");
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("changed after you opened it");
    expect((field("Name") as HTMLInputElement).value).toBe("Teach Raft");

    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(kept[1].details.name).toBe("Teach Raft");
  });

  it("should be deleted after a question, and lead back to Home", async () => {
    await show("Teach consensus");
    await user.click(button("Delete project"));
    const dialog = screen.getByRole("dialog", {
      name: "Delete “Teach consensus”?",
    });
    expect(kept).toHaveLength(2);

    await user.click(
      within(dialog).getByRole("button", { name: "Delete project" }),
    );

    await (await mainAgain()).findByRole("list", { name: "Projects" });
    expect(kept).toEqual([checkout]);
    expect(main().queryByText("Teach consensus")).toBeNull();
  });
});

describe("the frame", () => {
  it("should go to a project and Home from the contents and from the title bar", async () => {
    await show();
    const tree = within(screen.getByRole("treegrid", { name: "Contents" }));

    await user.click(tree.getByRole("row", { name: "Teach consensus" }));
    expect(main().getByRole("heading").textContent).toBe(
      "I can teach Raft without slides",
    );

    await user.click(screen.getByRole("button", { name: /go to another/ }));
    await user.click(screen.getByRole("menuitem", { name: "Home" }));
    expect(main().getByRole("list", { name: "Projects" })).toBeTruthy();
  });

  it("should fold the projects, and hide the contents and bring them back", async () => {
    await show();
    const row = (name: string) => screen.queryByRole("row", { name });

    await user.click(row("Projects")!);
    expect(row("Teach consensus")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Hide contents" }));
    expect(row("Home")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Contents" }));

    expect(row("Home")).toBeTruthy();
  });

  it("should leave the drag of the window to the bar alone, never to a control in it", async () => {
    await show("Checkout speed");

    const regions = [...document.querySelectorAll("[data-tauri-drag-region]")];
    expect(regions).toHaveLength(3);
    expect(regions.filter((region) => region.matches("button"))).toEqual([]);
  });
});

it("should say that the window failed, and log the kind of the error alone", async () => {
  const lines: unknown[] = [];
  vi.spyOn(console, "error").mockImplementation(() => {});
  mockIPC((command, payload) => {
    if (command === "write_log") lines.push(payload);
    // A list that is none breaks the drawing.
    return [{ details: null, name: "What a person wrote" }];
  });

  render(<App />);

  expect((await screen.findByRole("alert")).textContent).toContain(
    "What you saved is safe",
  );
  expect(lines[0]).toEqual({
    args: {
      level: "error",
      message: "The window could not be drawn: TypeError",
    },
  });
});
