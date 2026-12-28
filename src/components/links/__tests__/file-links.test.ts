import { describe, expect, it } from "vitest";
import { fileAddress, fileOf, noteOf } from "../file-links";

describe("a link to a file of the code", () => {
  it.each(["shop/a.rs", "my shop/src/Größe (1)/C#?.cs", "shop/100%/a+b&c.ts"])(
    "should lead back to %s",
    (file) => {
      expect(fileOf(fileAddress(file))).toBe(file);
    },
  );

  it("should leave out what it says beside the file", () => {
    expect(fileOf("strander://code/shop/a.rs?view=card#L3")).toBe("shop/a.rs");
  });

  it.each([
    "https://code/shop/a.rs",
    "strander://tracker/shop/a.rs",
    "strander://code/shop",
    "strander://code/shop/",
    "strander://code//etc/passwd",
    "strander://code/shop/../a",
    "strander://code/shop/%2e%2e/a",
    "strander://code/shop/a%2Fb",
    "strander://code/shop/%00",
    "strander://code/shop/%",
    "",
  ])("should be none when it is %s", (href) => {
    expect(fileOf(href)).toBeUndefined();
  });

  it("should say after its words what they do not", () => {
    const file = "shop/src/Price.java";

    expect(noteOf(file, "Price.java", "there")).toBe("");
    expect(noteOf(file, "src/Price.java")).toBe("");
    expect(noteOf(file, "the cache", "there")).toBe(" (shop/src/Price.java)");
    expect(noteOf(file, "Price.java", "gone")).toBe(" (the file is gone)");
    expect(noteOf(file, "README.md", "gone")).toBe(
      " (shop/src/Price.java, the file is gone)",
    );
    expect(noteOf(file, "Price.java", "unlinked")).toBe(
      " (shop is not linked to this project)",
    );
  });
});
