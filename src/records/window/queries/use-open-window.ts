import { useMutation } from "@tanstack/react-query";
import { call, noteOtherWindows } from "../../../ipc/commands";
import type { WindowStart } from "../../../ipc/types/window-start";

/** Opens another window, which begins at a place. */
export const useOpenWindow = () =>
  useMutation({
    mutationFn: (start: WindowStart) => {
      // It is told of what is still being saved here.
      noteOtherWindows(true);
      return call("open_window", start);
    },
  });
