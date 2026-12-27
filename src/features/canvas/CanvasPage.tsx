import { Banner } from "../../components/Banner";
import { WritingField } from "../../components/WritingField";
import type { ItemOfPlace } from "../../ipc/types/ItemOfPlace";
import type { ItemSummary } from "../../ipc/types/ItemSummary";
import { FreshNote, useFreshNodes } from "../agents/AgentWork";
import { useWriting } from "../items/useWriting";
import type { Writings } from "../items/writings";
import { errorWords } from "../words";
import { Board } from "./Board";
import styles from "./CanvasPage.module.css";

export interface CanvasPageProps {
  readonly place: ItemOfPlace;
  /** Every item of its place. */
  readonly items: readonly ItemSummary[];
  readonly writings: Writings;
  readonly onOpen: (itemId: string) => void;
  /** Shows a page of the canvas over the whole screen. */
  readonly onPresent: (pageId: string) => void;
}

/** A canvas, whose board fills the page under its name. It saves itself as any other item does. */
export function CanvasPage({
  place,
  items,
  writings,
  onOpen,
  onPresent,
}: CanvasPageProps) {
  const { writing, failure, onRetry } = useWriting(place, writings);
  const { nodes: fresh, who } = useFreshNodes(place.id);
  const draft = writing?.draft;
  const content = draft?.content;
  return (
    <article className={styles.page}>
      {draft && (
        <header className={styles.header}>
          <div
            role="heading"
            aria-level={1}
            aria-label={draft.title.trim() || "No name"}
            className={styles.title}
          >
            <WritingField
              label="Name"
              isLine
              value={draft.title}
              onChange={(title) =>
                writings.change(place.id, { ...draft, title })
              }
              maxLength={120}
              placeholder="Name"
            />
          </div>
          <FreshNote part={who === undefined ? undefined : { who }} />
        </header>
      )}
      {failure && (
        <div className={styles.failure}>
          <Banner onRetry={onRetry}>{errorWords(failure)}</Banner>
        </div>
      )}
      {draft && content?.kind === "canvas" && (
        <Board
          place={place}
          canvas={content}
          fresh={fresh}
          onChange={({ nodes, edges, background }) =>
            writings.change(place.id, {
              ...draft,
              content: { kind: "canvas", nodes, edges, background },
            })
          }
          items={items.filter(
            ({ id, kind }) => id !== place.id && kind !== "scratch",
          )}
          writings={writings}
          onOpen={onOpen}
          onPresent={onPresent}
        />
      )}
    </article>
  );
}
