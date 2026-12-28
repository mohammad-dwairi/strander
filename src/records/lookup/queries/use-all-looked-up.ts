import { useQueries } from "@tanstack/react-query";
import type { FoundRecord } from "../../../ipc/types/found-record";
import { lookUp } from "./cache";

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
