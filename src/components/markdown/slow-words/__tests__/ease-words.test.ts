import type { Root, RootContent } from "hast";
import { describe, expect, it } from "vitest";
import { easeWords } from "../ease-words";

/** The pieces that a text is in afterwards, with a stroke for each place where a line may end inside a word. */
function piecesOf(value: string) {
  const tree: Root = { type: "root", children: [{ type: "text", value }] };
  easeWords(tree);
  return tree.children.map((child: RootContent) =>
    "value" in child ? child.value : "|",
  );
}

const megabyte = 1_048_576;

const fill = (part: string, bytes = megabyte) =>
  part.repeat(bytes / new TextEncoder().encode(part).length);

describe("easeWords", () => {
  it.each([
    ["words", "The desktop reads again every record. "],
    [
      "Arabic with numbers and names",
      "يقرأ التطبيق كل سجل 12 مرة عبر Strander. ",
    ],
    ["Thai with Latin names", "แอปใช้Stranderเพื่ออ่านบันทึกทุกรายการอีกครั้ง "],
    ["Khmer that says where its words end", "កម្មវិធី\u200bអាន\u200bកំណត់ត្រា\u200b"],
  ])("should leave a megabyte of %s as it is", (_, part) => {
    const text = fill(part);

    expect(piecesOf(text)).toEqual([text]);
  });

  it("should let a line end after each thousand characters of a word, and after each fifty of one that joins", () => {
    const image = "x".repeat(2500);
    const arabic = "ب".repeat(120);

    expect(piecesOf(`one ${image} two ${arabic}`)).toEqual([
      "one ",
      ...["x".repeat(1000), "|", "x".repeat(1000), "|", "x".repeat(500)],
      " two ",
      ...["ب".repeat(50), "|", "ب".repeat(50), "|", "ب".repeat(20)],
      "",
    ]);
  });

  it("should cut an address between its words, and never where two letters join", () => {
    const address =
      "https://ar.wikipedia.org/wiki/الذكاء_الاصطناعي_التوليدي_في_التعليم";

    expect(piecesOf(address)).toEqual([
      "",
      "https://ar.wikipedia.org/wiki/الذكاء_الاصطناعي_",
      "|",
      "التوليدي_في_التعليم",
      "",
    ]);
  });

  it.each(["฿500", "❤️", "👍🏽", "🇹🇭", "ปี٢٠٢٦"])(
    "should leave the letters of a Thai sentence with %s in it together",
    (sign) => {
      const thai = "ฉันซื้อหนังสือเล่มนี้และอ่านจบแล้วในสามวันที่บ้านของเพื่อน";
      const text = `${thai}${sign}${thai}${thai}`;

      const pieces = piecesOf(text);

      expect(pieces.filter((piece) => piece !== "|").join("")).toBe(text);
      expect(pieces.join("")).not.toMatch(/\p{sc=Thai}\|\p{sc=Thai}/u);
    },
  );

  it.each(["🇹🇭", "👍🏽", "❤️", "👩‍👧"])(
    "should keep %s whole, wherever in a word it stands",
    (sign) => {
      for (let before = 40; before <= 60; before++) {
        const text = "ب".repeat(before) + sign + "ب".repeat(60);

        expect(piecesOf(text).join("")).toContain(sign);
      }
    },
  );

  it("should not start a line with what closes a Thai sentence", () => {
    const thai = "ฉันซื้อหนังสือเล่มนี้และอ่านจบแล้วในสามวันที่บ้านของเพื่อน";

    expect(piecesOf(`${thai}฿500!”${thai}${thai}`)).toEqual([
      "",
      `${thai}฿500!”`,
      "|",
      `${thai}${thai}`,
      "",
    ]);
  });

  it("should keep an accent with its letter, and a sign of two halves whole", () => {
    const pieces = piecesOf("e\u0301".repeat(80) + " " + "😀".repeat(1500));

    const parts = pieces.filter((piece) => piece !== "|");
    expect(parts.join("")).toBe("e\u0301".repeat(80) + " " + "😀".repeat(1500));
    expect(parts.some((part) => /^\p{M}|^\p{Surrogate}/u.test(part))).toBe(
      false,
    );
  });

  it("should cut a word of nothing but marks too", () => {
    expect(piecesOf("\u0301".repeat(120))).toHaveLength(7);
  });

  it.each([
    ["mix Thai with marks", "ก\u0301"],
    ["mix Thai with Hebrew", "กא"],
    ["go from one direction to the other at each word", "a א "],
    ["turn the direction by signs", "a\u202eb\u202c"],
  ])("should refuse a megabyte of words that %s", (_, part) => {
    expect(() => piecesOf(fill(part))).toThrow(RangeError);
  });
});
