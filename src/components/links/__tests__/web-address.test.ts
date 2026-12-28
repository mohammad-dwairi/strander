import { describe, expect, it } from "vitest";
import { typedAddress } from "../web-address";

describe("an address that a person typed", () => {
  it.each([
    ["https://web.invalid/a?b#c", "https://web.invalid/a?b#c"],
    ["web.invalid/a", "https://web.invalid/a"],
    ["www.web.invalid", "https://www.web.invalid"],
  ])("should be read of %s", (typed, address) => {
    expect(typedAddress(typed)).toBe(address);
  });

  it.each([
    "",
    "prices",
    "The end. Really",
    "and so on...",
    "javascript:alert(1.5)",
    "file:///etc/hosts.txt",
    "ada:secret@web.invalid",
  ])("should not be read of %s", (typed) => {
    expect(typedAddress(typed)).toBeUndefined();
  });
});
