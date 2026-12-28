import { useMutation } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { Copied } from "../../../ipc/types/copied";

/** Saves a copy where the person chooses, and says whether they did. */
export const useSaveCopy = () =>
  useMutation({
    mutationFn: (copy: { title: string; copy: Copied }) =>
      call("save_copy", copy),
  });
