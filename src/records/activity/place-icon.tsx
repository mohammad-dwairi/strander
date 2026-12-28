import { Icon } from "../../components/controls";
import type { ActivityOfPlace } from "../../ipc/types/activity-of-place";
import { KindIcon } from "../item";
import { KindMark, TrackerIcon } from "../tracker";

/** The icon of what something was done in. */
export function PlaceIcon({ place }: { readonly place: ActivityOfPlace }) {
  switch (place.in) {
    case "item":
      return <KindIcon kind={place.kind} />;
    case "ticket":
      return <KindMark kind={place.kind} />;
    case "tracker":
      return <TrackerIcon />;
    case "reminder":
      return <Icon name="clock" />;
    case "pull-request":
      return <Icon name="pull-request" />;
    case "announcement":
      return <Icon name="announcement" />;
    case "workspace":
      return <Icon name="home" />;
    default:
      return <Icon name="folder" />;
  }
}
