import { skipToken, useQuery } from "@tanstack/react-query";
import type { ChangeRef } from "../../../ipc/types/change-ref";
import { changeOf } from "./cache";

/** The text before and after a change, or nothing when it changed none. */
export const useChangedText = (change?: ChangeRef) =>
  useQuery(
    change
      ? changeOf(change)
      : { queryKey: ["change"], queryFn: skipToken, staleTime: Infinity },
  );
