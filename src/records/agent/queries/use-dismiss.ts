import { useMutation } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";

export const useDismiss = () =>
  useMutation({ mutationFn: (id: string) => call("dismiss_agent", { id }) });
