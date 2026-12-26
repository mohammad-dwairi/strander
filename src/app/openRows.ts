import { useCallback, useState } from "react";

/** The group of the scratches, which nobody made and nothing goes into. It is open until the person folds it. */
export const SCRATCHES = "scratches";
const FIRST: ReadonlySet<string> = new Set([SCRATCHES]);

const keyOf = (placeId: string) => `open-folders-${placeId}`;

function read(placeId: string): ReadonlySet<string> {
  try {
    const ids: unknown = JSON.parse(
      localStorage.getItem(keyOf(placeId)) ?? "null",
    );
    return Array.isArray(ids)
      ? new Set(ids.filter((id) => typeof id === "string"))
      : FIRST;
  } catch {
    return FIRST;
  }
}

function keep(placeId: string, open: ReadonlySet<string>) {
  try {
    localStorage.setItem(keyOf(placeId), JSON.stringify([...open]));
  } catch {
    // Storage that is refused or full changes only which folders the next launch opens.
  }
}

/** The ids of the folders that are open in the contents of a project, or of a workspace itself, also at the next launch. */
export function useOpenRows(placeId: string) {
  const [all, setAll] = useState<Record<string, ReadonlySet<string>>>({});
  const open = all[placeId] ?? read(placeId);
  const setOpen = (ids: ReadonlySet<string>) => {
    keep(placeId, ids);
    setAll({ ...all, [placeId]: ids });
  };
  /** Opens folders beside the ones that are open. */
  const reveal = useCallback(
    (ids: readonly string[]) =>
      setAll((all) => {
        const before = all[placeId] ?? read(placeId);
        if (ids.every((id) => before.has(id))) return all;
        const open = new Set([...before, ...ids]);
        keep(placeId, open);
        return { ...all, [placeId]: open };
      }),
    [placeId],
  );
  return { open, setOpen, reveal };
}
