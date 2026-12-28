import { useSyncExternalStore } from "react";
import { CopyView } from "../features/copies/CopyView";
import { useItem } from "../features/items/queries";
import type { Writings } from "../features/items/writings";
import type { ItemOfPlace } from "../ipc/types/ItemOfPlace";

export interface CopyingProps {
  readonly place: ItemOfPlace;
  readonly writings: Writings;
  readonly onClose: () => void;
}

/** A copy for others of the open document, as it is typed by now. */
export function Copying({ place, writings, onClose }: CopyingProps) {
  const { data } = useItem(place);
  const writing = useSyncExternalStore(writings.subscribe, writings.all).get(
    place.id,
  );
  const { title, content } = writing?.draft ?? data?.details ?? {};
  if (content?.kind !== "document") return null;
  return (
    <CopyView
      title={title!.trim() || writing?.saved.title || "No name"}
      text={content.text}
      onClose={onClose}
    />
  );
}
