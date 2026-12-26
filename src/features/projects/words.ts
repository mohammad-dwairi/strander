import type { CommandError } from "../../ipc/types/CommandError";
import type { Measure } from "../../ipc/types/Measure";

const numbers = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 6 });

export const numberWords = (value: number) => numbers.format(value);

/** How much of the way from its start to its target a measure has gone, from 0 to 1. */
export function progressOf({ start, current, target }: Measure) {
  const gone = (current - start) / (target - start);
  return Math.min(1, Math.max(0, gone));
}

const withUnit = (value: number, unit: string | null) =>
  [numberWords(value), unit].filter(Boolean).join(" ");

/** Where a measure is now: "4 of 9 steps ready" when it counts up from nothing, "610 ms" otherwise. */
export function measureWords({ start, current, target, unit }: Measure) {
  return start === 0 && target > 0
    ? `${numberWords(current)} of ${withUnit(target, unit)}`
    : withUnit(current, unit);
}

/** The same, with where it came from: "610 ms, from 940". */
export function measureStory(measure: Measure) {
  const words = measureWords(measure);
  return measure.start === 0 && measure.target > 0
    ? words
    : `${words}, from ${numberWords(measure.start)}`;
}

/** The letters of a project's mark: the first of its first two words, or the first two of its only one. */
export function initialsOf(name: string) {
  const words = name.match(/[\p{L}\p{N}]+/gu) ?? [name];
  const letters =
    words.length > 1
      ? words.slice(0, 2).map((word) => [...word][0])
      : [...words[0]].slice(0, 2);
  return letters.join("").toUpperCase();
}

const dayAndMonth = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
});
const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "long" });
const time = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
});

/** "Tuesday, 12 January" */
export const dayWords = (day: Date) =>
  `${weekday.format(day)}, ${dayAndMonth.format(day)}`;

/** The time for a moment of today, and the day for any other: "09:42" or "12 January", with the year when it is another. */
export function momentWords(moment: string, now: Date) {
  const then = new Date(moment);
  if (then.toDateString() === now.toDateString()) return time.format(then);
  const day = dayAndMonth.format(then);
  return then.getFullYear() === now.getFullYear()
    ? day
    : `${day} ${then.getFullYear()}`;
}

/** The same inside a sentence: "today at 09:42" or "on 12 January". */
export function sentenceMoment(moment: string, now: Date) {
  const isToday = new Date(moment).toDateString() === now.toDateString();
  return `${isToday ? "today at" : "on"} ${momentWords(moment, now)}`;
}

const reasons: Record<string, string> = {
  "project.not-found": "This project does not exist any more.",
  "project.changed":
    "This project changed after you opened it. Save again to keep what you wrote here.",
  "project.too-many":
    "Rover keeps 500 projects at most. Delete one that you no longer need first.",
  "project.newer-version":
    "A newer version of Rover saved your projects. Update Rover to open them.",
  "project.damaged":
    "The file with your projects is damaged, so Rover left it untouched. Restore projects.json from a backup, then try again.",
  "arguments.invalid":
    "Rover did not accept what you wrote. Check each field and try again.",
};

/** What a person can do about a failure. */
export function errorWords({ code, details }: CommandError) {
  const id = (details as { id?: unknown } | undefined)?.id;
  return (
    reasons[code] ??
    `Something went wrong in Rover. Try again.${typeof id === "string" ? ` The log has the details under ${id}.` : ""}`
  );
}
