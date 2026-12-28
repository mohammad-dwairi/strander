import { useState } from "react";
import {
  keepOfWindow,
  readOfWindowOrFirst,
} from "../../components/window-storage";
import type { Codebase } from "../../ipc/types/codebase";

const keyOf = (projectId: string) => `open-codebase-${projectId}`;

export const keepOpenCodebase = (projectId: string, id: string) =>
  keepOfWindow(keyOf(projectId), id);

/**
 * The codebase that is open in a project, of the ones that are linked to it, also at the next launch. What is kept is read
 * once, so that another window changes nothing in this one.
 */
export function useOpenCodebase(
  codebases: readonly Codebase[] | undefined,
  projectId?: string,
) {
  const [chosen, setChosen] = useState<
    Readonly<Record<string, string | undefined>>
  >({});
  if (projectId && !(projectId in chosen))
    setChosen({
      ...chosen,
      [projectId]: readOfWindowOrFirst(keyOf(projectId)),
    });
  const id = projectId && chosen[projectId];
  return {
    codebase: codebases?.find((one) => one.id === id) ?? codebases?.[0],
    /** Opens one, of the project on screen or of the one that the person goes to. */
    open(id: string, of = projectId) {
      if (!of) return;
      setChosen((chosen) => ({ ...chosen, [of]: id }));
      keepOpenCodebase(of, id);
    },
  };
}
