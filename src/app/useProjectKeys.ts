import { useEffect } from "react";
import type { Project } from "../ipc/types/Project";

/** Goes to the next tab with ⌥⌘] and to the one before with ⌥⌘[, around the ends. The workspace has the first tab. */
export function useProjectKeys(
  projects: readonly Project[],
  openId: string | undefined,
  onGoTo: (id?: string) => void,
) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // The place of the key, because ⌥ changes the sign that it types.
      const step = { BracketRight: 1, BracketLeft: -1 }[event.code];
      if (
        !step ||
        !(event.metaKey || event.ctrlKey) ||
        !event.altKey ||
        event.shiftKey ||
        projects.length === 0
      )
        return;
      event.preventDefault();
      const tabs = [undefined, ...projects.map(({ id }) => id)];
      onGoTo(tabs.at((tabs.indexOf(openId) + step) % tabs.length));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [projects, openId, onGoTo]);
}
