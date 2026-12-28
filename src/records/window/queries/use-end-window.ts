import { useMutation } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";

/** Ends this window. The page is gone with it. */
export const useEndWindow = () =>
  useMutation({ mutationFn: () => call("end_window", {}) });
