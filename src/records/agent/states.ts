import type { Agent } from "../../ipc/types/agent";
import { momentWords, sentenceMoment } from "../words";

/** How long an app can be silent and still count as at work, in milliseconds. */
const SILENCE = 2 * 60_000;

/** What an app does here, the most urgent first. Of one that is quiet Strander knows nothing. */
const states = ["asking", "working", "finished", "quiet"] as const;

export type State = (typeof states)[number];

export function stateOf({ status, at, isHere }: Agent, now: Date): State {
  if (status.is !== "working") return status.is;
  const isSilent = now.getTime() - new Date(at).getTime() > SILENCE;
  return isSilent || !isHere ? "quiet" : "working";
}

/** Whether it is at work now, so that what it does is shown where it does it. */
export const isAtWork = (agent: Agent, now: Date) =>
  ["asking", "working"].includes(stateOf(agent, now));

/** A state in a few words, or in all of them where there is room. */
export function stateWords(agent: Agent, now: Date, isLong = false) {
  switch (stateOf(agent, now)) {
    case "asking":
      return "Needs your answer";
    case "working":
      return "Working";
    case "finished":
      return isLong ? `Finished ${sentenceMoment(agent.at, now)}` : "Finished";
    case "quiet":
      return isLong
        ? `Quiet since ${momentWords(agent.at, now)}. It did not say that it finished.`
        : `Quiet since ${momentWords(agent.at, now)}`;
  }
}

/** The agents with the most urgent one first, and among others the one that did something last. */
export const byUrgency = (agents: readonly Agent[], now: Date) =>
  [...agents].sort(
    (one, other) =>
      states.indexOf(stateOf(one, now)) - states.indexOf(stateOf(other, now)),
  );
