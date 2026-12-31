---
paths:
  - "src-tauri/tauri*.json"
  - "src-tauri/build.rs"
  - "src-tauri/capabilities/**"
  - "src-tauri/permissions/**"
  - "src-tauri/src/window/**"
  - "src-tauri/src/no_network/**"
  - "src-tauri/src/e2e/**"
  - "src/app/pointer/**"
  - "index.html"
  - "public/**"
  - "vite.config.ts"
  - "e2e/**"
---

# The locks of the window

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- `src-tauri/src/window/mod.rs` creates every window, with the same locks, and nothing else does. Another one opens only when the person asks for it, by no text or link, and a launch opens those again that were open at the end of the last one.
  It begins at ids that its page looks up like any other. It allows navigation within the app's own origin and to the scheme of its pages of HTML only, and
  denies every new window and every device permission.
- Of the window's own commands the page has these: to drag it, to zoom it, to close it, and to ask and to set whether it
  fills the screen. macOS hides the window's three buttons in full screen, so `src/app/title-bar/window-controls.tsx` draws them
  there, and there alone.
- A drag from outside is refused by `src/app/pointer/use-refused-drops.ts`: files, links and text. Only a row of the contents or of the linked
  folders can be dropped, by its own type: the one in the contents, and on a canvas, which shows the item then, and the other in the linked folders, which take what the page itself remembers and never what the drag says. Tauri's own handler of drags is off for it, because it takes every drag before the page.
- The web view's own menu has "Reload" in it, which loses what is typed. `src/app/pointer/use-context-menu.ts` keeps it from the
  window, but where a text is written or words are selected: the menu there has "Copy" and "Paste" and no "Reload". In a
  debug build it has "Inspect Element" too.
- `app.security.csp` is always set: no inline script, no `eval`, no remote content, and no network but the core's IPC.
  `freezePrototype` is on. A `<style>` added while the app runs applies only with the nonce in the page's
  `csp-nonce` tag.
- Below that policy, `src-tauri/src/no_network` leads whatever the window sends to the network to a server that is not there, because WebKit can connect without a load. It is not there
  under `tauri dev`. Connections to this Mac itself get around it, so nothing relies on it alone.
- The capability grants permissions one by one, names the first window and those beside it, `window-*`, and never lists a `remote` address. Tauri's events are
  not granted.
- The tests in `e2e/` prove the content policy and the lock on navigation in the built app. On macOS the test server
  replaces what answers a new window and a device permission, so those two locks are not proved there.
- `e2e/` drives another app, `src-tauri/tauri.e2e.conf.json`, which keeps its files apart from a person's. Its window stays in front, because a Mac draws no
  other, and `src-tauri/src/e2e/unseen.js` gives its page the frames that do not come while another app is in full screen.
- That test server lets any program on the Mac run a script in the window. It is compiled in by the Cargo feature `e2e`
  alone, which does not compile without debug assertions, so no release has it. It listens on `127.0.0.1`, and only when
  the app is started with `TAURI_WEBDRIVER_PORT`.
