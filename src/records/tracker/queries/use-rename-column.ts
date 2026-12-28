import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { ColumnName } from "../../../ipc/types/column-name";
import { readAll, writeTracker } from "./cache";

export function useRenameColumn() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (name: ColumnName) => call("rename_column", name),
    onSuccess: (tracker, name) => writeTracker(cache, name.tracker, tracker),
    onError: (_, { tracker }) => readAll(cache, tracker),
  });
}
