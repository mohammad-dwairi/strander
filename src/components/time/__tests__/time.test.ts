import { describe, expect, it } from "vitest";
import { typedTime } from "../time";

describe("a time that is typed", () => {
  it.each([
    ["9", "09:00"],
    ["9:30", "09:30"],
    ["0930", "09:30"],
    ["930", "09:30"],
    [" 14.30 ", "14:30"],
    ["2 pm", "14:00"],
    ["2:15PM", "14:15"],
    ["12 am", "00:00"],
    ["12 p.m.", "12:00"],
    ["23:59", "23:59"],
  ])("should be read from “%s”", (text, time) => {
    expect(typedTime(text)).toEqual({ text, time });
  });

  it.each(["24:00", "9:60", "9:3", "13 pm", "0 am", "soon", "9 to 10", "-9"])(
    "should not be read from “%s”",
    (text) => {
      expect(typedTime(text).time).toBeUndefined();
    },
  );

  it("should be none when nothing is typed", () => {
    expect(typedTime(" ").time).toBeNull();
  });
});
