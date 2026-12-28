import { useMutation } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { PageToRun } from "../../../ipc/types/page-to-run";

/** Runs the code of a page, in the place of the one before. */
export const useRunPage = () =>
  useMutation({ mutationFn: (page: PageToRun) => call("run_page", page) });
