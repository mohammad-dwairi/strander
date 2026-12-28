import { useState } from "react";
import { Button } from "react-aria-components";
import type { Target } from "../../../records/tracker";
import styles from "./board-view.module.css";
import { STEP } from "./view-props";

/** How much of each list is drawn, so that one with thousands of tickets does not hold the window. */
export function useShown() {
  const [steps, setSteps] = useState<Readonly<Record<string, number>>>({});
  const shown = (id: string) => STEP * (steps[id] ?? 1);
  return {
    shown,
    button: ({ id, tickets }: Target) => {
      const left = tickets.length - shown(id);
      return (
        left > 0 && (
          <Button
            className={styles.more}
            onPress={() =>
              setSteps((steps) => ({ ...steps, [id]: (steps[id] ?? 1) + 1 }))
            }
          >
            Show {Math.min(left, STEP)} more of {left}
          </Button>
        )
      );
    },
  };
}
