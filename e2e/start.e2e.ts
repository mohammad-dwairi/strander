import { $, $$, browser, expect } from "@wdio/globals";
import { reload } from "./reload";

describe("the built app", () => {
  before(async () => {
    await browser.switchToWindow("main");
    // The other tests can have left another page.
    await reload();
  });

  it("should be in Personal at the first start, with nothing to choose, and keep it as it is", async () => {
    await browser.execute(() => localStorage.removeItem("last-workspace"));
    await reload();
    const workspace = $("button[aria-label='Workspace: Personal']");
    await workspace.waitForDisplayed();

    await expect($("input[aria-label='Write something down']")).toBeDisplayed();
    expect(await $$("[role=alert]").length).toBe(0);
    await workspace.click();
    await expect($("[role=menu]")).not.toHaveText(
      expect.stringContaining("Rename") as unknown as string,
    );
    await browser.keys("Escape");
  });
});
