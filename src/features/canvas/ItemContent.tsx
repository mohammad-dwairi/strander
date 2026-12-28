import { useSyncExternalStore } from "react";
import { Markdown } from "../../components/markdown/Markdown";
import type { Canvas } from "../../ipc/types/Canvas";
import type { CanvasNode } from "../../ipc/types/CanvasNode";
import type { ItemOfPlace } from "../../ipc/types/ItemOfPlace";
import type { ItemSummary } from "../../ipc/types/ItemSummary";
import type { PlanDraft } from "../items/draft";
import { draftOf } from "../items/draft";
import { ContentForm } from "../items/ItemForm";
import { sectionWords } from "../items/kindWords";
import { useItem, useItems } from "../items/queries";
import { useWriting } from "../items/useWriting";
import type { Writings } from "../items/writings";
import { PageFrame } from "../pages/PageFrame";
import { errorWords } from "../words";
import styles from "./ItemContent.module.css";
import { boundsOf, curveBetween, endsOf } from "./geometry";

export interface ItemContentProps {
  readonly place: ItemOfPlace;
  readonly writings: Writings;
  /** Whether a canvas has its words, where it is large enough for some of them to be read. */
  readonly hasWords?: boolean;
}

/** What an item says, as it is now, also when it is being written elsewhere in the window. */
export function ItemContent({
  place,
  writings,
  hasWords = false,
}: ItemContentProps) {
  const { data: item, error } = useItem(place);
  const writing = useSyncExternalStore(writings.subscribe, writings.all).get(
    place.id,
  );
  const draft = writing?.draft ?? (item && draftOf(item.details));
  if (!draft)
    return error && <p className={styles.nothing}>{errorWords(error)}</p>;
  const { content } = draft;
  if (content.kind === "canvas")
    return <SmallBoard canvas={content} place={place} hasWords={hasWords} />;
  if (content.kind === "page")
    return (
      item && (
        <PageFrame
          place={place}
          title={item.details.title}
          revision={item.revision}
          isPicture
        />
      )
    );
  if (content.kind === "plan") return <PlanText plan={content} />;
  return content.text ? (
    <Markdown text={content.text} level={2} />
  ) : (
    <p className={styles.nothing}>Nothing is written in it yet.</p>
  );
}

/** A plan or a document to write in, in the place of what it says. It saves itself, as in its own tab. */
export function ItemWriting({ place, writings }: ItemContentProps) {
  const { writing, failure } = useWriting(place, writings, { endsHere: true });
  return (
    <div className={styles.writing}>
      {failure && <p role="alert">{errorWords(failure)}</p>}
      {writing && (
        <ContentForm
          draft={writing.draft}
          isInCard
          onChange={(draft) => writings.change(place.id, draft)}
        />
      )}
    </div>
  );
}

/** The written sections of a plan. In its own tab it has the empty ones too. */
function PlanText({ plan }: { readonly plan: PlanDraft }) {
  const text = (name: "goal" | "approach" | "openQuestions") =>
    plan[name] && (
      <section>
        <h2 className={styles.heading}>{sectionWords[name]}</h2>
        <Markdown text={plan[name]} level={3} />
      </section>
    );
  const { decisions, steps } = plan;
  const isEmpty =
    !plan.goal &&
    !plan.approach &&
    !plan.openQuestions &&
    decisions.length + steps.length === 0;
  if (isEmpty)
    return <p className={styles.nothing}>Nothing is written in it yet.</p>;
  return (
    <div className={styles.plan}>
      {text("goal")}
      {text("approach")}
      {decisions.length > 0 && (
        <section>
          <h2 className={styles.heading}>{sectionWords.decisions}</h2>
          <ul className={styles.list}>
            {decisions.map(({ title, why }, at) => (
              <li key={at}>
                <span className={styles.decision}>{title}</span>
                {why && <p>{why}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {steps.length > 0 && (
        <section>
          <h2 className={styles.heading}>{sectionWords.steps}</h2>
          <ol className={styles.list}>
            {steps.map((step, at) => (
              <li key={at}>{step}</li>
            ))}
          </ol>
        </section>
      )}
      {text("openQuestions")}
    </div>
  );
}

/** The words of a node without the signs of Markdown at the start of its lines and around its words. */
function wordsOf(node: CanvasNode, items?: readonly ItemSummary[]) {
  switch (node.type) {
    case "text":
    case "page":
      return node.text
        .replace(/^[ \t]*(#{1,6}|[-*+>]|\d+\.)[ \t]+/gm, "")
        .replace(/\*\*|~~|`/g, "")
        .slice(0, 400);
    case "group":
      return node.label;
    case "shape":
      return node.name;
    case "item":
      return items?.find(({ id }) => id === node.itemId)?.title ?? "";
  }
}

/** Another canvas, small and whole: where things are is seen, and their words where these are asked for. */
function SmallBoard({
  canvas: { nodes, edges },
  place,
  hasWords,
}: {
  readonly canvas: Canvas;
  readonly place: ItemOfPlace;
  readonly hasWords: boolean;
}) {
  const items = useItems(
    place.workspaceId,
    hasWords ? place.projectId : undefined,
  );
  const all = boundsOf(nodes);
  if (!all) return <p className={styles.nothing}>Nothing is on it yet.</p>;
  const boxes = new Map(nodes.map((node) => [node.id, node]));
  const margin = 20;
  return (
    <svg
      role="img"
      aria-label={`${nodes.length} cards and groups`}
      className={styles.board}
      viewBox={[
        all.x - margin,
        all.y - margin,
        all.width + 2 * margin,
        all.height + 2 * margin,
      ].join(" ")}
    >
      {nodes
        .toSorted(
          (a, b) => Number(b.type === "group") - Number(a.type === "group"),
        )
        .map((node) => {
          const { id, type, colour, x, y, width, height } = node;
          const words = hasWords && wordsOf(node, items.data);
          return (
            <g key={id} data-colour={colour ?? undefined}>
              <rect
                data-type={type}
                className={styles.box}
                {...{ x, y, width, height }}
                rx="8"
              />
              {words && (
                <foreignObject {...{ x, y, width, height }}>
                  <p data-type={type} className={styles.words}>
                    {words}
                  </p>
                </foreignObject>
              )}
            </g>
          );
        })}
      {edges.map((edge) => {
        const ends = endsOf(
          edge,
          boxes.get(edge.fromNode)!,
          boxes.get(edge.toNode)!,
        );
        return (
          <path
            key={edge.id}
            data-colour={edge.colour ?? undefined}
            className={styles.edge}
            d={curveBetween(ends.from, ends.to, edge.bends).path}
          />
        );
      })}
    </svg>
  );
}
