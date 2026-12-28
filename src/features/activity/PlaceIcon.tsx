import { Icon } from "../../components/Icon";
import type { ActivityOfPlace } from "../../ipc/types/ActivityOfPlace";
import { KindIcon } from "../items/KindIcon";
import { KindMark, TrackerIcon } from "../trackers/Marks";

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
