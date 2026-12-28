import { useMutation } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";

/** What the person says about the apps. What it changes comes with the next state. */
export const useTurnAccess = () =>
  useMutation({
    mutationFn: (isOn: boolean) => call("turn_agent_access", { isOn }),
  });
