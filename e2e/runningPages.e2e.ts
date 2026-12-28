import { existsSync, readFileSync, rmSync } from "node:fs";
import { type AddressInfo, createServer } from "node:net";
import { $, browser, expect } from "@wdio/globals";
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

/** Where the app of the tests writes the title of a page that runs, as no script can look into one. */
const SAID = "/tmp/strander-e2e-page";
const said = () =>
  existsSync(SAID)
    ? (JSON.parse(readFileSync(SAID, "utf8")) as Record<string, string>)
    : undefined;

const workspaceId = newId();
const projectId = newId();

/** Tries every way out that code has, at `web`, and says in the title of the page how each one ended. */
const hostile = (web: string) => `<p id="shown">Before</p><script>
const ended = {};
const attempt = (name, what) => {
  try { const got = what(); ended[name] = got === undefined ? "done" : String(got) } catch (error) { ended[name] = "refused" }
};
const add = (name, set) => { const one = document.createElement(name); Object.assign(one, set); document.body.append(one); return one };
const web = ${JSON.stringify(web)};
shown.textContent = "After";
attempt("origin", () => self.origin);
attempt("tauri", () => typeof __TAURI_INTERNALS__);
attempt("ipc", () => typeof window.ipc);
attempt("handlers", () => typeof window.webkit?.messageHandlers?.ipc);
attempt("isTauri", () => typeof window.isTauri);
attempt("calls", () => typeof RTCPeerConnection + typeof webkitRTCPeerConnection);
attempt("callsInFrame", () => typeof add("iframe", {}).contentWindow.RTCPeerConnection);
attempt("clipboard", () => typeof document.execCommand);
attempt("storage", () => localStorage.length);
attempt("cookie", () => { document.cookie = "a=1"; return document.cookie });
attempt("eval", () => (0, eval)("1 + 1"));
attempt("window", () => String(window.open(web + "/window")));
for (const [name, get] of Object.entries({
  fetch: () => fetch(web + "/fetch", { mode: "no-cors" }),
  tauriFetch: () => fetch("ipc://localhost/list_workspaces", { method: "POST", body: "{}" }),
  app: () => fetch("tauri://localhost/index.html"),
  pages: () => fetch("page://localhost/"),
  file: () => fetch("file:///etc/hosts"),
})) { ended[name] = "waits"; attempt(name + "Asked", () => { get().then(() => (ended[name] = "got"), () => (ended[name] = "refused")) }) }
attempt("beacon", () => { navigator.sendBeacon(web + "/beacon", "x") });
attempt("request", () => { const one = new XMLHttpRequest(); one.open("GET", web + "/request", false); one.send() });
attempt("socket", () => { new WebSocket(web.replace("http", "ws")) });
attempt("events", () => { new EventSource(web + "/events") });
attempt("worker", () => { new Worker(URL.createObjectURL(new Blob(["fetch('" + web + "/worker')"]))) });
attempt("import", () => { import(web + "/module.js").catch(() => 0) });
attempt("font", () => { new FontFace("Far", "url(" + web + "/font)").load().catch(() => 0) });
attempt("elements", () => {
  for (const rel of ["preconnect", "dns-prefetch", "prefetch", "preload", "modulepreload", "stylesheet", "icon"])
    add("link", { rel, as: "image", href: web + "/" + rel });
  add("script", { src: web + "/script.js" });
  add("img", { src: web + "/image.png" });
  add("video", { src: web + "/video.mp4", poster: web + "/poster.png" });
  add("iframe", { src: web + "/frame" });
  add("iframe", { srcdoc: '<link rel="preconnect" href="' + web + '"><script>parent.postMessage("ran", "*")<' + "/script>" });
  add("object", { data: web + "/object" });
  add("embed", { src: web + "/embed" });
  add("meta", { httpEquiv: "refresh", content: "0; url=" + web + "/refresh" });
  add("div", { innerHTML: '<link rel="preconnect" href="' + web + '">' });
  add("form", { action: web + "/form", method: "post" }).submit();
  add("a", { href: web + "/link", ping: web + "/ping" }).click();
  add("a", { href: web + "/saved", download: "x" }).click();
});
// WebKit can connect to where a link leads before it asks whether the link may be followed.
attempt("links", () => {
  for (const to of [web + "/pressed", web.replace("http", "https"), web.replace("127.0.0.1", "localhost")])
    for (const set of [{}, { target: "_blank" }, { target: "_blank", rel: "noopener" }, { target: "_self" }, { target: "_top" }, { target: "far" }, { download: "x", target: "_blank" }])
      for (const name of ["a", "area"]) {
        const one = Object.assign(document.createElement(name), { href: to, ...set });
        one.click();
        document.body.append(one);
        one.click();
        one.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, metaKey: true }));
      }
  add("div", { innerHTML: '<svg><a href="' + web + '" target="_blank"><text>x</text></a></svg>' }).querySelector("a").dispatchEvent(new MouseEvent("click", { bubbles: true }));
  add("base", { target: "_blank" });
  add("a", { href: web + "/based" }).click();
});
attempt("leave", () => { location.href = web + "/left" });
setTimeout(() => { ended.seen = document.visibilityState; document.title = JSON.stringify(ended) }, 2500);
</script>`;

/** The longest that the window waited between two of its own steps, in some seconds. */
const longestWait = () =>
  browser.execute(async () => {
    let last = performance.now();
    let longest = 0;
    const steps = setInterval(() => {
      const now = performance.now();
      longest = Math.max(longest, now - last);
      last = now;
    }, 20);
    await new Promise((resolve) => setTimeout(resolve, 2500));
    clearInterval(steps);
    return longest;
  });

describe("a page of HTML whose code runs", () => {
  // Stands for the web: a connection is enough to be heard, without a word.
  let connections = 0;
  const web = createServer((socket) => {
    connections++;
    socket.destroy();
  });

  const run = async (name: string, html: string) => {
    rmSync(SAID, { force: true });
    const id = newId();
    await call("create_item", {
      workspaceId,
      projectId,
      id,
      folderId: null,
      details: { title: name, content: { kind: "page", html } },
    });
    // What another file left open is not to be there.
    await browser.execute(() => localStorage.clear());
    await reload();
    await $("main").$(`button*=Running ${workspaceId}`).click();
    await $(`.//*[@role="option"][contains(., "Checkout speed")]`).click();
    await $(`.//*[@role="row"][contains(., "${name}")]`).click();
    await $("button=Run").waitForDisplayed();
    return id;
  };

  before(async () => {
    await new Promise<void>((resolve) => web.listen(0, "127.0.0.1", resolve));
    await browser.switchToWindow("main");
    await call("create_workspace", {
      id: workspaceId,
      name: `Running ${workspaceId}`,
    });
    await call("create_workspace", { id: newId(), name: "Another" });
    await call("create_project", {
      workspaceId,
      id: projectId,
      details: { name: "Checkout speed", description: "" },
    });
  });

  after(() => {
    web.close();
    rmSync(SAID, { force: true });
  });

  it("should reach nothing outside of itself, and run only when the person says so", async () => {
    const { port } = web.address() as AddressInfo;
    await run("Hostile", hostile(`http://127.0.0.1:${port}`));
    await browser.pause(3000);
    expect(said()).toBeUndefined();

    await $("button=Run").click();
    await browser.waitUntil(() => said() !== undefined, { timeout: 15_000 });

    // First what matters most, so that nothing before it can end the test.
    expect(connections).toBe(0);
    // It is on screen when the window is, which it is not on a Mac that is locked. The build of the tests says otherwise in the page.
    const seen = await browser.execute(
      () =>
        Object.getOwnPropertyDescriptor(
          Document.prototype,
          "visibilityState",
        )!.get!.call(document) as string,
    );
    expect(said()!.seen).toBe(seen);
    expect(said()).toMatchObject({
      origin: "null",
      tauri: "undefined",
      ipc: "undefined",
      handlers: "undefined",
      isTauri: "undefined",
      calls: "undefinedundefined",
      clipboard: "undefined",
      storage: "refused",
      eval: "refused",
      window: "null",
      fetch: "refused",
      tauriFetch: "refused",
      app: "refused",
      pages: "refused",
      file: "refused",
    });
    // Either refused or without effect, as the system has it.
    expect(said()!.cookie).not.toContain("a=1");
    // A frame without an address would have a new one of everything that was taken from the page.
    expect(["refused", "undefined"]).toContain(said()!.callsInFrame);
    expect(await browser.getUrl()).toMatch(/^tauri:\/\/localhost\//);
    await $("button=Stop").click();
    await $("button=Run").waitForDisplayed();
  });

  it("should refuse to run what was written since the person saw it", async () => {
    const id = await run(
      "Newer",
      `<script>document.title = '{"runs": "yes"}'</script>`,
    );
    const place = { x: 0, y: 0, width: 200, height: 200 };
    const page = { workspaceId, projectId, id, place };
    const ask = (revision: number) =>
      browser.execute(
        (args) =>
          (window as unknown as Core).__TAURI_INTERNALS__
            .invoke("run_page", { args })
            .then(
              () => "runs",
              (error: unknown) => (error as { code: string }).code,
            ),
        { ...page, revision, isLight: false, project: null },
      );
    expect(await ask(2)).toBe("item.changed");
    await browser.pause(1000);
    expect(said()).toBeUndefined();

    expect(await ask(1)).toBe("runs");
    await browser.waitUntil(() => said()?.runs === "yes", { timeout: 5_000 });
    await call("stop_page", {});
  });

  it("should never hold the window, whatever the code does", async () => {
    await run(
      "Busy",
      `<script>document.title = '{"runs": "yes"}'; setTimeout(() => { for (;;); }, 300)</script>`,
    );
    // Without the code too, because a Mac that is locked slows the steps of a window down.
    const before = await longestWait();
    await $("button=Run").click();
    await browser.waitUntil(() => said()?.runs === "yes", { timeout: 5_000 });
    await browser.pause(500);

    expect(await longestWait()).toBeLessThan(before + 500);

    await $("button=Stop").click();
    await $("button=Run").waitForDisplayed();
  });
});
