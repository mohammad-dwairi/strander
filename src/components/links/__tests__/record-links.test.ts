import { describe, expect, it } from "vitest";
import { recordAddress, recordAt } from "../record-links";

const id = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f";

describe("the address of a record", () => {
  it.each(["tracker", "ticket", "item", "project"] as const)(
    "should be read as it was written, for a %s",
    (kind) => {
      expect(recordAt(recordAddress({ kind, id }))).toEqual({ kind, id });
    },
  );

  it("should be read without what stands behind it", () => {
    const item = { kind: "item", id };
    expect(recordAt(`strander://item/${id}?show=open#top`)).toEqual(item);
    expect(recordAt(`STRANDER://item/${id.toUpperCase()}/`)).toEqual(item);
  });

  it.each([
    undefined,
    null,
    "",
    `https://item/${id}`,
    `strander://code/${id}`,
    `strander://workspace/${id}`,
    "strander://item/",
    "strander://item/one",
    `strander://item/${id}/more`,
    `strander://item/../${id}`,
    ` strander://item/${id}`,
    `strander://user@item/${id}`,
  ])("should not be found in %s", (address) => {
    expect(recordAt(address)).toBeUndefined();
  });
});
