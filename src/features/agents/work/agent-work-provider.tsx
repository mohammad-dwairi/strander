import { type ReactNode, useMemo } from "react";
import type { Activity } from "../../../ipc/types/activity";
import type { Agent } from "../../../ipc/types/agent";
import type { Claim } from "../../../ipc/types/claim";
import { isAtWork } from "../../../records/agent";
import { AgentWork } from "./agent-work";

/** How long what an app did is marked where it did it, in milliseconds, unless the app ends its work before. */
const FRESH = 30 * 60_000;

export interface AgentWorkProviderProps {
  readonly workspaceId: string;
  readonly now: Date;
  readonly agents: readonly Agent[];
  readonly activity: readonly Activity[];
  readonly claims: readonly Claim[];
  readonly children: ReactNode;
}

/** Lets every view of a record show what the apps do to it, without a view on the way that has to know of them. */
export function AgentWorkProvider({
  workspaceId,
  now,
  agents,
  activity,
  claims,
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
    return { workspaceId, now, agents: atWork, done, claims };
  }, [workspaceId, now, agents, activity, claims]);
  return <AgentWork value={work}>{children}</AgentWork>;
}
