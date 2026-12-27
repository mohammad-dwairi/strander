import { mockIPC } from "@tauri-apps/api/mocks";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { beforeEach, describe, expect, it } from "vitest";
import type { Codebase } from "../ipc/types/Codebase";
import type { CodebaseOfProject } from "../ipc/types/CodebaseOfProject";
import type { CodeEntry } from "../ipc/types/CodeEntry";
import type { CodeFileChange } from "../ipc/types/CodeFileChange";
import type { CodeFileRead } from "../ipc/types/CodeFileRead";
import type { CodeFolders } from "../ipc/types/CodeFolders";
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

/** What is linked, the folder that the person chooses next, the files by their ways, and what was saved. */
let linked: Codebase[];
let chosen: string | null;
let refusal: string | undefined;
let files: Record<string, string>;
let saved: CodeFileChange[];

const entriesOf = (folder: string): CodeEntry[] => {
  const start = folder && `${folder}/`;
  const names = Object.keys(files)
    .filter((path) => path.startsWith(start))
    .map((path) => path.slice(start.length).split("/"));
  return [...new Set(names.map(([name]) => name))].map((name) => {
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
      case "read_code_file": {
        const { path, known } = args as CodeFileRead;
        const text = files[path];
        return text === known ? null : { text, stamp: text, canWrite: true };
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
