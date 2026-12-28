import { useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import { notificationsKey } from "./cache";

/** How long it takes until it is read again whether the person answered the system, in milliseconds. */
const SOON = 5000;

/** What the person is notified of on this Mac, and whether the system lets Strander. They can change that outside of it. */
export const useNotifications = () =>
  useQuery({
    queryKey: notificationsKey,
    queryFn: () => call("read_notifications", {}),
    refetchOnWindowFocus: "always",
    refetchInterval: ({ state }) =>
      state.data?.standing === "undecided" && SOON,
  }).data;
