import { EditorView } from "@codemirror/view";
import { mockIPC } from "@tauri-apps/api/mocks";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CodeEntry } from "../../ipc/types/code-entry";
import type { CodeEntryName } from "../../ipc/types/code-entry-name";
import type { CodeEntryPlace } from "../../ipc/types/code-entry-place";
import type { CodeFileChange } from "../../ipc/types/code-file-change";
import type { CodeFileForApp } from "../../ipc/types/code-file-for-app";
import type { CodeFileRead } from "../../ipc/types/code-file-read";
import type { CodeFolders } from "../../ipc/types/code-folders";
import type { CodeSearch } from "../../ipc/types/code-search";
import type { Codebase } from "../../ipc/types/codebase";
import type { CodebaseOfProject } from "../../ipc/types/codebase-of-project";
import type { FoundFiles } from "../../ipc/types/found-files";
import type { FoundLines } from "../../ipc/types/found-lines";
import type { NewCodeEntry } from "../../ipc/types/new-code-entry";
import { App } from "../start/app";

const dates = {
  createdAt: "2026-12-01T08:00:00Z",
  updatedAt: "2026-12-01T08:00:00Z",
};

const id = (last: string) => `0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8${last}`;

const workspace = {
  id: id("ea1"),
  revision: 1,
  name: "Personal",
  isPersonal: true,
  ...dates,
};

const project = {
  id: id("e01"),
  workspaceId: workspace.id,
  revision: 1,
  colour: "teal",
  details: { name: "Checkout speed", description: "" },
  ...dates,
};

/** What is linked, the folder that the person chooses next, the files by their ways, and what was saved. */
let linked: Codebase[];

let chosen: string | null;

let refusal: string | undefined;

let files: Record<string, string>;

let saved: CodeFileChange[];

/** What was opened in another app, and which one takes nothing. */
let handedOn: CodeFileForApp[];

let broken: string | undefined;

/** What went to the Trash, and what does not go there. */
let trashed: string[];

let stuck: string | undefined;

/** What was looked for, and what holds the next answer back. */
let searches: string[];

let held: Promise<void> | undefined;

/** Every place of `part` in `text`, as the core marks them. */
const marksOf = (text: string, part: string): [number, number][] =>
  [...text.toLowerCase().matchAll(new RegExp(part, "g"))].map(({ index }) => [
    index,
    index + part.length,
  ]);

const findFiles = (sought: string): FoundFiles => ({
  files: Object.keys(files)
    .filter((path) => path.toLowerCase().includes(sought))
    .map((path) => ({ path, marks: marksOf(path, sought) })),
  isCut: false,
});

const findLines = (sought: string): FoundLines => ({
  lines: Object.entries(files).flatMap(([path, text]) =>
    text.split("\n").flatMap((text, index) => {
      const marks = marksOf(text, sought);
      return marks.length
        ? [{ path, line: index + 1, at: marks[0], text, marks }]
        : [];
    }),
  ),
  isCut: false,
});

const entriesOf = (folder: string): CodeEntry[] => {
  const start = folder && `${folder}/`;
  const names = Object.keys(files)
    .filter((path) => path.startsWith(start))
    .map((path) => path.slice(start.length).split("/"));
  return [...new Set(names.map(([name]) => name))]
    .filter(Boolean)
    .map((name) => {
      const isFolder = names.some(
        (steps) => steps[0] === name && steps.length > 1,
      );
      // As the core does: a folder is in one entry with the only folder in it.
      const within = isFolder ? entriesOf(start + name) : [];
      const isAlone = within.length === 1 && within[0].isFolder;
      return {
        name: isAlone ? `${name}/${within[0].name}` : name,
        isFolder,
        isPackage: isFolder && folder.endsWith("java"),
      };
    });
};

beforeEach(() => {
  localStorage.clear();
  linked = [];
  chosen = "/Users/someone/code/shop";
  refusal = undefined;
  files = {
    "src/shop/Checkout.java": "class Checkout {}\n",
    "src/main.rs": "fn main() {}\n",
    "README.md": "# Shop\n",
  };
  saved = [];
  handedOn = [];
  broken = undefined;
  trashed = [];
  stuck = undefined;
  searches = [];
  held = undefined;
  mockIPC((command, payload) => {
    const { args } = payload as { args: unknown };
    switch (command) {
      case "list_workspaces":
        return [workspace];
      case "list_projects":
        return [project];
      case "read_last_saved":
        return { at: null };
      case "list_folders":
      case "list_items":
      case "list_recent_items":
      case "list_announcements":
      case "list_pins":
      case "list_reminders":
        return [];
      case "read_git_state":
        return null;
      case "list_codebases":
        return linked;
      case "link_codebase": {
        if (refusal) throw { kind: "user", code: refusal, message: refusal };
        if (!chosen) return null;
        const codebase = {
          id: (args as CodebaseOfProject).id,
          folder: chosen,
          createdAt: dates.createdAt,
          readsWorktrees: false,
          pullRequestsOf: null,
        };
        linked = [...linked, codebase];
        return codebase;
      }
      case "unlink_codebase":
        linked = linked.filter(
          (one) => one.id !== (args as CodebaseOfProject).id,
        );
        return null;
      case "list_code_folders":
        return (args as CodeFolders).folders.map((path) => ({
          path,
          entries: entriesOf(path),
          isCut: false,
        }));
      case "create_code_entry": {
        const { path, isFolder } = args as NewCodeEntry;
        const isThere = Object.keys(files).some(
          (one) => one === path || one.startsWith(`${path}/`),
        );
        if (isThere) throw { kind: "user", code: "code.exists", message: "" };
        files[isFolder ? `${path}/` : path] = "";
        return null;
      }
      case "rename_code_entry": {
        const { path, name } = args as CodeEntryName;
        const to = path.slice(0, path.lastIndexOf("/") + 1) + name;
        if (files[to] !== undefined)
          throw { kind: "user", code: "code.exists", message: "" };
        for (const [one, text] of Object.entries(files))
          if (one === path || one.startsWith(`${path}/`)) {
            delete files[one];
            files[to + one.slice(path.length)] = text;
          }
        return null;
      }
      case "delete_code_entry": {
        const { path } = args as CodeEntryPlace;
        if (path === stuck)
          throw { kind: "user", code: "code.no-trash", message: "" };
        for (const one of Object.keys(files))
          if (one === path || one.startsWith(`${path}/`)) delete files[one];
        trashed.push(path);
        return null;
      }
      case "find_code_files":
      case "find_code_lines": {
        const { sought } = args as CodeSearch;
        searches.push(sought);
        const found = command === "find_code_files" ? findFiles : findLines;
        return Promise.resolve(held).then(() => found(sought.toLowerCase()));
      }
      case "read_code_file": {
        const { path, known } = args as CodeFileRead;
        const text = files[path];
        return text === known ? null : { text, stamp: text, canWrite: true };
      }
      case "list_apps":
        return [
          { id: "com.jetbrains.intellij", name: "IntelliJ IDEA" },
          { id: "dev.zed.Zed", name: "Zed" },
        ];
      case "open_code_file": {
        const file = args as CodeFileForApp;
        if (file.app === broken)
          throw { kind: "user", code: "code.no-app", message: "" };
        handedOn.push(file);
        return null;
      }
      case "write_code_file": {
        const change = args as CodeFileChange;
        saved.push(change);
        files[change.path] = change.text;
        return change.text;
      }
    }
  });
});

const user = userEvent.setup();

const panel = () => within(screen.getByRole("region", { name: "Code" }));

const row = (name: string) => panel().findByRole("row", { name });

const editor = (name: string) => screen.findByRole("textbox", { name });

const tabs = () => within(screen.getByRole("navigation", { name: "Tabs" }));

/** Opens the project and its code. */
async function open() {
  const view = render(<App />);
  await user.click(await screen.findByRole("option", { name: /Checkout/ }));
  await user.click(await screen.findByRole("button", { name: "Code" }));
  return view;
}

async function link() {
  await user.click(
    await panel().findByRole("button", { name: "Link a codebase…" }),
  );
  await user.click(screen.getByRole("button", { name: "Choose folder…" }));
}

describe("code in a project", () => {
  it("should link the folder that the person chooses and show its files", async () => {
    const { container } = await open();
    await link();

    await row("src");
    expect(panel().getByRole("button", { name: "shop" })).toBeTruthy();
    expect(await row("README.md")).toBeTruthy();
    const { violations } = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(violations).toEqual([]);
  });

  it("should link nothing when the person chooses no folder, and say why one is refused", async () => {
    chosen = null;
    await open();
    await link();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(linked).toEqual([]);

    refusal = "codebase.too-wide";
    await link();

    expect((await screen.findByRole("alert")).textContent).toContain(
      "it is your home folder",
    );
  });

  it("should open a file in a tab, save what is written, and find the file again", async () => {
    await open();
    await link();
    await user.click(await row("src"));
    await user.click(await row("main.rs"));

    const editor = await screen.findByRole("textbox", { name: "main.rs" });
    expect(editor.textContent).toContain("fn main() {}");
    expect(tabs().getByRole("button", { name: "main.rs" })).toBeTruthy();
    expect((await row("main.rs")).getAttribute("aria-selected")).toBe("true");
    await user.click(editor);
    await user.paste("// new\n");
    await user.keyboard("{Meta>}s{/Meta}");

    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]).toMatchObject({
      path: "src/main.rs",
      stamp: "fn main() {}\n",
      codebase: { workspaceId: workspace.id, projectId: project.id },
    });
    expect(files["src/main.rs"]).toContain("// new\n");
    await user.click(await row("README.md"));
    await screen.findByRole("textbox", { name: "README.md" });
    await user.click(tabs().getByRole("button", { name: "main.rs" }));
    expect(
      (await screen.findByRole("textbox", { name: "main.rs" })).textContent,
    ).toContain("// new");
  });

  it("should show folders with nothing but a folder in them in one row, until a file is put between them", async () => {
    files = {
      "app/java/com/acme/shop/Checkout.java": "",
      "app/java/com/acme/shop/Price.java": "",
      "app/java/module-info.java": "",
      "docs/api/index.md": "",
    };
    await open();
    await link();
    await row("docs/api");
    await user.click(await row("app/java"));
    await user.click(await row("com.acme.shop"));
    await row("Checkout.java");

    files["app/java/com/acme/Main.java"] = "";
    // The panel reads the folders again every two seconds.
    await panel().findByRole("row", { name: "com.acme" }, { timeout: 4000 });

    expect(await row("shop")).toBeTruthy();
    expect(await row("Main.java")).toBeTruthy();
    expect(await row("Checkout.java")).toBeTruthy();
    await user.click(await row("com.acme"));
    await waitFor(() =>
      expect(panel().queryByRole("row", { name: "shop" })).toBeNull(),
    );
    await user.keyboard("{ArrowRight}");
    expect(await row("Checkout.java")).toBeTruthy();
  });

  it("should create a file where the person presses with the right button, and open it to write in", async () => {
    await open();
    await link();
    const press = async (target: Element) => {
      await user.pointer({ keys: "[MouseRight]", target });
      return within(await screen.findByRole("menu"));
    };
    const create = (name: string) => user.keyboard(`${name}{Enter}`);

    const ofFolder = await press(await row("src"));
    await user.click(ofFolder.getByRole("menuitem", { name: "New file…" }));
    await screen.findByRole("dialog", { name: "New file in “src”" });
    await create("main.rs");
    expect(await screen.findByText(/of that name is there/)).toBeTruthy();
    await user.clear(screen.getByRole("textbox", { name: "Name" }));
    await create("../secret");
    expect(await screen.findByText(/are no names/)).toBeTruthy();
    await user.clear(screen.getByRole("textbox", { name: "Name" }));
    await create("util/price.rs");

    await tabs().findByRole("button", { name: "price.rs" });
    expect(files["src/util/price.rs"]).toBe("");
    expect(await row("price.rs")).toBeTruthy();
    await waitFor(() =>
      expect(document.activeElement?.className).toContain("cm-content"),
    );

    const ofFile = await press(await row("main.rs"));
    await user.click(ofFile.getByRole("menuitem", { name: "New folder…" }));
    await screen.findByRole("dialog", { name: "New folder in “src”" });
    await create("empty");
    expect(await row("empty")).toBeTruthy();
    expect(files).toHaveProperty(["src/empty/"]);

    const ofSpace = await press(
      panel().getByRole("treegrid", { name: "Files of shop" }),
    );
    await user.click(ofSpace.getByRole("menuitem", { name: "New file…" }));
    await screen.findByRole("dialog", { name: "New file in “shop”" });
    await user.keyboard("{Escape}");
  });

  it("should create something with the keys and from the panel's button too", async () => {
    await open();
    await link();
    await user.click(await row("README.md"));
    await user.click(await row("src"));
    await user.keyboard("{Shift>}{F10}{/Shift}");
    await user.click(
      await screen.findByRole("menuitem", { name: "New file…" }),
    );
    await screen.findByRole("dialog", { name: "New file in “src”" });
    await user.keyboard("{Escape}");
    // The row gets the focus back a moment later, which would close a menu that was opened in between.
    await waitFor(async () =>
      expect(document.activeElement).toBe(await row("src")),
    );

    await user.click(
      panel().getByRole("button", { name: "New file or folder" }),
    );
    await user.click(
      await screen.findByRole("menuitem", { name: "New file…" }),
    );
    await user.keyboard("notes.md{Enter}");
    await tabs().findByRole("button", { name: "notes.md" });
    expect(files["notes.md"]).toBe("");
  });

  it("should rename a file with what is typed in it, and a folder with the tabs of its files", async () => {
    await open();
    await link();
    await user.click(await row("src"));
    await user.click(await row("main.rs"));
    await user.click(await editor("main.rs"));
    await user.keyboard("// mine");
    await user.pointer({ keys: "[MouseRight]", target: await row("main.rs") });
    await user.click(await screen.findByRole("menuitem", { name: "Rename…" }));
    await screen.findByRole("dialog", { name: "Rename “main.rs”" });
    const name = screen.getByRole("textbox", { name: "Name" });
    await user.clear(name);
    await user.type(name, "a/b{Enter}");
    expect(await screen.findByText("A name has no slash.")).toBeTruthy();
    await user.clear(name);
    await user.type(name, "app.rs{Enter}");

    await tabs().findByRole("button", { name: "app.rs" });
    expect(tabs().queryByRole("button", { name: "main.rs" })).toBeNull();
    expect(files["src/main.rs"]).toBeUndefined();
    expect(files["src/app.rs"]).toContain("// mine");
    await waitFor(async () =>
      expect((await editor("app.rs")).textContent).toContain("// mine"),
    );
    await waitFor(async () =>
      expect(document.activeElement).toBe(await row("app.rs")),
    );

    await user.click(await row("src"));
    await user.keyboard("{Shift>}{F6}{/Shift}");
    await screen.findByRole("dialog", { name: "Rename “src”" });
    const folder = screen.getByRole("textbox", { name: "Name" });
    await user.clear(folder);
    await user.type(folder, "lib{Enter}");
    await row("lib");
    expect(files["lib/app.rs"]).toContain("// mine");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await user.click(await row("README.md"));
    await user.click(tabs().getByRole("button", { name: "app.rs" }));
    expect((await editor("app.rs")).textContent).toContain("// mine");
  });

  it.each(["{Backspace}", "{Delete}", "{Meta>}{Backspace}{/Meta}"])(
    "should move a file to the Trash with %s after a question, and go on with the next row",
    async (keys) => {
      await open();
      await link();
      await user.click(await row("src"));
      await user.click(await row("main.rs"));
      await editor("main.rs");
      (await row("main.rs")).focus();
      await user.keyboard(keys);
      await screen.findByRole("dialog", {
        name: "Move “main.rs” to the Trash?",
      });
      expect(trashed).toEqual([]);
      await user.keyboard("{Escape}");
      expect(trashed).toEqual([]);
      await waitFor(async () =>
        expect(document.activeElement).toBe(await row("main.rs")),
      );
      await user.keyboard(keys);
      await screen.findByRole("dialog");
      await user.keyboard("{Enter}");
      await waitFor(() => expect(trashed).toEqual(["src/main.rs"]));
      await waitFor(() =>
        expect(tabs().queryByRole("button", { name: "main.rs" })).toBeNull(),
      );
      await waitFor(async () =>
        expect(document.activeElement).toBe(await row("README.md")),
      );
      expect(saved).toEqual([]);
      // The step back is to Home, where the person was before the project, and not to the file.
      await user.keyboard("{Meta>}[BracketLeft]{/Meta}");
      await screen.findByRole("option", { name: /Checkout/ });
    },
  );

  it("should select several rows with ⌘, ⇧ and the arrows, and delete them at once", async () => {
    files["src/other.rs"] = "";
    await open();
    await link();
    await user.click(await row("src"));
    const selected = () =>
      panel()
        .getAllByRole("row", { selected: true })
        .map((row) => row.textContent);
    await user.click(await row("main.rs"));
    await user.keyboard("{Shift>}");
    await user.click(await row("README.md"));
    await user.keyboard("{/Shift}");
    expect(selected()).toEqual(["main.rs", "other.rs", "README.md"]);
    // Nothing else came on screen, and nothing was opened.
    expect(tabs().queryByRole("button", { name: "README.md" })).toBeNull();

    await user.click(await row("main.rs"));
    await user.keyboard("{Shift>}{ArrowDown}{/Shift}");
    expect(selected()).toEqual(["main.rs", "other.rs"]);
    await user.pointer({ keys: "[MouseRight]", target: await row("other.rs") });
    const menu = within(await screen.findByRole("menu"));
    expect(menu.queryByRole("menuitem", { name: "Rename…" })).toBeNull();
    stuck = "src/other.rs";
    await user.click(menu.getByRole("menuitem", { name: "Delete 2 items…" }));
    await screen.findByRole("dialog", { name: "Move 2 items to the Trash?" });
    await user.click(screen.getByRole("button", { name: "Move to Trash" }));
    expect(await screen.findByText(/still there/)).toBeTruthy();
    await screen.findByRole("dialog", {
      name: "Move “other.rs” to the Trash?",
    });
    expect(trashed).toEqual(["src/main.rs"]);
    stuck = undefined;
    await user.click(screen.getByRole("button", { name: "Move to Trash" }));
    await waitFor(() => expect(trashed).toHaveLength(2));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("should add a row to the selection and take it out again with ⌘ on a Mac", async () => {
    const platform = vi.spyOn(navigator, "platform", "get");
    platform.mockReturnValue("MacIntel");
    await open();
    await link();
    await user.click(await row("src"));
    await user.click(await row("main.rs"));
    await user.keyboard("{Meta>}");
    await user.click(await row("README.md"));
    await user.click(await row("src"));
    await user.click(await row("src"));
    await user.keyboard("{/Meta}{Backspace}");
    const dialog = await screen.findByRole("dialog", {
      name: "Move 2 items to the Trash?",
    });
    expect(
      within(dialog)
        .getAllByRole("listitem")
        .map((one) => one.textContent),
    ).toEqual(["src/main.rs", "README.md"]);
    platform.mockRestore();
  });

  it("should leave a file where it is while what is typed in it cannot be saved", async () => {
    await open();
    await link();
    await user.click(await row("README.md"));
    await user.click(await editor("README.md"));
    await user.paste("mine ");
    files["README.md"] = "theirs";
    window.dispatchEvent(new Event("focus"));
    await screen.findByRole("button", { name: "Take the file’s" });
    (await row("README.md")).focus();
    await user.keyboard("{Delete}");
    await user.click(
      await screen.findByRole("button", { name: "Move to Trash" }),
    );
    expect(await screen.findByText(/could not be saved/)).toBeTruthy();
    expect(trashed).toEqual([]);
  });

  it("should take a folder once, not also the files in it that are selected with it", async () => {
    await open();
    await link();
    await user.click(await row("src"));
    await user.keyboard("{Shift>}{ArrowDown}{ArrowDown}{/Shift}{Backspace}");
    await screen.findByRole("dialog", { name: "Move “src” to the Trash?" });
    await user.click(screen.getByRole("button", { name: "Move to Trash" }));
    await waitFor(() => expect(trashed).toEqual(["src"]));
  });

  it("should ask which text stays when another program writes in the file too", async () => {
    await open();
    await link();
    await user.click(await row("README.md"));
    await user.click(await screen.findByRole("textbox", { name: "README.md" }));
    await user.paste("mine ");
    files["README.md"] = "theirs";
    window.dispatchEvent(new Event("focus"));

    await user.click(
      await screen.findByRole("button", { name: "Take the file’s" }),
    );

    await waitFor(() =>
      expect(
        screen.getByRole("textbox", { name: "README.md" }).textContent,
      ).toContain("theirs"),
    );
    expect(files["README.md"]).toBe("theirs");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("should take turns with the contents at the left", async () => {
    await open();
    expect(screen.queryByRole("region", { name: "Contents" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Contents" }));

    expect(screen.getByRole("region", { name: "Contents" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Code" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Contents" }));
    expect(screen.queryByRole("region", { name: "Contents" })).toBeNull();
  });

  it("should name the codebase of a file on its tab once there are several, and above the file always", async () => {
    await open();
    await link();
    await user.click(await row("README.md"));
    await screen.findByRole("textbox", { name: "README.md" });
    const path = () =>
      screen.getByRole("group", { name: "Path of the file" }).textContent;
    const wayBelow = () => screen.getByRole("contentinfo").textContent;
    expect(tabs().getByRole("button", { name: "README.md" })).toBeTruthy();
    expect(path()).toBe("shop›README.md");

    chosen = "/Users/someone/code/api";
    await user.click(panel().getByRole("button", { name: "shop" }));
    await user.click(
      screen.getByRole("menuitem", { name: "Link a codebase…" }),
    );
    await user.click(screen.getByRole("button", { name: "Choose folder…" }));
    await panel().findByRole("button", { name: "api" });

    // The file stays on screen while the panel shows the other codebase.
    expect(path()).toBe("shop›README.md");
    expect(wayBelow()).toContain("shop›README.md");
    await user.click(await row("src"));
    await user.click(await row("main.rs"));
    await tabs().findByRole("button", { name: "main.rs · api" });
    expect(path()).toBe("api›src›main.rs");
    await user.click(tabs().getByRole("button", { name: "README.md · shop" }));
    expect(path()).toBe("shop›README.md");
    expect(
      tabs().getByRole("button", { name: "Close README.md · shop" }),
    ).toBeTruthy();

    // The panel follows the file that takes the place of a closed one, and of no other.
    await panel().findByRole("button", { name: "shop" });
    await user.click(tabs().getByRole("button", { name: "main.rs · api" }));
    await panel().findByRole("button", { name: "api" });
    await user.click(
      tabs().getByRole("button", { name: "Close main.rs · api" }),
    );
    await panel().findByRole("button", { name: "shop" });
    expect(path()).toBe("shop›README.md");
    expect((await row("README.md")).getAttribute("aria-selected")).toBe("true");
  });

  it("should name the file of each side above it, and open the codebase of the side in use", async () => {
    await open();
    await link();
    await user.click(await row("README.md"));
    await screen.findByRole("textbox", { name: "README.md" });
    chosen = "/Users/someone/code/api";
    await user.click(panel().getByRole("button", { name: "shop" }));
    await user.click(
      screen.getByRole("menuitem", { name: "Link a codebase…" }),
    );
    await user.click(screen.getByRole("button", { name: "Choose folder…" }));
    await panel().findByRole("button", { name: "api" });
    await user.click(await row("src"));
    await user.click(await row("main.rs"));
    await user.pointer({
      keys: "[MouseRight]",
      target: await tabs().findByRole("button", { name: "main.rs · api" }),
    });
    await user.click(
      await screen.findByRole("menuitem", { name: "Split and move right" }),
    );

    await waitFor(() =>
      expect(
        screen
          .getAllByRole("group", { name: "Path of the file" })
          .map(({ textContent }) => textContent),
      ).toEqual(["shop›README.md", "api›src›main.rs"]),
    );
    expect(panel().getByRole("button", { name: "api" })).toBeTruthy();
    await user.click(screen.getByRole("textbox", { name: "README.md" }));
    await panel().findByRole("button", { name: "shop" });
    expect(screen.getByRole("contentinfo").textContent).toContain(
      "shop›README.md",
    );
  });

  it("should unlink a codebase with its tabs, and leave its files", async () => {
    await open();
    await link();
    await user.click(await row("README.md"));
    await screen.findByRole("textbox", { name: "README.md" });

    await user.click(panel().getByRole("button", { name: "shop" }));
    await user.click(screen.getByRole("menuitem", { name: "Unlink “shop”…" }));
    await user.click(screen.getByRole("button", { name: "Unlink codebase" }));

    await panel().findByRole("button", { name: "Link a codebase…" });
    expect(tabs().queryByRole("button", { name: "README.md" })).toBeNull();
    expect(Object.keys(files)).toHaveLength(3);
  });
});

describe("a file in another app", () => {
  const menu = () => user.click(screen.getByRole("button", { name: "More" }));
  const press = async (name: string) =>
    user.click(await screen.findByRole("menuitem", { name }));

  it("should be saved and opened at the line of the cursor, in the app that was chosen last too", async () => {
    files["src/main.rs"] = "// one\nfn total() {}\n";
    await open();
    await link();
    await user.keyboard("{Shift>}{Meta>}f{/Meta}{/Shift}total{Enter}");
    const editor = await screen.findByRole("textbox", { name: "main.rs" });
    const view = EditorView.findFromDOM(editor)!;
    view.dispatch({ changes: { from: 0, insert: "// new\n" } });
    await screen.findByRole("button", { name: "More" });
    await menu();
    expect(screen.queryByRole("menuitem", { name: /^Open in/ })).toBeNull();
    await press("Open with");
    await press("Zed");

    await waitFor(() => expect(handedOn).toHaveLength(1));
    const file = { path: "src/main.rs", line: 3 };
    expect(handedOn[0]).toMatchObject({ ...file, app: "dev.zed.Zed" });
    expect(saved.at(-1)?.text).toBe("// new\n// one\nfn total() {}\n");

    await menu();
    await press("Open in Zed");
    await waitFor(() => expect(handedOn).toHaveLength(2));

    broken = "dev.zed.Zed";
    await menu();
    await press("Open in Zed");
    expect((await screen.findByRole("alert")).textContent).toContain(
      "This app did not open the file.",
    );
  });
});

describe("the search in code", () => {
  const dialog = () => within(screen.getByRole("dialog"));
  const field = () => dialog().getByRole<HTMLInputElement>("combobox");
  const chosen = () => dialog().findByRole("option", { selected: true });
  /** What is selected in an editor, with the number of its line. */
  const selected = (element: HTMLElement) => {
    const { state } = EditorView.findFromDOM(element)!;
    const { from, to } = state.selection.main;
    return [state.doc.lineAt(from).number, state.sliceDoc(from, to)];
  };

  it("should open a file by its name with the keys alone", async () => {
    await open();
    await link();
    await row("README.md");
    await user.keyboard("{Shift>}{Meta>}o{/Meta}{/Shift}");
    expect(document.activeElement).toBe(field());
    await user.keyboard("m");
    await waitFor(() =>
      expect(dialog().getAllByRole("option")).toHaveLength(2),
    );

    expect((await chosen()).textContent).toBe("main.rssrc");
    expect((await chosen()).querySelector("mark")?.textContent).toBe("m");
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect((await chosen()).textContent).toBe("README.md");
    expect(field().getAttribute("aria-activedescendant")).toBe(
      (await chosen()).id,
    );
    await user.keyboard("{ArrowUp}{Enter}");

    const file = await editor("main.rs");
    await waitFor(() => expect(document.activeElement).toBe(file));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(tabs().getByRole("button", { name: "main.rs" })).toBeTruthy();
  });

  it("should find a text, show the lines around it, and open the file there", async () => {
    files["src/main.rs"] = "// one\nfn total() {}\n// a total\n";
    const { baseElement } = await open();
    await link();
    await row("README.md");
    await user.click(
      panel().getByRole("button", { name: "Find text in the code" }),
    );
    await user.keyboard("total");
    await waitFor(() =>
      expect(dialog().getAllByRole("option")).toHaveLength(2),
    );
    await user.keyboard("{ArrowDown}");

    const preview = within(dialog().getByRole("region", { name: "Preview" }));
    expect(preview.getByRole("heading").textContent).toBe("src/main.rs");
    expect((await preview.findByLabelText("main.rs")).textContent).toContain(
      "fn total() {}",
    );
    expect(dialog().getByRole("status").textContent).toBe("2 lines");
    const { violations } = await axe.run(baseElement, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(violations).toEqual([]);
    await user.keyboard("{Enter}");
    expect(selected(await editor("main.rs"))).toEqual([3, "total"]);

    // What was typed last is there again, and leads to another place in the open file.
    await user.keyboard("{Shift>}{Meta>}f{/Meta}{/Shift}");
    expect(field().value).toBe("total");
    await user.click((await dialog().findAllByRole("option"))[0]);
    expect(selected(await editor("main.rs"))).toEqual([2, "total"]);
  });

  it("should be left with ⌘[ for the line before, and come back with ⌘], without indenting anything", async () => {
    const text = "// one\nfn total() {}\n// a total\n";
    files["src/main.rs"] = text;
    await open();
    await link();
    await row("README.md");
    const find = async (index: number) => {
      await user.keyboard("{Shift>}{Meta>}f{/Meta}{/Shift}");
      await user.clear(field());
      await user.keyboard("total");
      await waitFor(() =>
        expect(dialog().getAllByRole("option")).toHaveLength(2),
      );
      await user.click(dialog().getAllByRole("option")[index]);
    };
    const line = async () => selected(await editor("main.rs"))[0];
    await find(1);
    expect(await line()).toBe(3);
    await find(0);
    expect(await line()).toBe(2);

    await user.keyboard("{Meta>}[BracketLeft]{/Meta}");
    expect(await line()).toBe(3);
    await user.keyboard("{Meta>}[BracketRight]{/Meta}");
    expect(await line()).toBe(2);
    // A file that was closed opens where the cursor was.
    await user.click(tabs().getByRole("button", { name: "Close main.rs" }));
    await waitFor(() =>
      expect(screen.queryByRole("textbox", { name: "main.rs" })).toBeNull(),
    );
    await user.keyboard("{Meta>}[BracketLeft]{/Meta}");
    await waitFor(async () => expect(await line()).toBe(2));
    expect(saved).toEqual([]);
    expect(files["src/main.rs"]).toBe(text);
  });

  it("should look only for the last of what is typed, and open it even when Return comes first", async () => {
    await open();
    await link();
    await row("README.md");
    let release = () => {};
    held = new Promise((resolve) => (release = resolve));
    await user.keyboard("{Shift>}{Meta>}o{/Meta}{/Shift}readme{Enter}");
    expect(searches).toEqual(["r"]);
    release();

    await editor("README.md");
    expect(searches).toEqual(["r", "readme"]);
  });

  it("should say that nothing was found, go to the other kind by its key, and draw signs that nobody sees", async () => {
    files["src/main.rs"] = "let a = 1; // \u202e admin\n";
    await open();
    await link();
    await row("README.md");
    await user.keyboard("{Shift>}{Meta>}o{/Meta}{/Shift}admin");
    await dialog().findByText("No file has that name.");
    await user.keyboard("{Shift>}{Meta>}f{/Meta}{/Shift}");

    expect((await chosen()).textContent).toContain("// • admin");
    expect(document.activeElement).toBe(field());
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("should show where code is linked when there is none, and do nothing on Home", async () => {
    render(<App />);
    await screen.findByRole("option", { name: /Checkout/ });
    await user.keyboard("{Shift>}{Meta>}f{/Meta}{/Shift}");
    expect(screen.queryByRole("region", { name: "Code" })).toBeNull();
    await user.click(screen.getByRole("option", { name: /Checkout/ }));
    await screen.findByRole("button", { name: "Code" });
    await user.keyboard("{Shift>}{Meta>}f{/Meta}{/Shift}");

    await panel().findByRole("button", { name: "Link a codebase…" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
