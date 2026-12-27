import { browser } from "@wdio/globals";

const AGAIN = 250;

/** When the page was loaded, or nothing while none answers: a question to a page that goes is lost. */
const loadedAt = () =>
  Promise.race([
    browser.execute(() => performance.timeOrigin).catch(() => undefined),
    new Promise<undefined>((resolve) =>
      setTimeout(() => resolve(undefined), 4 * AGAIN),
    ),
  ]);

/** Loads the page again, and waits until the new one is there: `refresh` comes back before the old one is gone. */
export async function reload() {
  const before = await browser.execute(() => performance.timeOrigin);
  await browser.refresh();
  await browser.waitUntil(
    async () => {
      const now = await loadedAt();
      return now !== undefined && now !== before;
    },
    { interval: AGAIN },
  );
}
