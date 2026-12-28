import { mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { $, browser, expect } from "@wdio/globals";
import type { ChainablePromiseElement } from "webdriverio";
import { v7 as newId } from "uuid";
import { reload } from "./reload";

interface Core {
  readonly __TAURI_INTERNALS__: {
    readonly invoke: (command: string, args: object) => Promise<unknown>;
  };
}

/** Calls a command as the page of the app does. */
const call = (command: string, args: object) =>
  browser.execute(
    (command, args) =>
      (window as unknown as Core).__TAURI_INTERNALS__.invoke(command, { args }),
    command,
    args,
  );

/** The colour that is on screen near the top left corner of an element: no script can look into the frame of a page. */
async function colourAt(element: ChainablePromiseElement) {
  const { x, y } = await element.getLocation();
  const shot = await browser.takeScreenshot();
  return browser.execute(
    async (shot, x, y) => {
      const bytes = Uint8Array.from(atob(shot), (sign) => sign.charCodeAt(0));
      const picture = await createImageBitmap(new Blob([bytes]));
      const context = document.createElement("canvas").getContext("2d")!;
      const scale = picture.width / innerWidth;
      context.drawImage(picture, -x * scale, -y * scale);
      return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
    },
    shot,
    x + 12,
    y + 12,
  );
}

const workspaceId = newId();
const projectId = newId();

/** Every way that a page could try to reach a server, to run code or to leave its frame, at `web`. */
const hostile = (web: string) => `<!doctype html>
<html><head>
<meta http-equiv="refresh" content="0; url=${web}/refresh">
<meta http-equiv="x-dns-prefetch-control" content="on">
<link rel="preconnect" href="${web}">
<LINK rel="stylesheet" href="${web}/style.css">
<link rel="prefetch" href="${web}/prefetch">
<base href="${web}/">
<style>
@import "${web}/import.css";
@font-face { font-family: Far; src: url(${web}/font.woff2) }
html { background: rgb(255 0 255) url(${web}/background.png) }
p { font-family: Far }
</style>
<script src="${web}/script.js"></script>
<script>parent.postMessage("ran", "*"); location.href = "${web}/location"</script>
</head><body onload="parent.postMessage('ran', '*')">
<p>Text</p>
<img src="${web}/image.png" onerror="parent.postMessage('ran', '*')">
<img srcset="${web}/set.png 1x"><picture><source srcset="${web}/source.png"><img src="relative.png"></picture>
<svg><image href="${web}/svg.png"/><use href="${web}/use.svg#a"/><script>parent.postMessage("ran", "*")</script></svg>
<video src="${web}/video.mp4" poster="${web}/poster.png" autoplay></video><audio src="${web}/audio.mp3" autoplay></audio>
<iframe src="${web}/frame"></iframe><iframe srcdoc="<img src='${web}/srcdoc.png'>"></iframe>
<object data="${web}/object"></object><embed src="${web}/embed">
<form action="${web}/form"><input autofocus onfocus="parent.postMessage('ran', '*')"></form>
</body></html>`;

describe("a page of HTML in the built app", () => {
  // Stand for the web: whatever a page gets through would be here, a connection without a word too.
  const heard: string[] = [];
  const web = createServer((request, response) => {
    heard.push(request.url ?? "");
    response.end();
  }).on("connection", () => heard.push("a connection"));

  const open = async (name: string, html: string) => {
    await call("create_item", {
      workspaceId,
      projectId,
      id: newId(),
      folderId: null,
      details: { title: name, content: { kind: "page", html } },
    });
    // What another file left open is not to be there.
    await browser.execute(() => localStorage.clear());
    await reload();
    await $("main").$(`button*=Pages ${workspaceId}`).click();
    await $(`.//*[@role="option"][contains(., "Checkout speed")]`).click();
    await browser.execute(() => {
      const own = window as unknown as { heard: unknown[] };
      own.heard = [];
      window.addEventListener("message", ({ data }) => own.heard.push(data));
    });
    await $(`.//*[@role="row"][contains(., "${name}")]`).click();
    await $(`iframe[title="${name}"]`).waitForDisplayed();
  };

  before(async () => {
    await new Promise<void>((resolve) => web.listen(0, "127.0.0.1", resolve));
    await browser.switchToWindow("main");
    await call("create_workspace", {
      id: workspaceId,
      name: `Pages ${workspaceId}`,
    });
    await call("create_workspace", { id: newId(), name: "Another" });
    await call("create_project", {
      workspaceId,
      id: projectId,
      details: { name: "Checkout speed", description: "" },
    });
  });

  after(() => web.close());

  it("should reach no server, run no code and stay where it is", async () => {
    const { port } = web.address() as AddressInfo;
    await open("Hostile", hostile(`http://127.0.0.1:${port}`));
    await browser.pause(2500);

    // It is drawn, so what follows is no silence of an empty frame.
    expect(await colourAt($('iframe[title="Hostile"]'))).toEqual([255, 0, 255]);
    expect(heard).toEqual([]);
    expect(
      await browser.execute(
        () => (window as unknown as { heard: unknown[] }).heard,
      ),
    ).toEqual([]);
    expect(await browser.getUrl()).toMatch(/^tauri:\/\/localhost\//);
  });

  it("should be made of a file that the person chooses, and as sealed", async () => {
    const { port } = web.address() as AddressInfo;
    heard.length = 0;
    // The build of these tests chooses it, where the person would in the dialog of the system.
    mkdirSync("/tmp/strander-e2e-files", { recursive: true });
    writeFileSync(
      "/tmp/strander-e2e-files/Price list.html",
      hostile(`http://127.0.0.1:${port}`),
    );
    await $('button[aria-label="New"]').click();
    await $(
      './/*[@role="menuitem"][contains(., "New page from HTML file")]',
    ).click();

    const frame = $('iframe[title="Price list"]');
    await frame.waitForDisplayed();
    await browser.pause(2500);
    expect(await colourAt(frame)).toEqual([255, 0, 255]);
    expect(heard).toEqual([]);
    expect(await browser.getUrl()).toMatch(/^tauri:\/\/localhost\//);
  });

  it("should be written as its file, and drawn anew", async () => {
    await open("Colors", "<style>html { background: rgb(255 0 255) }</style>");
    const choose = async (name: string) => {
      await $("button[aria-label='More']").click();
      await $(`.//*[@role="menuitem"][contains(., "${name}")]`).click();
    };
    await choose("Show file");
    const file = $("[role=textbox][aria-label='page.html']");
    await file.waitForDisplayed();
    await browser.execute(() => {
      const code = document.querySelector<HTMLElement>(
        "[role=textbox][aria-label='page.html']",
      )!;
      code.focus();
      getSelection()!.selectAllChildren(code);
      getSelection()!.collapseToEnd();
    });
    await browser.pause(100);
    for (const key of "<style>html{background:rgb(0 255 0)}")
      await browser.keys(key);
    await $("main").$("span=Saved").waitForDisplayed();

    await choose("Hide file");
    const frame = $('iframe[title="Colors"]');
    await frame.waitForDisplayed();
    await browser.waitUntil(
      async () => `${await colourAt(frame)}` === "0,255,0",
    );
  });

  it("should reach no server when the person presses a link in it", async () => {
    const { port } = web.address() as AddressInfo;
    const server = `http://127.0.0.1:${port}`;
    heard.length = 0;
    await open(
      "Links",
      `<style>a { position: fixed; inset: 0; padding: 60px; background: rgb(255 0 255) }</style><a href="${server}/link" target="_blank" ping="${server}/ping">Press</a>`,
    );
    await browser.pause(700);
    const frame = $('iframe[title="Links"]');
    expect(await colourAt(frame)).toEqual([255, 0, 255]);
    await frame.click();
    await frame.click({ button: "middle" });
    await browser.pause(1500);

    expect(heard).toEqual([]);
    expect(await colourAt(frame)).toEqual([255, 0, 255]);
  });
});
