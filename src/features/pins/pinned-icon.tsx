import type { Pin } from "../../ipc/types/pin";
import { KindIcon } from "../../records/item";
import { TrackerIcon } from "../../records/tracker";

export function PinnedIcon({ pin: { kind } }: { readonly pin: Pin }) {
  return kind === "tracker" ? <TrackerIcon /> : <KindIcon kind={kind} />;
}
