import { type ReactNode, useEffect, useRef, useSyncExternalStore } from "react";
import { Banner } from "../../components/Banner";
import { Markdown } from "../../components/markdown/Markdown";
import type { ItemOfPlace } from "../../ipc/types/ItemOfPlace";
import type { Item } from "../../ipc/types/Item";
import type { Plan } from "../../ipc/types/Plan";
import type { Section as SectionName } from "../../ipc/types/Section";
import { errorWords } from "../words";
import { ItemForm } from "./ItemForm";
import styles from "./ItemPage.module.css";
import { sectionWords } from "./kindWords";
import { useItem } from "./queries";
import type { Writings } from "./writings";

export interface ItemPageProps {
  readonly place: ItemOfPlace;
  readonly writings: Writings;
}

/** A plan or a note: to read, or to write while the person does. A scratch is there to write from the start. */
export function ItemPage({ place, writings }: ItemPageProps) {
  const item = useItem(place);
  const writing = useSyncExternalStore(writings.subscribe, writings.all).get(
    place.id,
  );
  const hasStarted = useRef(false);
  const scratch =
    item.data?.details.content.kind === "scratch" ? item.data : undefined;
  // Once: what ends after that was left, and only its view is still here.
  useEffect(() => {
    if (!scratch || hasStarted.current) return;
    hasStarted.current = true;
    writings.start(place.workspaceId, scratch);
  }, [scratch, place.workspaceId, writings]);
  if (writing)
    return (
      <div className={styles.page}>
        {writing.error && (
          <Banner onRetry={() => void writings.retry(place.id)}>
            {errorWords(writing.error)}
          </Banner>
        )}
        <ItemForm
          draft={writing.draft}
          onChange={(draft) => writings.change(place.id, draft)}
        />
      </div>
    );
  return (
    <article className={styles.page}>
      {item.error && (
        <Banner onRetry={() => void item.refetch()}>
          {errorWords(item.error)}
        </Banner>
      )}
      {item.data && !scratch && <Reading item={item.data} />}
    </article>
  );
}

function Reading({ item }: { readonly item: Item }) {
  const { title, content } = item.details;
  return (
    <>
      <h1 className={`selectable ${styles.title}`}>{title}</h1>
      {content.kind === "plan" ? (
        <PlanSections plan={content} />
      ) : content.kind === "note" && content.text ? (
        <Markdown text={content.text} level={2} />
      ) : (
        <Nothing />
      )}
    </>
  );
}

/** Every plan has the same sections in the same order, also the ones without words so far. */
function PlanSections({ plan }: { readonly plan: Plan }) {
  const { goal, approach, decisions, steps, openQuestions } = plan;
  return (
    <>
      <Section name="goal">
        {goal && <Markdown text={goal} level={3} />}
      </Section>
      <Section name="approach">
        {approach && <Markdown text={approach} level={3} />}
      </Section>
      <Section name="decisions">
        {decisions.length > 0 && (
          <ul className={styles.decisions}>
            {decisions.map(({ title, why, insteadOf }, place) => (
              <li key={place} className={styles.decision}>
                <h3 className={`selectable ${styles.decided}`}>
                  {title ?? "A decision without a title"}
                </h3>
                <Reason name="Why" text={why || "No reason yet."} />
                {insteadOf && <Reason name="Instead of" text={insteadOf} />}
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section name="steps">
        {steps.length > 0 && (
          <ol className={styles.steps}>
            {steps.map((step, place) => (
              <li key={place} className={styles.step}>
                <span aria-hidden className={styles.number}>
                  {place + 1}
                </span>
                <span className="selectable">{step}</span>
              </li>
            ))}
          </ol>
        )}
      </Section>
      <Section name="openQuestions">
        {openQuestions && <Markdown text={openQuestions} level={3} />}
      </Section>
    </>
  );
}

function Section({
  name,
  children,
}: {
  readonly name: SectionName;
  readonly children: ReactNode;
}) {
  return (
    <section>
      <h2 className={styles.heading}>{sectionWords[name]}</h2>
      {children || <Nothing />}
    </section>
  );
}

function Reason({
  name,
  text,
}: {
  readonly name: string;
  readonly text: string;
}) {
  return (
    <div className={styles.reason}>
      <span className={styles.reasonName}>{name}</span>
      <span className={`selectable ${styles.reasonText}`}>{text}</span>
    </div>
  );
}

const Nothing = () => <p className={styles.nothing}>Nothing here yet.</p>;
