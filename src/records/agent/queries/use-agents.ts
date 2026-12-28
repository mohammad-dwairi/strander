import { skipToken, useQuery } from "@tanstack/react-query";
import type { AgentsState } from "../../../ipc/types/agents-state";
import { agentsKey } from "./cache";

/** What is known of the apps that use Strander, or nothing until it is read. */
export const useAgents = () =>
  useQuery<AgentsState>({
    queryKey: agentsKey,
    queryFn: skipToken,
    gcTime: Infinity,
  }).data;
