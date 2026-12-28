import { useQuery } from "@tanstack/react-query";
import type { RecordOfWorkspace } from "../../../ipc/types/record-of-workspace";
import { lookUp } from "./cache";

/** What a link names and where it is, or null when the workspace has no such record. */
export const useLookedUp = (record: RecordOfWorkspace) =>
  useQuery(lookUp(record));
