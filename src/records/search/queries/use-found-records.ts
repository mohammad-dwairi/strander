import { keepPreviousData, skipToken, useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CommandError } from "../../../ipc/types/command-error";
import type { FoundRecords } from "../../../ipc/types/found-records";
import { createTurns, type SearchPlace } from "./cache";

const inRecordTurn = createTurns();

/** The projects, items, trackers and tickets that have the words. Nothing is looked for without any. */
export function useFoundRecords(place: SearchPlace, sought?: string) {
  const { workspaceId, projectId } = place;
  return useQuery<FoundRecords, CommandError>({
    queryKey: ["find_records", workspaceId, projectId, sought],
    queryFn: sought
      ? ({ signal }) =>
          inRecordTurn(signal, () =>
            call("find_records", { workspaceId, projectId, sought }),
          )
      : skipToken,
    placeholderData: (before) =>
      sought ? keepPreviousData(before) : undefined,
    gcTime: 0,
  });
}
