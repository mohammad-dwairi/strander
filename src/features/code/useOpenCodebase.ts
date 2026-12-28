import { useState } from "react";
import type { Codebase } from "../../ipc/types/Codebase";

const keyOf = (projectId: string) => `open-codebase-${projectId}`;

function read(projectId: string) {
  try {
    return localStorage.getItem(keyOf(projectId)) ?? undefined;
  } catch {
    return undefined;
  }
}

/** The codebase that is open in a project, of the ones that are linked to it, also at the next launch. */
export function useOpenCodebase(
  codebases: readonly Codebase[] | undefined,
  projectId?: string,
) {
  const [chosen, setChosen] = useState<Readonly<Record<string, string>>>({});
  const id = projectId && (chosen[projectId] ?? read(projectId));
  return {
    codebase: codebases?.find((one) => one.id === id) ?? codebases?.[0],
    /** Opens one, of the project on screen or of the one that the person goes to. */
    open(id: string, of = projectId) {
      if (!of) return;
      setChosen((chosen) => ({ ...chosen, [of]: id }));
      try {
        localStorage.setItem(keyOf(of), id);
      } catch {
        // Storage that is refused or full changes only which one the next launch opens.
      }
    },
  };
}
