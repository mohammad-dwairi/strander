import type { CommandError } from "../../ipc/types/command-error";
import type { ItemsOfPlace } from "../../ipc/types/items-of-place";
import { useMoveRow, useSortFolder } from "./queries";
import type { Movable, Spot } from "./tree";

/** Moves an item or a folder of a place, or sorts a folder, and says why the last one stayed as it was. */
export function useMove(place: ItemsOfPlace) {
  const row = useMoveRow();
  const sorting = useSortFolder();
  const error: CommandError | null = row.error ?? sorting.error;
  const reset = () => {
    row.reset();
    sorting.reset();
  };
  return {
    error,
    reset,
    move(what: Movable, spot: Spot) {
      reset();
      row.mutate({ place, what, ...spot });
    },
    /** Sorts what is in a folder by name, or at the top level without one. */
    sort(id: string | null) {
      reset();
      sorting.mutate({ ...place, id });
    },
  };
}
