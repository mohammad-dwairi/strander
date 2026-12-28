import { useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";

/** The apps on this Mac in which a file can be opened. */
export function useApps() {
  return useQuery({
    queryKey: ["apps"],
    queryFn: () => call("list_apps", {}),
    // They are asked for again with the next file: an app is seldom installed meanwhile.
    staleTime: 60_000,
  });
}
