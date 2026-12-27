import { mockIPC } from "@tauri-apps/api/mocks";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { beforeEach, describe, expect, it } from "vitest";
import type { Branch } from "../ipc/types/Branch";
import type { CodeFileRead } from "../ipc/types/CodeFileRead";
import type { CodeFolders } from "../ipc/types/CodeFolders";
import type { CommittedFile } from "../ipc/types/CommittedFile";
import type { GitState } from "../ipc/types/GitState";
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
const codebase = {
  id: id("ee0"),
  folder: "/Users/someone/shop",
  createdAt: dates.createdAt,
};

const entry = (name: string) => ({ name, isFolder: false, isPackage: false });
const folders: Record<string, ReturnType<typeof entry>[]> = {
  "": [
    { ...entry("dist"), isFolder: true },
    { ...entry("src"), isFolder: true },
    entry("README.md"),
  ],
  dist: [entry("main.js")],
  src: [entry("main.rs"), entry("cart.rs")],
};

/** What the core says next, how it fails at what, and what it was asked to do. */
let state: GitState | null;
let branches: Branch[];
let failing: Record<string, { code: string; details?: unknown }>;
let asked: [command: string, args: Record<string, unknown>][];

const committing = [
  "commit_files",
  "rollback_files",
  "switch_branch",
  "create_branch",
  "fetch_commits",
  "pull_commits",
  "push_commits",
];

beforeEach(() => {
  localStorage.clear();
  state = {
    head: "1f3a5b7c9d",
    branch: "main",
    upstream: "origin/main",
    ahead: 2,
    behind: 0,
    changes: [
      { path: "old.rs", kind: "removed" },
      { path: "src/cart.rs", kind: "untracked" },
      { path: "src/main.rs", kind: "modified" },
    ],
    isCut: false,
    ignored: ["dist"],
    isHalfDone: false,
  };
  branches = [
    { name: "main", isRemote: false },
    { name: "faster", isRemote: false },
    { name: "origin/other", isRemote: true },
  ];
  failing = {};
  asked = [];
  mockIPC((command, payload) => {
    const { args } = payload as { args: unknown };
    if (failing[command])
      throw { kind: "user", message: "It failed.", ...failing[command] };
    if (committing.includes(command)) {
      asked.push([command, args as Record<string, unknown>]);
      if (command === "commit_files") state = { ...state!, changes: [] };
      return null;
    }
    switch (command) {
      case "list_workspaces":
        return [workspace];
      case "list_projects":
        return [project];
      case "read_last_saved":
        return { at: null };
      case "list_codebases":
        return [codebase];
      case "list_code_folders":
        return (args as CodeFolders).folders.map((path) => ({
          path,
          entries: folders[path] ?? [],
          isCut: false,
        }));
      case "read_code_file": {
        const { known } = args as CodeFileRead;
        const text = "fn main() {\n  ask();\n}\n";
        return known === text ? null : { text, stamp: text, canWrite: true };
      }
      case "read_git_state":
        return state;
      case "read_committed_file":
        return (args as CommittedFile).path === "src/cart.rs"
          ? null
          : "fn main() {\n}\n";
      case "list_branches":
        return branches;
      case "watch_agents":
        return new Promise(() => {});
      default:
        return [];
    }
  });
});

const user = userEvent.setup();
const panel = (name: string) => within(screen.getByRole("region", { name }));
const button = (name: string | RegExp) => screen.findByRole("button", { name });

async function open(name: "Code" | "Commit") {
  const view = render(<App />);
  await user.click(await screen.findByRole("option", { name: /Checkout/ }));
  await user.click(await button(name));
  return view;
}

describe("Git in a codebase", () => {
  it("should colour what was changed and count it", async () => {
    await open("Code");

    const counts = await button(/1 added/);
    expect(counts.textContent).toBe("1 added1 modified1 deleted");
    const name = panel("Code").getByText("src");
    expect(name.dataset.change).toBe("modified");
    expect(panel("Code").getByText("README.md").dataset.change).toBeUndefined();
    await user.click(panel("Code").getByText("dist"));
    await user.click(await panel("Code").findByText("main.js"));
    await screen.findByRole("article", { name: "main.js" });
    // In the tree and in its tab.
    const names = screen.getAllByText("main.js");
    expect(
      names.filter(({ dataset }) => dataset.change === "ignored"),
    ).toHaveLength(2);
    expect(panel("Code").getByText("dist").dataset.change).toBe("ignored");

    await user.click(counts);
    expect(await screen.findByRole("region", { name: "Commit" })).toBeTruthy();
  });

  it("should show nothing of Git in a codebase without it", async () => {
    state = null;
    await open("Code");
    await panel("Code").findByRole("row", { name: "src" });

    expect(screen.queryByRole("button", { name: "Commit" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Branch/ })).toBeNull();
  });

  it("should commit the chosen files with the message, and leave new ones out until they are chosen", async () => {
    const { container } = await open("Commit");
    const commit = await panel("Commit").findByRole("button", {
      name: "Commit",
    });
    expect((commit as HTMLButtonElement).disabled).toBe(true);
    const { violations } = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(violations).toEqual([]);

    await user.click(
      screen.getByRole("checkbox", { name: "Commit src/cart.rs" }),
    );
    await user.click(screen.getByRole("checkbox", { name: "Commit old.rs" }));
    await user.type(
      screen.getByRole("textbox", { name: "Commit message" }),
      "Ask once",
    );
    await user.keyboard("{Meta>}{Enter}{/Meta}");

    await screen.findByText("No uncommitted changes.");
    expect(asked).toEqual([
      [
        "commit_files",
        {
          codebase: {
            workspaceId: workspace.id,
            projectId: project.id,
            id: codebase.id,
          },
          message: "Ask once",
          paths: ["src/cart.rs", "src/main.rs"],
        },
      ],
    ]);
    const message = screen.getByRole<HTMLTextAreaElement>("textbox", {
      name: "Commit message",
    });
    expect(message.value).toBe("");
  });

  it("should push after the commit, and say why that failed", async () => {
    failing.push_commits = { code: "git.behind" };
    await open("Commit");
    await user.type(
      await screen.findByRole("textbox", { name: "Commit message" }),
      "Ask once",
    );
    await user.click(await button("Commit and push"));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Pull first",
    );
    expect(asked.map(([command]) => command)).toEqual(["commit_files"]);
    await user.click(await button("Dismiss"));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("should keep the message and show what a hook said when it refuses the commit", async () => {
    failing.commit_files = {
      code: "git.refused",
      details: { said: "<b>no tabs</b>" },
    };
    await open("Commit");
    const message = await screen.findByRole<HTMLTextAreaElement>("textbox", {
      name: "Commit message",
    });
    await user.type(message, "Tabs");
    await user.click(panel("Commit").getByRole("button", { name: "Commit" }));

    expect((await screen.findByLabelText("What Git said")).textContent).toBe(
      "<b>no tabs</b>",
    );
    expect(message.value).toBe("Tabs");
  });

  it("should choose a file with the space bar and show what changed in it with Return", async () => {
    await open("Commit");
    const box = await screen.findByRole<HTMLInputElement>("checkbox", {
      name: "Commit src/main.rs",
    });
    const row = panel("Commit").getByRole("row", { name: "src/main.rs" });
    await user.click(
      screen.getByRole("checkbox", { name: "Commit all: Changes" }),
    );
    expect(box.checked).toBe(false);
    await user.click(panel("Commit").getByText("old.rs"));
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(row);
    await user.keyboard(" ");
    expect(box.checked).toBe(true);
    await user.keyboard("{Enter}");

    const page = await screen.findByRole("article", {
      name: "Changes in main.rs",
    });
    await waitFor(() => expect(page.textContent).toContain("ask();"));
    const sides = within(page).getAllByRole("textbox");
    expect(sides.map((side) => side.getAttribute("aria-label"))).toEqual([
      "main.rs, HEAD",
      "main.rs, working tree",
    ]);
    expect(sides[0].textContent).not.toContain("ask();");
    await user.click(await button("Open the file"));
    expect(
      await screen.findByRole("article", { name: "main.rs" }),
    ).toBeTruthy();
    await waitFor(() =>
      expect(
        document.querySelector("[data-change=added].cm-change"),
      ).toBeTruthy(),
    );
  });

  it("should have the files below their group, which can be folded", async () => {
    await open("Commit");
    const rows = () =>
      panel("Commit")
        .getAllByRole("row")
        .map((row) => [
          row.getAttribute("aria-label"),
          row.getAttribute("aria-level"),
        ]);
    await panel("Commit").findByRole("row", { name: "Changes" });
    expect(rows()).toEqual([
      ["Changes", "1"],
      ["old.rs", "2"],
      ["src/main.rs", "2"],
      ["Unversioned Files", "1"],
      ["src/cart.rs", "2"],
    ]);
    await user.click(await button("Collapse all"));
    expect(rows()).toHaveLength(2);
    await user.click(await button("Expand all"));
    expect(rows()).toHaveLength(5);
  });

  it("should roll back what is selected, but no unversioned file, once the person has confirmed it", async () => {
    await open("Commit");
    const rollback = await screen.findByRole<HTMLButtonElement>("button", {
      name: "Rollback…",
    });
    expect(rollback.disabled).toBe(true);
    await user.click(panel("Commit").getByText("cart.rs"));
    expect(rollback.disabled).toBe(true);
    await user.keyboard("{Control>}a{/Control}{Alt>}{Meta>}z{/Meta}{/Alt}");

    const dialog = within(await screen.findByRole("dialog"));
    expect(
      dialog.getAllByRole("listitem").map((item) => item.textContent),
    ).toEqual(["old.rs", "src/main.rs"]);
    expect(dialog.getByText(/This can’t be undone\./)).toBeTruthy();
    expect(asked).toEqual([]);
    await user.click(dialog.getByRole("button", { name: "Rollback" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(asked).toMatchObject([
      ["rollback_files", { paths: ["old.rs", "src/main.rs"] }],
    ]);
  });

  it("should show the diff with a double click, and then that of the file that is selected", async () => {
    await open("Commit");
    await user.click(await panel("Commit").findByText("main.rs"));
    expect(screen.queryByRole("article", { name: /Changes in/ })).toBeNull();
    await user.dblClick(panel("Commit").getByText("main.rs"));
    expect(
      await screen.findByRole("article", { name: "Changes in main.rs" }),
    ).toBeTruthy();
    await user.click(panel("Commit").getByText("cart.rs"));
    expect(
      await screen.findByRole("article", { name: "Changes in cart.rs" }),
    ).toBeTruthy();
  });

  it("should switch the branch, find one among all and start another", async () => {
    await open("Code");
    await user.click(await button("Branch main"));
    await user.click(await screen.findByRole("menuitem", { name: "faster" }));
    await user.click(await button("Branch main"));
    await user.click(
      await screen.findByRole("menuitem", { name: "All branches…" }),
    );
    await user.keyboard("oth");
    await user.click(
      await screen.findByRole("menuitem", { name: "origin/other" }),
    );
    await user.click(await button("Branch main"));
    await user.click(
      await screen.findByRole("menuitem", { name: "New branch…" }),
    );
    await user.keyboard("ask once{Enter}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    expect(asked.map(([command, { name }]) => [command, name])).toEqual([
      ["switch_branch", "faster"],
      ["switch_branch", "origin/other"],
      ["create_branch", "ask-once"],
    ]);
  });

  it("should ask how to put both sides together when a pull cannot tell", async () => {
    failing.pull_commits = { code: "git.diverged" };
    await open("Code");
    await user.click(await button("Pull from origin/main"));
    const rebase = await button("Rebase");
    failing = {};
    await user.click(rebase);

    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]).toMatchObject(["pull_commits", { kind: "rebase" }]);
    await user.click(await button("Push 2 commits to origin/main"));
    await waitFor(() => expect(asked).toHaveLength(2));
  });

  it("should commit nothing while a merge is not finished", async () => {
    state = { ...state!, isHalfDone: true };
    await open("Commit");
    await user.type(
      await screen.findByRole("textbox", { name: "Commit message" }),
      "Now",
    );

    expect(
      panel("Commit").getByRole<HTMLButtonElement>("button", { name: "Commit" })
        .disabled,
    ).toBe(true);
    expect(screen.getByText(/merge or a rebase is in progress/)).toBeTruthy();
  });
});
