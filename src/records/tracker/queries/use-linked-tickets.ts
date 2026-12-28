import { useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import { linkedKey } from "./cache";

/** The tickets that are linked to a plan, a document or a canvas. */
export function useLinkedTickets(
  workspaceId: string,
  projectId: string,
  itemId: string,
) {
  return useQuery({
    queryKey: [...linkedKey(projectId), itemId],
    queryFn: () =>
      call("list_linked_tickets", { workspaceId, projectId, itemId }),
  });
}
