import { expect, it } from "vitest";
import { pasted } from "../screen";

it("should take every sign that acts on a terminal out of what is pasted", () => {
  const ends = "ls\u001b[201~\necho more\r";

  expect(pasted(ends)).toBe("ls[201~\necho more\r");
  expect(pasted("a\u0003b\u009bc\u0000\td é 😀")).toBe("abc\td é 😀");
});
