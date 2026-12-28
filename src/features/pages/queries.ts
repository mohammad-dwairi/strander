import { useMutation } from "@tanstack/react-query";
import { call } from "../../ipc/commands";
import type { PagePlace } from "../../ipc/types/PagePlace";
import type { PageToRun } from "../../ipc/types/PageToRun";

/** Runs the code of a page, in the place of the one before. */
export const useRunPage = () =>
  useMutation({ mutationFn: (page: PageToRun) => call("run_page", page) });

/** Says where the page that runs is by now, or that something is above it. */
export const placePage = (place: PagePlace | null) =>
  call("place_page", { place });

export const stopPage = () => call("stop_page", {});
