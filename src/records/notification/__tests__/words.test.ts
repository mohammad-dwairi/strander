import { describe, expect, it } from "vitest";
import type { NotificationsState } from "../../../ipc/types/notifications-state";
import { silenceWords, whenWords } from "../words";

const now = { today: "2027-01-13", clock: "09:42" };

describe("what a reminder does at its time", () => {
  it.each([
    ["2027-01-13", null, /past 9:00/],
    ["2027-01-14", null, /notified at 9:00/],
    ["2027-01-13", "09:42", /is over/],
    ["2027-01-13", "09:43", /notified then/],
    ["2027-01-14", "08:00", /notified then/],
  ])("should be said for %s at %s", (day, time, words) => {
    expect(whenWords({ day, time }, now)).toMatch(words);
  });
});

describe("why nothing notifies", () => {
  const state = (
    standing: NotificationsState["standing"],
    reminders = true,
  ): NotificationsState => ({ choices: { reminders, agents: true }, standing });

  it("should be said when the person turned it off, or macOS refuses", () => {
    expect(silenceWords(state("allowed", false))).toMatch(/are off/);
    expect(silenceWords(state("refused"))).toMatch(/System Settings/);
  });

  it("should not be said otherwise", () => {
    for (const standing of ["allowed", "undecided", "unavailable"] as const)
      expect(silenceWords(state(standing))).toBeUndefined();
    expect(silenceWords()).toBeUndefined();
  });
});
