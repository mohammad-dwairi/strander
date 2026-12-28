import { useMutation } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";

/** Opens the dialog of the system to print the window. */
export const usePrint = () =>
  useMutation({ mutationFn: () => call("print_copy", {}) });
