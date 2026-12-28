import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../ipc/commands";
import type { Copied } from "../../ipc/types/Copied";
import type { ItemOfPlace } from "../../ipc/types/ItemOfPlace";

/** The colour of the project on screen, which a copy has too. */
const project = () => document.documentElement.dataset.project ?? null;

/** Saves a copy where the person chooses, and says whether they did. */
export const useSaveCopy = () =>
  useMutation({
    mutationFn: (copy: { title: string; copy: Copied }) =>
      call("save_copy", copy),
  });

/** The same for a page of HTML, which goes as it is. */
export const useSavePage = () =>
  useMutation({
    mutationFn: async (place: ItemOfPlace) => {
      const { title } = (await call("read_item", place)).details;
      const copy = { kind: "page", ...place, project: project() } as const;
      return call("save_copy", { title, copy });
    },
  });

/** Saves a document as the window drew it. */
export const documentCopy = (drawn: {
  html: string;
  style: string;
}): Copied => ({ kind: "document", ...drawn, project: project() });

/** How long a copy waits for what it shows, in milliseconds. What is not there by then says so itself, or is empty. */
const PATIENCE = 8000;

/** Waits until everything that `drawn` shows was read, so that no copy goes without it. */
export function useWhenRead() {
  const cache = useQueryClient();
  return async (drawn: Element) => {
    const isReading = () =>
      drawn.querySelector('[aria-busy="true"]') !== null ||
      cache.isFetching({
        predicate: ({ state }) => state.status === "pending",
      }) > 0;
    const end = Date.now() + PATIENCE;
    while (isReading() && Date.now() < end)
      await new Promise((resolve) => setTimeout(resolve, 50));
  };
}

/** Opens the dialog of the system to print the window. */
export const usePrint = () =>
  useMutation({ mutationFn: () => call("print_copy", {}) });
