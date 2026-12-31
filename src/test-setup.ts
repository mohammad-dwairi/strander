import { clearMocks } from '@tauri-apps/api/mocks'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// jsdom lays nothing out, and has no such measure of a range. The editor asks for it to scroll to the cursor.
if (typeof Range === 'function') {
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList
  Range.prototype.getBoundingClientRect = () => new DOMRect()
}

// Nor does it scroll or move anything, or say that something has another size.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
if (typeof Element === 'function') {
  Element.prototype.scrollIntoView = () => {}
  Element.prototype.animate = () => ({}) as Animation
}

afterEach(() => {
  cleanup()
  // Without it, the commands one test mocks would answer the next. A test that runs in Node has no window to clear.
  if (typeof window === 'object') {
    clearMocks()
    // React Aria keeps what it said to a screen reader in the page for seven seconds. It is labelled by the button of
    // the test before, which is gone, so that the next test would find an image without a name.
    for (const said of document.querySelectorAll('[data-live-announcer] > [role="log"]')) {
      said.replaceChildren()
    }
  }
})
