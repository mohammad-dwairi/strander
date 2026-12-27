import { mockIPC } from "@tauri-apps/api/mocks";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import type { CodeFilePlaces } from "../ipc/types/CodeFilePlaces";
import type { CodeFileRead } from "../ipc/types/CodeFileRead";
import type { ItemChange } from "../ipc/types/ItemChange";
import { App } from "./App";

// Nothing is laid out here, so nothing is at the pointer. The editor asks for it.
document.elementFromPoint = () => null;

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
const codebase = {
  id: id("ee0"),
  folder: "/Users/someone/code/shop",
  createdAt: dates.createdAt,
  readsWorktrees: false,
  pullRequestsOf: null,
};
const item = {
  id: id("e11"),
  projectId: project.id,
  folderId: null,
  place: 1,
  revision: 1,
  ...dates,
};
const PRICE = "src/my shop/Price.java";

/** What the document says, the files that are there, and what was saved. */
let text: string;
let files: string[];
let saved: ItemChange[];

beforeEach(() => {
  localStorage.clear();
  text = "";
  files = [PRICE, "README.md"];
  saved = [];
  mockIPC((command, payload) => {
    const { args } = payload as { args: unknown };
    switch (command) {
      case "list_workspaces":
        return [workspace];
      case "list_projects":
        return [project];
      case "read_last_saved":
        return { at: null };
      case "list_items":
        return [{ ...item, kind: "document", title: "Prices", linked: [] }];
      case "list_folders":
      case "list_recent_items":
      case "list_announcements":
      case "list_pins":
      case "list_reminders":
      case "list_apps":
        return [];
      case "read_git_state":
        return null;
      case "list_codebases":
        return [codebase];
      case "read_item":
        return {
          ...item,
          format: [],
          details: {
            title: "Prices",
            content: { kind: "document", text, screens: "headings" },
          },
        };
      case "change_item": {
        const change = args as ItemChange;
        saved.push(change);
        return { ...item, format: [], revision: 2, details: change.details };
      }
      case "check_code_files":
        return (args as CodeFilePlaces).paths.map((path) =>
          files.includes(path),
        );
      case "find_code_files":
        return {
          files: files.map((path) => ({ path, marks: [] })),
          isCut: false,
        };
      case "read_code_file": {
        const { path } = args as CodeFileRead;
        return { text: `// ${path}\n`, stamp: "1", canWrite: true };
      }
    }
  });
});

const user = userEvent.setup();

async function open() {
  render(<App />);
  await user.click(await screen.findByRole("option", { name: /Checkout/ }));
  await user.click(
    (await screen.findAllByText("Prices")).find((one) =>
      one.closest("[role=row]"),
    )!,
  );
  return screen.findByRole("textbox", { name: "Text" });
}
const pressable = (area: HTMLElement) =>
  area.querySelector<HTMLElement>("[data-file]");
/** A press as the editor hears it. */
function press(element: HTMLElement) {
  fireEvent.mouseDown(element);
  fireEvent.mouseUp(element);
  fireEvent.click(element);
}

describe("a link to a file of the code", () => {
  it("should open the file when it is pressed, and change nothing", async () => {
    text = "See [the price](strander://code/shop/src/my%20shop/Price.java).";
    const area = await open();
    await waitFor(() => expect(pressable(area)).toBeTruthy());
    expect(area.textContent).toBe(
      "See the price (shop/src/my shop/Price.java).",
    );

    press(pressable(area)!);

    const file = await screen.findByRole("textbox", { name: "Price.java" });
    expect(file.textContent).toContain(`// ${PRICE}`);
    expect(saved).toEqual([]);
  });

  it("should say that the file is gone, or that the code is not linked, and open nothing", async () => {
    text =
      "[Old.java](strander://code/shop/src/Old.java) and [a.rs](strander://code/other/a.rs)";
    const area = await open();

    await waitFor(() =>
      expect(area.textContent).toBe(
        "Old.java (the file is gone) and a.rs (other is not linked to this project)",
      ),
    );
    expect(pressable(area)).toBeNull();
  });

  it("should be pressed in a table too, which is drawn", async () => {
    text =
      "| Where |\n| - |\n| [Price.java](strander://code/shop/src/my%20shop/Price.java) |";
    await open();

    const table = await screen.findByRole("table");
    await user.click(
      await within(table).findByRole("button", { name: "Price.java" }),
    );

    await screen.findByRole("textbox", { name: "Price.java" });
  });

  it("should be made by choosing a file in the menu of what can be added", async () => {
    const area = await open();
    await user.click(area);
    await user.keyboard("/link");
    await user.click(
      await screen.findByRole("option", { name: "Link to a file" }),
    );
    const dialog = await screen.findByRole("dialog", {
      name: "Link to a file",
    });
    await user.keyboard("price");
    await user.click(
      await within(dialog).findByRole("menuitem", { name: /Price/ }),
    );

    await waitFor(() =>
      expect(saved.at(-1)?.details.content).toMatchObject({
        text: "[Price.java](strander://code/shop/src/my%20shop/Price.java)",
      }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() =>
      expect(pressable(area)?.textContent).toBe("Price.java"),
    );
  });
});
