import { useMutation } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { ItemOfPlace } from "../../../ipc/types/item-of-place";
import { project } from "./cache";

/** The same for a page of HTML, which goes as it is. */
export const useSavePage = () =>
  useMutation({
    mutationFn: async (place: ItemOfPlace) => {
      const { title } = (await call("read_item", place)).details;
      const copy = { kind: "page", ...place, project: project() } as const;
      return call("save_copy", { title, copy });
    },
  });
