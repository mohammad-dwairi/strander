import { useMutation, useQueryClient } from "@tanstack/react-query";
import { v7 as newId } from "uuid";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import type { Ticket } from "../../../ipc/types/ticket";
import type { TrackerAt } from "../../../ipc/types/tracker-at";
import { write } from "./cache";

/** Links tickets of any tracker to a pull request, and takes such a link away. */
export function useLinkPullRequest(codebase: CodebaseOfProject) {
  const cache = useQueryClient();
  const { workspaceId, projectId } = codebase;
  const at = (id: string): TrackerAt => ({ workspaceId, projectId, id });
  const onSuccess = (ticket: Ticket, of: { readonly trackerId: string }) =>
    write(cache, at(of.trackerId), ticket);
  return {
    link: useMutation({
      mutationFn: (of: {
        readonly trackerId: string;
        readonly ticketId: string;
        readonly number: number;
      }) =>
        call("link_pull_request", {
          tracker: at(of.trackerId),
          ticketId: of.ticketId,
          id: newId(),
          codebase,
          number: of.number,
        }),
      onSuccess,
    }),
    unlink: useMutation({
      mutationFn: (of: {
        readonly trackerId: string;
        readonly ticketId: string;
        readonly id: string;
      }) =>
        call("unlink_pull_request", {
          tracker: at(of.trackerId),
          ticketId: of.ticketId,
          id: of.id,
        }),
      onSuccess,
    }),
  };
}
