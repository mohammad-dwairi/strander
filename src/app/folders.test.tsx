import { mockIPC } from "@tauri-apps/api/mocks";
import {
  act,
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { beforeEach, describe, expect, it } from "vitest";
import type { Folder } from "../ipc/types/Folder";
import type { FolderChange } from "../ipc/types/FolderChange";
import type { FolderDeletion } from "../ipc/types/FolderDeletion";
import type { FolderMove } from "../ipc/types/FolderMove";
import type { ItemKind } from "../ipc/types/ItemKind";
import type { ItemMove } from "../ipc/types/ItemMove";
import type { ItemSummary } from "../ipc/types/ItemSummary";
import type { NewFolder } from "../ipc/types/NewFolder";
import type { NewItem } from "../ipc/types/NewItem";
import { App } from "./App";

const dates = {
  createdAt: "2026-12-01T08:00:00Z",
  updatedAt: "2026-12-01T08:00:00Z",
};
const id = (last: string) => `0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8${last}`;
const workspace = { id: id("ea1"), revision: 1, name: "Acme", ...dates };
const project = {
  id: id("e01"),
  workspaceId: workspace.id,
  revision: 1,
  colour: "teal",
  details: { name: "Checkout speed", description: "" },
  ...dates,
};
const folder = (last: string, name: string, parent?: string): Folder => ({
  id: id(last),
  parentId: parent ? id(parent) : null,
  revision: 1,
  name,
  ...dates,
});
const item = (
  last: string,
  kind: ItemKind,
  title: string,
  parent?: string,
): ItemSummary => ({
  id: id(last),
  folderId: parent ? id(parent) : null,
  kind,
  title,
  revision: 1,
  linked: [],
  updatedAt: dates.updatedAt,
});

/** What the project holds, what the workspace itself holds, and the failure that each command meets. */
let folders: Folder[];
let items: ItemSummary[];
let own: ItemSummary[];
let failures: Record<string, string>;

beforeEach(() => {
  localStorage.clear();
  folders = [
    folder("ec1", "Payments"),
    folder("ec2", "API", "ec1"),
    folder("ec3", "Research"),
  ];
  items = [
    item("eb1", "plan", "Under 400 ms"),
    item("eb2", "note", "Raft in one page", "ec3"),
    item("eb3", "note", "Errors", "ec2"),
  ];
  own = [item("eb8", "scratch", "scratch1")];
  failures = {};
  mockIPC((command, payload) => {
    const { args } = payload as { args: unknown };
    const code = failures[command];
    if (code) throw { kind: "user", code, message: code };
    const isOfProject = (args as { projectId?: string }).projectId;
    switch (command) {
      case "list_workspaces":
        return [workspace];
      case "list_projects":
        return [project];
      case "read_last_saved":
        return { at: null };
      case "list_folders":
        return isOfProject ? folders : [];
      case "list_items":
        return isOfProject ? items : own;
      case "read_item":
      case "create_item": {
        const { id, details, folderId } = args as NewItem;
        const known = [...items, ...own].find((item) => item.id === id);
        if (!known) {
          const { title, content } = details;
          const { kind } = content;
          items = [...items, { ...item("eb9", kind, title), id, folderId }];
        }
        const kind = known?.kind ?? details.content.kind;
        const content =
          kind === "plan"
            ? {
                kind,
                goal: "",
                approach: "",
                decisions: [],
                steps: [],
                openQuestions: "",
              }
            : { kind, text: "One leader." };
        return {
          id,
          projectId: isOfProject ?? null,
          folderId: known?.folderId ?? folderId ?? null,
          revision: 1,
          details: { title: known?.title ?? details.title, content },
          format: [],
          ...dates,
        };
      }
      case "move_item": {
        const { id, folderId } = args as ItemMove;
        items = items.map((i) => (i.id === id ? { ...i, folderId } : i));
        return null;
      }
      case "create_folder": {
        const { id, name, parentId } = args as NewFolder;
        const created = { ...folder("ec9", name), id, parentId };
        folders = [...folders, created];
        return created;
      }
      case "change_folder": {
        const { id, name } = args as FolderChange;
        const before = folders.find((folder) => folder.id === id)!;
        const changed = { ...before, name, revision: 2 };
        folders = folders.map((f) => (f === before ? changed : f));
        return changed;
      }
      case "move_folder": {
        const { id, parentId } = args as FolderMove;
        folders = folders.map((f) => (f.id === id ? { ...f, parentId } : f));
        return null;
      }
      case "delete_folder": {
        const { id } = args as FolderDeletion;
        const { parentId } = folders.find((folder) => folder.id === id)!;
        folders = folders
          .filter((folder) => folder.id !== id)
          .map((f) => (f.parentId === id ? { ...f, parentId } : f));
        items = items.map((i) =>
          i.folderId === id ? { ...i, folderId: parentId } : i,
        );
        return null;
      }
    }
  });
});

const user = userEvent.setup();
const main = () => within(screen.getByRole("main"));
const contents = () => within(screen.getByRole("treegrid"));
/** The rows of the contents, each as its level and its name. */
const rows = () =>
  contents()
    .getAllByRole("row")
    .map((row) => `${row.getAttribute("aria-level")} ${row.textContent}`);
const row = (name: string) => contents().getByRole("row", { name });
const choose = async (name: string) =>
  user.click(await screen.findByRole("menuitem", { name }));
const actionsOf = (name: string) =>
  user.click(contents().getByRole("button", { name: `Actions for ${name}` }));

async function enter() {
  render(<App />);
  await main().findByRole("heading", { name: "Choose a workspace" });
  await user.keyboard("{Enter}");
  await main().findByRole("group", { name: "Quick actions" });
}

async function showProject() {
  await enter();
  await user.click(
    await main().findByRole("button", { name: /Checkout speed/ }),
  );
  await contents().findByRole("row", { name: "Payments" });
}

describe("the contents", () => {
  it("should have the person's folders and items, and none of Rover's own by kind", async () => {
    await showProject();
    expect(rows()).toEqual([
      "1 Home",
      "1 Payments",
      "1 Research",
      "1 Under 400 ms",
    ]);

    await user.click(row("Payments"));
    await user.click(row("API"));

    expect(rows()).toEqual([
      "1 Home",
      "1 Payments",
      "2 API",
      "3 Errors",
      "1 Research",
      "1 Under 400 ms",
    ]);
    const { violations } = await axe.run(document.body, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(violations.map(({ id }) => id)).toEqual([]);
  });

  it("should open the folders of the item on screen, and keep them for the next launch", async () => {
    await showProject();
    await user.click(main().getByRole("button", { name: /Errors/ }));
    await waitFor(() => expect(rows()).toContain("3 Errors"));
    expect(row("Errors").getAttribute("aria-selected")).toBe("true");
    const path = screen.getByRole("contentinfo").textContent;
    expect(path).toContain("Checkout speed›Payments›API›Errors");

    // The person can fold it all the same.
    await user.click(row("Payments"));
    expect(rows()).not.toContain("3 Errors");
    await user.click(row("Research"));

    expect(
      JSON.parse(localStorage.getItem(`open-folders-${project.id}`)!),
    ).toEqual([id("ec2"), id("ec3"), "scratches"]);
  });

  it("should show one kind with the folders that lead to it, and all again", async () => {
    await showProject();
    await user.click(screen.getByRole("radio", { name: "Notes" }));
    expect(rows()).toEqual([
      "1 Home",
      "1 Payments",
      "2 API",
      "3 Errors",
      "1 Research",
      "2 Raft in one page",
    ]);

    await user.click(screen.getByRole("radio", { name: "Plans" }));
    expect(rows()).toEqual(["1 Home", "1 Under 400 ms"]);

    await user.click(screen.getByRole("radio", { name: "All" }));
    expect(rows()).toHaveLength(4);
  });

  it("should keep scratches in a list of their own, without a folder to go to", async () => {
    await enter();
    await waitFor(() =>
      expect(rows()).toEqual([
        "1 Home",
        "1 Projects",
        "1 Scratches",
        "2 scratch1",
      ]),
    );

    await actionsOf("scratch1");

    expect(
      screen.getAllByRole("menuitem").map(({ textContent }) => textContent),
    ).toEqual(["Delete"]);
  });

  it("should say why the folders cannot be read, and try again", async () => {
    failures.list_folders = "item.damaged";
    await enter();
    const panel = within(screen.getByRole("region", { name: "Contents" }));
    await panel.findByRole("alert");
    failures = {};

    await user.click(panel.getByRole("button", { name: "Try again" }));

    await waitFor(() => expect(panel.queryByRole("alert")).toBeNull());
  });
});

describe("a folder", () => {
  it("should be created in another one, which opens", async () => {
    await showProject();
    await actionsOf("Research");
    await choose("New folder");
    await user.keyboard("Papers{Enter}");

    await waitFor(() => expect(rows()).toContain("2 Papers"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("should need a name, and keep it when it is refused", async () => {
    await showProject();
    await user.click(screen.getByRole("button", { name: "New" }));
    await choose("New folder");
    await user.keyboard("{Enter}");
    expect(await screen.findByText("Give the folder a name.")).toBeTruthy();

    failures.create_folder = "folder.name-taken";
    await user.keyboard("Payments{Enter}");

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("There is a folder with that name");
    const field = screen.getByRole<HTMLInputElement>("textbox", {
      name: "Name",
    });
    expect(field.value).toBe("Payments");
  });

  it("should be renamed", async () => {
    await showProject();
    await actionsOf("Research");
    await choose("Rename");
    await user.clear(screen.getByRole("textbox", { name: "Name" }));
    await user.keyboard("Reading{Enter}");

    await waitFor(() => expect(rows()).toContain("1 Reading"));
  });

  it("should be deleted after a question, and leave what was in it", async () => {
    await showProject();
    await actionsOf("Research");
    await choose("Delete");
    const question = within(screen.getByRole("dialog"));
    question.getByText(/What is in it moves to the top level/);
    await user.click(question.getByRole("button", { name: "Delete folder" }));

    await waitFor(() => expect(rows()).toContain("1 Raft in one page"));
    expect(rows()).not.toContain("1 Research");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("should get a new note, which is then on screen", async () => {
    await showProject();
    await actionsOf("Payments");
    await choose("New note");
    screen.getByRole("heading", { name: "New note in “Payments”" });
    await user.keyboard("Timeouts{Enter}");

    await waitFor(() => expect(rows()).toContain("2 Timeouts"));
  });
});

describe("a move", () => {
  it("should be made to a folder that is found by typing", async () => {
    await showProject();
    await actionsOf("Under 400 ms");
    await choose("Move to…");
    await user.keyboard("api");
    await waitFor(() =>
      expect(
        screen.getAllByRole("menuitem").map(({ textContent }) => textContent),
      ).toEqual(["Payments / API"]),
    );
    await user.keyboard("{Enter}");

    await waitFor(() =>
      expect(items.find(({ id: one }) => one === id("eb1"))!.folderId).toBe(
        id("ec2"),
      ),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("should offer a folder neither itself nor what is in it", async () => {
    await showProject();
    await actionsOf("Payments");
    await choose("Move to…");

    expect(
      screen.getAllByRole("menuitem").map(({ textContent }) => textContent),
    ).toEqual(["Research"]);
  });

  it("should go back and say why when it is refused", async () => {
    await showProject();
    failures.move_folder = "folder.name-taken";
    await actionsOf("Research");
    await choose("Move to…");
    await user.keyboard("api{Enter}");

    await main().findByRole("alert");
    await waitFor(() => expect(rows()).toContain("1 Research"));
  });

  it("should be made with the keys, from the row", async () => {
    await showProject();
    act(() => row("Home").focus());
    await user.keyboard("{End}{ArrowRight}");
    expect(document.activeElement).toBe(
      contents().getByRole("button", { name: "Drag Under 400 ms" }),
    );
    await user.keyboard("{Enter}");
    await waitFor(() =>
      expect(document.activeElement?.getAttribute("aria-label")).toMatch(
        /^Drop on/,
      ),
    );
    const target = document.activeElement!.getAttribute("aria-label")!;
    await user.keyboard("{Enter}");

    const { id: to } = folders.find(({ name }) => target.endsWith(name))!;
    await waitFor(() =>
      expect(items.find(({ id: one }) => one === id("eb1"))!.folderId).toBe(to),
    );
  });
});

it("should refuse everything that is dropped from outside", async () => {
  await enter();
  const drop = (types: string[]) => {
    const target = screen.getByRole("main");
    const event = createEvent.dragOver(target);
    const dataTransfer = { types, dropEffect: "copy" };
    Object.defineProperty(event, "dataTransfer", { value: dataTransfer });
    fireEvent(target, event);
    return [event.defaultPrevented, dataTransfer.dropEffect];
  };

  expect(drop(["Files"])).toEqual([true, "none"]);
  expect(drop(["text/uri-list", "text/plain"])).toEqual([true, "none"]);
  expect(drop(["rover-row"])).toEqual([false, "copy"]);
});
