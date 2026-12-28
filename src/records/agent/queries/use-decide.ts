import { useMutation } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { AgentDecision } from "../../../ipc/types/agent-decision";

export const useDecide = () =>
  useMutation({
    mutationFn: (decision: AgentDecision) => call("decide_agent", decision),
  });
