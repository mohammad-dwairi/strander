import { createContext, type ReactNode, use, useMemo } from "react";
import type { Activity } from "../../ipc/types/Activity";
import type { Agent } from "../../ipc/types/Agent";
import { addedBy } from "../activity/changedParts";
import { useChangedTexts } from "../activity/queries";
import { momentWords } from "../words";
import { StateDot } from "./AgentPill";
import styles from "./Agents.module.css";
import { isAtWork, stateOf } from "./states";

/** How long what an app did is marked where it did it, in milliseconds, unless the app ends its work before. */
const FRESH = 30 * 60_000;

/** The most changes of one text that are marked in it. */
const MOST = 5;

interface Work {
  readonly workspaceId: string;
  readonly now: Date;
  /** The apps that are at work now. */
  readonly agents: readonly Agent[];
  /** What these did a short while ago and nobody took back, the last first. */
  readonly done: readonly Activity[];
}

const AgentWork = createContext<Work>({
  workspaceId: "",
  now: new Date(0),
  agents: [],
  done: [],
});

export interface AgentWorkProviderProps {
  readonly workspaceId: string;
  readonly now: Date;
  readonly agents: readonly Agent[];
  readonly activity: readonly Activity[];
  readonly children: ReactNode;
}

/** Lets every view of a record show what the apps do to it, without a view on the way that has to know of them. */
export function AgentWorkProvider({
  workspaceId,
  now,
  agents,
  activity,
  children,
}: AgentWorkProviderProps) {
  const work = useMemo(() => {
    const atWork = agents.filter((agent) => isAtWork(agent, now));
    const apps = new Set<string | null>(atWork.map(({ app }) => app));
    const done = activity.filter(
      ({ app, at, undoneBy }) =>
        apps.has(app) &&
        undoneBy === null &&
        now.getTime() - new Date(at).getTime() < FRESH,
    );
    return { workspaceId, now, agents: atWork, done };
  }, [workspaceId, now, agents, activity]);
  return <AgentWork value={work}>{children}</AgentWork>;
}

/** The dot beside the name of what an app works on now. */
export function AgentHere({ id }: { readonly id: string }) {
  const { agents, now } = use(AgentWork);
  const agent = agents.find(({ about }) => about?.place.id === id);
  if (!agent) return null;
  return (
    <span
      role="img"
      aria-label={`${agent.app} is here`}
      className={styles.here}
    >
      <StateDot state={stateOf(agent, now)} />
    </span>
  );
}

/** What an app at work did to a ticket last, for its card: "Moved by Claude Code, 10:31". Nothing when none did. */
export function useTicketNote(id: string) {
  const { done, now } = use(AgentWork);
  const last = done.find(({ place }) => place.id === id);
  if (!last) return undefined;
  const { did, app, at } = last;
  const verb =
    did.do === "move-to" || did.do === "reorder"
      ? "Moved"
      : did.do === "create"
        ? "Created"
        : "Changed";
  return `${verb} by ${app}, ${momentWords(at, now)}`;
}

/** What apps at work have just written in a part of an item. */
export interface FreshPart {
  /** Who it was and when: "Claude Code, 10:34". */
  readonly who: string;
  /** The letters of each new sentence, as `newSentences` gives them. */
  readonly letters: ReadonlySet<string>;
}

/** The same for the whole item, by the name of each part. */
export function useFreshParts(id: string): ReadonlyMap<string, FreshPart> {
  const { workspaceId, now, done } = use(AgentWork);
  const changes = useChangedTexts(
    done
      .filter(({ place, did }) => place.id === id && did.do === "change")
      .slice(0, MOST)
      .map((one) => ({ workspaceId, id: one.id })),
  );
  return useMemo(() => {
    const parts = new Map<string, FreshPart>();
    // The last one comes first, so it says who and when.
    for (const { app, at, states } of changes)
      for (const [name, letters] of addedBy(states)) {
        const { who, letters: known } = parts.get(name) ?? {
          who: `${app}, ${momentWords(at, now)}`,
          letters: [],
        };
        parts.set(name, { who, letters: new Set([...known, ...letters]) });
      }
    return parts;
  }, [changes, now]);
}

/** Who has just written in a part, beside its heading. */
export const FreshNote = ({ part }: { readonly part?: FreshPart }) =>
  part && <span className={styles.note}>{part.who}</span>;
