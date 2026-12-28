import { useMutation } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";

/** Opens the page where GitHub gives `gh`, in the person's browser. */
export function useOpenGhPage() {
  return useMutation({ mutationFn: () => call("open_gh_page", {}) });
}
