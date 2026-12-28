import { useMutation } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { AgentInPersonal } from "../../../ipc/types/agent-in-personal";

export const useAllowPersonal = () =>
  useMutation({
    mutationFn: (say: AgentInPersonal) => call("allow_personal", say),
  });
