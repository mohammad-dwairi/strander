import { $, browser, expect } from "@wdio/globals";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { v7 as newId } from "uuid";
import { FOLDER, REMOTE, startEmpty } from "./codebase";
import { enter } from "./enter";
import { reload } from "./reload";

interface Core {
  readonly __TAURI_INTERNALS__: {
    readonly invoke: (command: string, args: object) => Promise<unknown>;
  };
}

const FILE = "src/shop/Basket.java";

const OLD = "src/shop/Old.java";

/** What no run before had. */
const own = newId();

const NEW = `src/shop/New${own}.java`;

const BRANCH = `faster-${own}`;

const BEFORE = `package shop;

/** What a person buys. */
public final class Basket {
    private static final int LIMIT = 400;

    public String price(String basket) {
        return "<b>" + basket + "</b>";
    }

    public boolean isLarge(int count) {
        return count > LIMIT;
    }
}
`;

const AFTER = BEFORE.replace("LIMIT = 400", "LIMIT = 500").replace(
  "        return count > LIMIT;\n",
  "        // <img src=x onerror=alert(1)>\n        return count >= LIMIT;\n",
);

const UNDO = [process.platform === "darwin" ? "Meta" : "Control", "z"];

const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: FOLDER, encoding: "utf8" });

const call = (command: string, args: object) =>
  browser.execute(
    (command, args) =>
      (window as unknown as Core).__TAURI_INTERNALS__.invoke(command, { args }),
    command,
    args,
  );

const panel = (name: string) => $(`section[aria-label="${name}"]`);

const nameIn = (name: string, text: string) =>
  panel(name).$(`.//span[normalize-space(text())="${text}"]`);

const styleOf = (selector: string, property: string) =>
  browser.execute(
    (selector, property) => {
      const element = document.querySelector(selector);
      return element && getComputedStyle(element).getPropertyValue(property);
    },
    selector,
    property,
  );

/** How many elements there are now. */
const count = (selector: string) =>
  browser.execute(
    (selector) => document.querySelectorAll(selector).length,
    selector,
  );

describe("Git in the built app", () => {
  before(async () => {
    startEmpty();
    mkdirSync(`${FOLDER}/src/shop`, { recursive: true });
    execFileSync("git", ["init", "--bare", REMOTE]);
    for (const [name, value] of [
      ["user.name", "Someone"],
      ["user.email", "someone@example.com"],
      ["commit.gpgsign", "false"],
      ["core.hooksPath", ".git/hooks"],
      ["remote.origin.url", REMOTE],
      ["remote.origin.fetch", "+refs/heads/*:refs/remotes/origin/*"],
    ])
      git("config", name, value);
    writeFileSync(`${FOLDER}/${FILE}`, BEFORE);
    writeFileSync(`${FOLDER}/${OLD}`, "class Old {}\n");
    writeFileSync(`${FOLDER}/.git/info/exclude`, "*.log\n");
    writeFileSync(`${FOLDER}/debug.log`, "");
    git("checkout", "-B", "main");
    git("add", "--all");
    git("commit", "--allow-empty", "-m", `Before ${own}`);
    writeFileSync(`${FOLDER}/${FILE}`, AFTER);
    renameSync(`${FOLDER}/${OLD}`, `${FOLDER}/${NEW}`);

    await browser.switchToWindow("main");
    const id = newId();
    const name = `Workspace ${id}`;
    await call("create_workspace", { id, name });
    const projectId = newId();
    const details = { name: "Checkout", description: "" };
    await call("create_project", { workspaceId: id, id: projectId, details });
    await call("link_codebase", { workspaceId: id, projectId, id: newId() });
    await reload();
    await enter(name);
    await $(`.//*[@role="option"][contains(., "Checkout")]`).click();
    const button = $("button[aria-label=Code]");
    await button.waitForDisplayed();
    // It is open already when it was at the last start.
    if ((await button.getAttribute("aria-pressed")) === "false")
      await button.click();
  });

  it("should count what was changed and colour it in the tree", async () => {
    await expect($("button*=1 added")).toHaveText("1 added1 modified1 deleted");
    await expect(nameIn("Code", "src/shop")).toHaveAttribute(
      "data-change",
      "modified",
    );
    await expect(nameIn("Code", "debug.log")).toHaveAttribute(
      "data-change",
      "ignored",
    );
  });

  it("should show what was changed beside each other, in the colours of the page alone", async () => {
    await $("button*=1 added").click();
    await nameIn("Commit", "Basket.java").click();
    await $("button[aria-label='Show diff']").click();

    const lines = (side: string) =>
      browser.execute(
        (side) =>
          [...document.querySelectorAll(`.cm-merge-${side} [data-change]`)].map(
            (line) => line.textContent.trim(),
          ),
        side,
      );
    await browser.waitUntil(async () => (await lines("b")).length > 0);
    expect(await lines("a")).toEqual([
      "private static final int LIMIT = 400;",
      "return count > LIMIT;",
    ]);
    expect(await lines("b")).toEqual([
      "private static final int LIMIT = 500;",
      "// <img src=x onerror=alert(1)>",
      "return count >= LIMIT;",
    ]);
    expect(
      await styleOf(
        ".cm-merge-b .cm-changedLine[data-change=modified]",
        "background-color",
      ),
    ).toBe("rgb(31, 40, 57)");
    // The languages come a moment later.
    await browser.waitUntil(
      async () => (await count(".cm-merge-a .cm-line span[class]")) > 5,
    );
    await expect($("main img[src=x]")).not.toExist();
  });

  it("should mark the changed lines beside the code", async () => {
    await $("button[aria-label='Open the file']").click();

    await browser.waitUntil(
      async () => (await count(".cm-change[data-change=modified]")) === 3,
    );
    expect(
      await styleOf(".cm-change[data-change=modified]", "background-color"),
    ).toBe("rgb(127, 168, 255)");
  });

  const onDisk = () => readFileSync(`${FOLDER}/${FILE}`, "utf8");
  const becomes = (text: string) =>
    browser.waitUntil(() => onDisk() === text, {
      timeoutMsg: "the file has another text",
    });
  /** Without the first of the two changes, and without the second one. */
  const [WITHOUT_FIRST, WITHOUT_SECOND] = [
    AFTER.replace("LIMIT = 500", "LIMIT = 400"),
    BEFORE.replace("LIMIT = 400", "LIMIT = 500"),
  ];

  it("should put one change back from its mark, and take that back with ⌘Z", async () => {
    await $$(".cm-change")[0].click();
    const popover = $("[role=dialog][aria-label=Change]");
    await expect(popover).toHaveText(expect.stringContaining("LIMIT = 400"));
    await popover.$("button*=Rollback").click();
    await becomes(WITHOUT_FIRST);
    await expect(popover).not.toExist();
    expect(await count(".cm-change")).toBe(2);

    await browser.keys(UNDO);
    await becomes(AFTER);
  });

  it("should put one change back from the diff, which follows what another program writes", async () => {
    await $("main header button[aria-label='Show diff']").click();
    const arrows = ".cm-merge-revert button";
    await browser.waitUntil(async () => (await count(arrows)) === 2);
    await $(`${arrows}[data-chunk='1']`).click();
    await becomes(WITHOUT_SECOND);
    await browser.waitUntil(async () => (await count(arrows)) === 1);
    await browser.keys(UNDO);
    await becomes(AFTER);
    await browser.waitUntil(async () => (await count(arrows)) === 2);

    const theirs = `${AFTER}// By an agent\n`;
    writeFileSync(`${FOLDER}/${FILE}`, theirs);
    await browser.waitUntil(async () => (await count(arrows)) === 3);
    writeFileSync(`${FOLDER}/${FILE}`, AFTER);
    await browser.waitUntil(async () => (await count(arrows)) === 2);
    expect(onDisk()).toBe(AFTER);
    await $("button[aria-label='Open the file']").click();
  });

  // The driver's press with the right button brings no "contextmenu". The first mark can be there before it has its place.
  const pressBeside = () =>
    browser.waitUntil(() =>
      browser.execute(() => {
        const mark = document.querySelector(".cm-change");
        if (!mark?.getBoundingClientRect().height) return false;
        const { x, y } = mark.getBoundingClientRect();
        mark.dispatchEvent(
          new MouseEvent("contextmenu", {
            bubbles: true,
            cancelable: true,
            clientX: x + 1,
            clientY: y + 5,
          }),
        );
        return true;
      }),
    );

  it("should show who wrote the lines, and the commit of one", async () => {
    await $("main header button[aria-label='Show diff']").waitForExist();
    await pressBeside();
    // It is about the line too.
    await expect($("[role=menu]")).toHaveText(
      expect.stringContaining("Rollback"),
    );
    await $(`.//*[@role="menuitem"][contains(., "Show blame")]`).click();
    const lines = BEFORE.split("\n").length - 1;
    // Two of them were changed, and nobody is named beside those.
    await browser.waitUntil(
      async () => (await count(".cm-blame")) === lines - 2,
    );
    await expect($$(".cm-blameAuthor")[0]).toHaveText("Someone");

    await $$(".cm-blame")[0].click();
    await expect($("section[aria-label='Commit details']")).toHaveText(
      expect.stringContaining(`Before ${own}`),
    );
    await $("button[aria-label='Hide Git']").click();
    await pressBeside();
    await $(`.//*[@role="menuitem"][contains(., "Hide blame")]`).click();
    await expect($(".cm-blame")).not.toExist();
  });

  it("should start a branch, commit what was chosen and push it", async () => {
    await $("button[aria-label='Branch main']").click();
    await $(`.//*[@role="menuitem"][contains(., "New branch")]`).click();
    await $("[role=dialog] input").setValue(BRANCH);
    await $("button*=Create branch").click();
    await expect($(`button[aria-label="Branch ${BRANCH}"]`)).toExist();

    await $("textarea").setValue(`Ask once ${own}`);
    await $("button*=Commit and push").click();

    await browser.waitUntil(async () => {
      const pushed = execFileSync("git", ["log", "--all", "--format=%s"], {
        cwd: REMOTE,
        encoding: "utf8",
      });
      return pushed.includes(`Ask once ${own}`);
    });
    expect(git("show", "--name-status", "--format=").trim()).toBe(
      `M\t${FILE}\nD\t${OLD}`,
    );
    expect(git("status", "--porcelain").trim()).toBe(`?? ${NEW}`);
    expect(readFileSync(`${FOLDER}/${FILE}`, "utf8")).toBe(AFTER);
    await expect(nameIn("Commit", `New${own}.java`)).toExist();
    // The list is read again once the push is done.
    await expect(nameIn("Commit", "Basket.java")).not.toExist();
  });

  it("should list the commits, find one and show what it changed as text alone", async () => {
    const said = `Look <img src=x onerror=alert(1)> ${own}`;
    git("commit", "--allow-empty", "-m", said);
    await $("button[aria-label=Git]").click();
    const commits = $("[role=listbox][aria-label=Commits]");
    const row = (text: string) =>
      commits.$(`.//*[@role="option"][contains(., "${text}")]`);
    await expect(row(said)).toHaveText(expect.stringContaining(BRANCH));
    await expect(row(`Before ${own}`)).toExist();
    await expect($("[role=listbox] img[src=x]")).not.toExist();

    // One that somebody makes past Strander comes by itself.
    git("commit", "--allow-empty", "-m", `Past ${own}`);
    await expect(row(`Past ${own}`)).toExist();

    expect(await styleOf("path[data-line='0']", "stroke")).toBe(
      "rgb(127, 168, 255)",
    );

    await $("input[placeholder='Message or hash']").setValue(`ask once ${own}`);
    await expect(row(said)).not.toExist();
    await row(`Ask once ${own}`).click();
    const details = $("section[aria-label='Commit details']");
    // The one before is shown until this one is read.
    await expect(details).toHaveText(
      expect.stringContaining(`Ask once ${own}`),
    );
    await expect(details.$("h3")).toHaveText("2 files changed");
    await details.$(`.//*[normalize-space(text())="Basket.java"]`).click();
    await browser.waitUntil(
      async () => (await count(".cm-merge-b [data-change=modified]")) > 0,
    );
    await expect($("main article")).toHaveText(
      expect.stringContaining("Before"),
    );
    await expect($("path[data-line]")).not.toExist();

    await row(`Ask once ${own}`).click();
    await browser.keys(["Shift", "F10"]);
    await $(`.//*[@role="menuitem"][contains(., "New branch from")]`).click();
    await $("[role=dialog] input").setValue(`from-${own}`);
    await $("button*=Create branch").click();
    await $("[role=dialog]").waitForExist({ reverse: true });
    expect(git("log", "-1", "--format=%s").trim()).toBe(`Ask once ${own}`);
    git("switch", BRANCH);
    git("reset", "--soft", "HEAD~2");
    await $("button[aria-label='Hide Git']").click();
    await expect(commits).not.toExist();
  });

  it("should read a worktree outside of the linked folder only once that is allowed", async () => {
    const worktree = `${FOLDER}-agent-${own}`;
    git("worktree", "add", "-b", `agent-${own}`, worktree);
    writeFileSync(`${worktree}/${FILE}`, BEFORE);
    await $("button[aria-label=Git]").click();
    await $("button=Worktrees").click();
    const row = $("[role=listbox][aria-label=Worktrees]").$(
      `.//*[@role="option"][contains(., "agent-${own}")]`,
    );
    await row.click();
    await expect(row).not.toHaveText(expect.stringContaining("changed"));

    await $("button=Allow reading").click();
    await expect(row).toHaveText(expect.stringContaining("1 changed"));
    const details = $("section[aria-label='Worktree details']");
    await expect(details).toHaveText(expect.stringContaining(worktree));
    await details.$(`.//*[normalize-space(text())="Basket.java"]`).click();
    await browser.waitUntil(
      async () => (await count(".cm-merge-b [data-change=modified]")) > 0,
    );
    await expect($("main article")).toHaveText(
      expect.stringContaining(`agent-${own}`),
    );
    expect(readFileSync(`${worktree}/${FILE}`, "utf8")).toBe(BEFORE);
    await $(
      `button[aria-label="Close Basket.java, ${basename(worktree)}"]`,
    ).click();
    git("worktree", "remove", "--force", worktree);
    await expect(row).not.toExist();
    await $("button=Commits").click();
    await $("button[aria-label='Hide Git']").click();
  });

  it("should roll back a file, and only once it is confirmed", async () => {
    writeFileSync(`${FOLDER}/${FILE}`, BEFORE);
    await nameIn("Commit", "Basket.java").click();
    const rollback = $("button[aria-label='Rollback…']");
    await rollback.waitForEnabled();
    await rollback.click();
    await expect($("[role=dialog]")).toHaveText(
      expect.stringContaining("This can’t be undone."),
    );
    expect(readFileSync(`${FOLDER}/${FILE}`, "utf8")).toBe(BEFORE);
    await $("[role=dialog]").$("button=Rollback").click();

    await expect($("[role=dialog]")).not.toExist();
    expect(readFileSync(`${FOLDER}/${FILE}`, "utf8")).toBe(AFTER);
    expect(git("status", "--porcelain").trim()).toBe(`?? ${NEW}`);
  });

  it("should be light and have another theme for code once the person chooses so, and at the next launch too", async () => {
    const choose = async (menu: string, name: string) => {
      await $("button[aria-label=Settings]").click();
      await $(`.//*[@role="menuitem"][contains(., "${menu}")]`).click();
      await $(`.//*[@role="menuitem"][contains(., "${name}")]`).click();
      await browser.waitUntil(
        async () => (await count("[role=menuitem]")) === 0,
      );
    };
    const grounds = async () => [
      await styleOf("body", "background-color"),
      await styleOf(".cm-editor", "background-color"),
    ];
    await choose("Appearance", "Light");
    await choose("Code theme", "Dracula");
    expect(await grounds()).toEqual([
      "rgb(233, 234, 238)",
      "rgb(255, 251, 235)",
    ]);

    await reload();
    // The home page of the workspace says that it is the new page.
    await expect($("main h1")).toExist();
    expect(await styleOf("body", "background-color")).toBe(
      "rgb(233, 234, 238)",
    );
    // The next start of these tests has the same profile.
    await browser.execute(() => localStorage.clear());
  });
});
