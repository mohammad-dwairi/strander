import { Button } from "react-aria-components";
import type { Agent } from "../../ipc/types/Agent";
import styles from "./Agents.module.css";
import { byUrgency, stateOf, stateWords } from "./states";

export function StateDot({ state }: { readonly state: string }) {
  return <span aria-hidden data-state={state} className={styles.dot} />;
}

export interface AgentPillProps {
  readonly agents: readonly Agent[];
  readonly now: Date;
  /** Whether Activity is in sight, which it shows and hides. */
  readonly isActivityShown: boolean;
  readonly onPress: () => void;
}

/** The app that is at work, in the title bar: the one that needs the person first. */
export function AgentPill({
  agents,
  now,
  isActivityShown,
  onPress,
}: AgentPillProps) {
  const [first, ...others] = byUrgency(agents, now);
  if (!first) return null;
  const state = stateOf(first, now);
  return (
    <Button
      data-state={state}
      aria-expanded={isActivityShown}
      className={styles.pill}
      onPress={onPress}
    >
      <StateDot state={state} />
      <span className={styles.app}>{first.app}</span>
      <span className={styles.state}>{stateWords(first, now)}</span>
      {others.length > 0 && (
        <span className={styles.others}>and {others.length} more</span>
      )}
    </Button>
  );
}
