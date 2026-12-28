import { describe, expect, it } from "vitest";
import { asCard, asLink, isLive } from "./live";

const item = "strander://item/0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f";

describe("a link that stays a link", () => {
  it.each([
    [item, `${item}?as=link`],
    [`${item}?show=open#top`, `${item}?show=open&as=link#top`],
    ["strander://code/shop/a.rs", "strander://code/shop/a.rs?as=link"],
  ])("should say so in %s, and be shown as a card again", (href, link) => {
    expect(isLive(href)).toBe(true);
    expect(asLink(href)).toBe(link);
    expect(isLive(link)).toBe(false);
    expect(asLink(link)).toBe(link);
    expect(asCard(link)).toBe(href);
  });

  it("should keep what else the address says", () => {
    expect(asCard(`${item}?as=link&show=open`)).toBe(`${item}?show=open`);
    expect(isLive(`${item}?alias=link`)).toBe(true);
  });

  it("should leave every other address as it is", () => {
    expect(asLink("https://web.invalid/")).toBe("https://web.invalid/");
    expect(isLive("https://web.invalid/")).toBe(false);
  });
});
