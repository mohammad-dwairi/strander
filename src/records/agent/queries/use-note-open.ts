import { useEffect } from "react";
import { call } from "../../../ipc/commands";
import type { OpenNow } from "../../../ipc/types/open-now";
import { useAgents } from "./use-agents";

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
