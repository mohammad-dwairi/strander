import { expect, it } from "vitest";
import { newSentences, sentencesOf } from "../sentences";

it("should part a line into its sentences, wherever they stand", () => {
  const line = "- [x] Ask *once*. Then wait!  Is it 0.5 s?";

  expect(sentencesOf(line).map(({ from, to }) => line.slice(from, to))).toEqual(
    ["Ask *once*.", "Then wait!", "Is it 0.5 s?"],
  );
  expect(sentencesOf(" … ")).toEqual([]);
});

it("should tell what is new in a text, and not what only stands elsewhere", () => {
  const before = "One call.\nIt is slow.\n\n- Measure it";
  const after =
    "* Measure it\n* Keep it open\n\nOne call. It is **slow**. It drops.";

  expect(newSentences(before, after)).toEqual(["Keepitopen", "Itdrops"]);
});

it("should read a sentence that goes on in the next line as one", () => {
  expect(
    newSentences("", "Keep the connection\nopen.\n1. One\n2. Two"),
  ).toEqual(["Keeptheconnectionopen", "One", "Two"]);
});
