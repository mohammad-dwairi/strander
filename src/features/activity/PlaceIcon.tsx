import type { ActivityOfPlace } from "../../ipc/types/ActivityOfPlace";
import { KindIcon } from "../items/KindIcon";
import { KindMark } from "../trackers/Marks";

/** The icon of what something was done in. */
export function PlaceIcon({ place }: { readonly place: ActivityOfPlace }) {
  return place.in === "item" ? (
    <KindIcon kind={place.kind} />
  ) : (
    <KindMark kind={place.kind} />
  );
}
