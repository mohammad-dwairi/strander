import { call } from "../../../ipc/commands";
import type { PagePlace } from "../../../ipc/types/page-place";

/** Says where the page that runs is by now, or that something is above it. */
export const placePage = (place: PagePlace | null) =>
  call("place_page", { place });

export const stopPage = () => call("stop_page", {});
