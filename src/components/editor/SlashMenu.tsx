import type { EditorState } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
import { useLayoutEffect, useRef, useState } from "react";
import { Popover, type PopoverProps } from "react-aria-components";
import { Icon } from "../Icon";
import styles from "./Editor.module.css";
import { findKinds, type Offer } from "./kinds";
import { scaleOf } from "./scaleOf";
import { offerIn, pickKind, slashKey } from "./plugins";

export interface SlashMenuProps {
  readonly view: EditorView;
  readonly state: EditorState;
  readonly offer: Offer;
}

/** The room that the whole list takes, in pixels. */
const HEIGHT = 318;

/**
 * The kinds of block that can be added where "/" was typed. The cursor stays in the text, where the person goes on typing
 * to find one, so this is no menu of React Aria, which would take the focus: the text itself hears the keys.
 */
export function SlashMenu({ view, state, offer }: SlashMenuProps) {
  const slash = slashKey.getState(state);
  return slash ? (
    <Kinds
      key={slash.from}
      view={view}
      offer={offerIn(state, offer)}
      {...slash}
    />
  ) : null;
}

interface KindsProps {
  readonly view: EditorView;
  readonly offer: Offer;
  readonly from: number;
  readonly query: string;
  readonly chosen: number;
}

function Kinds({ view, offer, from, query, chosen }: KindsProps) {
  const anchor = useRef<HTMLSpanElement>(null);
  // Chosen once: a list that gets shorter as the person types would go from one side of the line to the other.
  const [placement] = useState<PopoverProps["placement"]>(() =>
    window.innerHeight - view.coordsAtPos(from).bottom < HEIGHT
      ? "top start"
      : "bottom start",
  );
  const list = useRef<HTMLUListElement>(null);
  // Before the popover looks where its anchor is.
  useLayoutEffect(() => {
    const element = anchor.current!;
    const page = element.offsetParent?.getBoundingClientRect();
    const { left, top, bottom } = view.coordsAtPos(from);
    const scale = scaleOf(element.offsetParent);
    element.style.left = `${(left - (page?.left ?? 0)) / scale}px`;
    element.style.top = `${(top - (page?.top ?? 0)) / scale}px`;
    element.style.height = `${(bottom - top) / scale}px`;
  }, [view, from]);
  useLayoutEffect(() => {
    list.current?.children[chosen]?.scrollIntoView?.({ block: "nearest" });
  }, [chosen]);

  return (
    <>
      <span ref={anchor} className={styles.anchor} />
      <Popover
        triggerRef={anchor}
        isOpen
        isNonModal
        placement={placement}
        shouldFlip={false}
        className={styles.popover}
        // A press in the list leaves the cursor where it is.
        onMouseDown={(event) => event.preventDefault()}
      >
        <ul
          ref={list}
          id={styles.kinds}
          role="listbox"
          aria-label="Add"
          className={styles.kinds}
        >
          {findKinds(offer, query).map((kind, place) => (
            <li
              key={kind.id}
              id={`${styles.kinds}-${place}`}
              role="option"
              aria-selected={place === chosen}
              className={styles.kind}
              onMouseMove={() => {
                if (place !== chosen)
                  view.dispatch(
                    view.state.tr.setMeta(slashKey, { chosen: place }),
                  );
              }}
              onClick={() => pickKind(view, kind)}
            >
              <Icon name={kind.icon} />
              <span>{kind.name}</span>
              {kind.typed && <kbd>{kind.typed}</kbd>}
            </li>
          ))}
        </ul>
      </Popover>
    </>
  );
}
