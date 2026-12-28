import { use, useMemo } from "react";
import { changedNodes } from "../../../records/activity";
import { momentWords } from "../../../records/words";
import { AgentWork, useFreshChanges } from "./agent-work";

/** The nodes of a canvas that apps at work have just added or changed, and who was the last to do it. */
export function useFreshNodes(id: string) {
  const { now } = use(AgentWork);
  const changes = useFreshChanges(id);
  return useMemo(() => {
    const nodes = new Set(
      changes.flatMap(({ states }) => changedNodes(states)),
    );
    const [last] = changes;
    return {
      nodes,
      who:
        nodes.size > 0
          ? `${last.app}, ${momentWords(last.at, now)}`
          : undefined,
    };
  }, [changes, now]);
}
