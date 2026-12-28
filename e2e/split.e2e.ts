import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { $, $$, browser, expect } from "@wdio/globals";
import { Key } from "webdriverio";
import { v7 as newId } from "uuid";
import { FOLDER, startEmpty } from "./codebase";
import { enter } from "./enter";
import { reload } from "./reload";

interface Core {
  readonly __TAURI_INTERNALS__: {
    readonly invoke: (command: string, args: object) => Promise<unknown>;
  };
}

const FILE = `${FOLDER}/Price.java`;

/** Calls a command as the page does. */
const call = (command: string, args: object) =>
  browser.execute(
    (command, args) =>
      (window as unknown as Core).__TAURI_INTERNALS__.invoke(command, { args }),
    command,
    args,
  );

const row = (name: string) => $(`.//*[@role="row"][contains(., "${name}")]`);
const side = (name: "left" | "right") => $(`[aria-label="at the ${name}"]`);
const tab = (name: string) =>
  $(`.//main//nav//*[@data-tab][contains(., "${name}")]`);
const widthOf = async (name: "left" | "right") =>
  (await side(name).getSize()).width;

/** Opens the menu of a tab. The driver's press with the right button brings no "contextmenu". */
const menuOf = (name: string) =>
  browser.execute((name) => {
    const tab = [...document.querySelectorAll("main [data-tab]")].find((tab) =>
      tab.textContent!.includes(name),
    )!;
    tab.dispatchEvent(
      new MouseEvent("contextmenu", { bubbles: true, cancelable: true }),
    );
  }, name);

/** Drags something to a point of the page, in steps as a hand does. */
async function drag(
  what: ReturnType<typeof tab>,
  to: { readonly x: number; readonly y: number },
) {
  const { x, y } = await what.getLocation();
  const { width, height } = await what.getSize();
  const from = { x: Math.round(x + width / 2), y: Math.round(y + height / 2) };
  await browser
    .action("pointer")
    .move(from)
    .down()
    .move({ x: from.x + 12, y: from.y + 12, duration: 50 })
    .move({ x: Math.round(to.x), y: Math.round(to.y), duration: 100 })
    .up()
    .perform();
}
const middleOf = async (selector: string, across: number) => {
  const { x, y } = await $(selector).getLocation();
  const { width, height } = await $(selector).getSize();
  return { x: x + width * across, y: y + height / 2 };
};

describe("two sides of the page in the built app", () => {
  before(async () => {
    startEmpty();
    mkdirSync(FOLDER, { recursive: true });
    writeFileSync(FILE, "class Price {}\n");
    await browser.switchToWindow("main");
    const workspaceId = newId();
    const projectId = newId();
    const name = `Split ${workspaceId}`;
    await call("create_workspace", { id: workspaceId, name });
    await call("create_project", {
      workspaceId,
      id: projectId,
      details: { name: "Checkout speed", description: "" },
    });
    for (const [title, count] of [
      ["How prices are made", 80],
      ["Goals", 1],
    ] as const)
      await call("create_item", {
        workspaceId,
        projectId,
        id: newId(),
        folderId: null,
        details: {
          title,
          content: {
            kind: "document",
            text: Array.from({ length: count }, (_, at) => `Line ${at}.`).join(
              "\n\n",
            ),
          },
        },
      });
    await call("link_codebase", { workspaceId, projectId, id: newId() });
    await browser.execute(() => localStorage.clear());
    await reload();
    await enter(name);
    await $(`.//*[@role="option"][contains(., "Checkout speed")]`).click();
    await row("How prices are made").click();
    await row("Goals").click();
    await tab("Goals").waitForExist();
  });

  it("should be made by a tab that is dragged to the right half", async () => {
    await drag(tab("Goals"), await middleOf("main", 0.75));

    await side("right").waitForExist();
    await expect(side("right").$("[role=heading][aria-label=Goals]")).toExist();
    await expect(side("left").$("p=Line 79.")).toExist();
    expect(
      Math.abs((await widthOf("left")) - (await widthOf("right"))),
    ).toBeLessThan(3);
  });

  it("should be parted as the person says", async () => {
    // The pointer is not heard outside of what it pressed in the driver, so only the keys can be tried here.
    await browser.execute(() =>
      document
        .querySelector<HTMLElement>('[aria-label="Resize the two sides"]')!
        .focus(),
    );
    for (let times = 0; times < 6; times++)
      await browser.keys([Key.ArrowRight]);

    const left = await widthOf("left");
    const right = await widthOf("right");
    expect(left / (left + right)).toBeGreaterThan(0.6);
  });

  it("should write one document on both, and keep where the other one is", async () => {
    await side("left").$("p=Line 0.").click();
    await menuOf("How prices");
    await $(
      './/*[@role="menuitem"][contains(., "on the other side too")]',
    ).click();
    await side("right").$("p=Line 79.").waitForExist();
    const scroller = '[aria-label="at the right"] > :last-child';
    const top = () =>
      browser.execute(
        (scroller) => document.querySelector(scroller)!.scrollTop,
        scroller,
      );
    // The page still goes to where it was at the left, until a person turns the wheel.
    await browser.execute((scroller) => {
      const page = document.querySelector(scroller)!;
      page.dispatchEvent(new WheelEvent("wheel"));
      page.scrollTop = 900;
    }, scroller);
    await side("left").$("p=Line 0.").click();
    await browser.keys("Typed here. ");

    await side("right").$("p*=Typed here.").waitForExist();
    await browser.pause(700);
    expect(await top()).toBe(900);
    await expect($("[role=alert]")).not.toExist();
  });

  it("should show a file on both, and undo in one what was typed in the other", async () => {
    await $("button[aria-label=Code]").click();
    await $("section[aria-label=Code]").$('[role="row"]*=Price.java').click();
    await tab("Price.java").waitForExist();
    await menuOf("Price.java");
    await $(
      './/*[@role="menuitem"][contains(., "on the other side too")]',
    ).click();
    const text = (name: "left" | "right") => side(name).$(".cm-content");
    await text("left").waitForExist();
    await text("right").waitForExist();

    await text("left").click();
    await browser.keys("// left ");
    await expect(text("right")).toHaveText(expect.stringContaining("// left"));
    await browser.waitUntil(() =>
      readFileSync(FILE, "utf8").includes("// left"),
    );
    await text("right").click();
    await browser.keys([Key.Ctrl, "z"]);
    await browser.waitUntil(
      () => readFileSync(FILE, "utf8") === "class Price {}\n",
    );
    await expect(text("left")).not.toHaveText(
      expect.stringContaining("// left"),
    );
  });

  it("should become one when a side has no tab left", async () => {
    const closers = '[aria-label="at the right"] nav button[aria-label^=Close]';
    for (let left = await $$(closers).length; left > 0; left--) {
      await $$(closers)[0].click();
      await browser.waitUntil(async () => (await $$(closers).length) < left);
    }
    await side("right").waitForExist({ reverse: true });
    await expect(tab("How prices")).toExist();
  });
});
