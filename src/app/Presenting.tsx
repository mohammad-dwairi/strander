import { useEffect, useSyncExternalStore } from "react";
import { Presentation } from "../components/presentation/Presentation";
import { useItem } from "../features/items/queries";
import type { Writings } from "../features/items/writings";
import {
  enterFullScreen,
  isFullScreen,
  leaveFullScreen,
} from "../ipc/commands";
import type { ItemOfPlace } from "../ipc/types/ItemOfPlace";

/** Fills the screen as long as it is there. A window that filled it before goes on to. */
function useWholeScreen(isWanted: boolean) {
  useEffect(() => {
    if (!isWanted) return;
    let isOver = false;
    const entering = isFullScreen().then((wasFull) => {
      if (wasFull || isOver) return false;
      enterFullScreen();
      return true;
    });
    return () => {
      isOver = true;
      void entering.then((hasEntered) => hasEntered && leaveFullScreen());
    };
  }, [isWanted]);
}

export interface PresentingProps {
  readonly place: ItemOfPlace;
  readonly writings: Writings;
  readonly onEnd: () => void;
}

/** The open document over the whole screen, as it is typed by now. One that cannot be read says so on its page. */
export function Presenting({ place, writings, onEnd }: PresentingProps) {
  const { data, error } = useItem(place);
  const writing = useSyncExternalStore(writings.subscribe, writings.all).get(
    place.id,
  );
  const { title, content } = writing?.draft ?? data?.details ?? {};
  const hasFailed = !content && error !== null;
  useEffect(() => {
    if (hasFailed) onEnd();
  }, [hasFailed, onEnd]);
  const isThere = content?.kind === "document";
  useWholeScreen(isThere);
  if (!isThere) return null;
  return (
    <Presentation
      title={title!.trim() || writing?.saved.title || "No name"}
      text={content.text}
      screens={content.screens}
      onEnd={onEnd}
    />
  );
}
