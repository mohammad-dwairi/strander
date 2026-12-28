import { useMutation } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";

export const useForget = () =>
  useMutation({ mutationFn: (app: string) => call("forget_agent", { app }) });
