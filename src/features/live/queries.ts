import { useQueries, useQuery } from "@tanstack/react-query";
import { call } from "../../ipc/commands";
import type { FoundRecord } from "../../ipc/types/FoundRecord";
import type { RecordOfWorkspace } from "../../ipc/types/RecordOfWorkspace";
import { recentKey } from "../lastSaved";

const lookUp = ({ workspaceId, id }: RecordOfWorkspace) => ({
  // Read again whenever something is saved: it can have another name then, or be gone.
  queryKey: [...recentKey(workspaceId), "looked-up", id],
  queryFn: () => call("look_up_record", { workspaceId, id }),
});

/** What a link names and where it is, or null when the workspace has no such record. */
export const useLookedUp = (record: RecordOfWorkspace) =>
  useQuery(lookUp(record));

/** The same for the links of a text, in their order, and nothing for one that is not known yet. */
export const useAllLookedUp = (workspaceId: string, ids: readonly string[]) =>
  useQueries({
    queries: ids.map((id) => lookUp({ workspaceId, id })),
    combine: dataOf,
  });

const dataOf = (
  results: readonly { readonly data?: FoundRecord | null }[],
): readonly (FoundRecord | null | undefined)[] =>
  results.map(({ data }) => data);
