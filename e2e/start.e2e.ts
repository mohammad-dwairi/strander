import { $, $$, browser, expect } from "@wdio/globals";
import { reload } from "./reload";

describe("the built app", () => {
  before(async () => {
    await browser.switchToWindow("main");
    // The other tests can have left another page.
    await reload();
  });

  it("should start with the choice of a workspace, or with one to create, as its core answers", async () => {
    // The title is there only once the core has answered the page.
    await $("main h1").waitForDisplayed();

    expect(await $$("[role=alert]").length).toBe(0);
  });
});
