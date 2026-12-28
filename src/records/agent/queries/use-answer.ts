import { useMutation } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { Answer } from "../../../ipc/types/answer";

export const useAnswer = () =>
  useMutation({ mutationFn: (answer: Answer) => call("answer_agent", answer) });
