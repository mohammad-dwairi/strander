import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect } from "react";
import { call } from "../../ipc/commands";
import type { AgentDecision } from "../../ipc/types/AgentDecision";
import type { AgentInPersonal } from "../../ipc/types/AgentInPersonal";
import type { AgentsState } from "../../ipc/types/AgentsState";
import type { Answer } from "../../ipc/types/Answer";
import type { OpenNow } from "../../ipc/types/OpenNow";
import { readRecordsAgain } from "../activity/queries";

const agentsKey = ["agents"];

/** How long it takes until the core is asked again, so that what comes at once is drawn at once, in milliseconds. */
const PAUSE = 50;
/** The same after a failure. */
const LONG_PAUSE = 5000;

const pause = (time: number) =>
  new Promise((resolve) => setTimeout(resolve, time));

/** What is known of the apps that use Strander, or nothing until it is read. */
export const useAgents = () =>
  useQuery<AgentsState>({
    queryKey: agentsKey,
    queryFn: skipToken,
    gcTime: Infinity,
  }).data;

/**
 * Follows what apps do for as long as the window is open. The core answers once something is not as the page has it, so
 * nothing is asked while nothing happens.
 */
export function useWatchAgents() {
  const cache = useQueryClient();
  useEffect(() => {
    let isOver = false;
    const watch = async () => {
      let last: AgentsState | undefined;
      while (!isOver) {
        try {
          const version = last?.version ?? 0;
          const state = await call("watch_agents", { version });
          if (isOver) return;
          cache.setQueryData(agentsKey, state);
          if (last && state.changes !== last.changes)
            void readRecordsAgain(cache);
          last = state;
          await pause(PAUSE);
        } catch {
          await pause(LONG_PAUSE);
        }
      }
    };
    void watch();
    return () => {
      isOver = true;
    };
  }, [cache]);
}

/** What the person says about the apps. What it changes comes with the next state. */
export const useTurnAccess = () =>
  useMutation({
    mutationFn: (isOn: boolean) => call("turn_agent_access", { isOn }),
  });

export const useDecide = () =>
  useMutation({
    mutationFn: (decision: AgentDecision) => call("decide_agent", decision),
  });

export const useAllowPersonal = () =>
  useMutation({
    mutationFn: (say: AgentInPersonal) => call("allow_personal", say),
  });

export const useForget = () =>
  useMutation({ mutationFn: (app: string) => call("forget_agent", { app }) });

export const useAnswer = () =>
  useMutation({ mutationFn: (answer: Answer) => call("answer_agent", answer) });

export const useDismiss = () =>
  useMutation({ mutationFn: (id: string) => call("dismiss_agent", { id }) });

/** Tells the core what the person has open while apps can connect, so that "this file" means the same to both. */
export function useNoteOpen(open: OpenNow) {
  const isOn = useAgents()?.isOn ?? false;
  const said = JSON.stringify(open);
  useEffect(() => {
    if (!isOn) return;
    // An app that asks is told what was open before, and nothing else is wrong.
    const say = () =>
      call("note_open", JSON.parse(said) as OpenNow).catch(() => {});
    void say();
    // Of several windows it is the one that the person is in.
    window.addEventListener("focus", say);
    return () => window.removeEventListener("focus", say);
  }, [isOn, said]);
}
