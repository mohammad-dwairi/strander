import { useState } from "react";
import { Editor } from "../../../components/editor";
import { isBlank, sectionWords } from "../../../records/item";
import { FreshNote } from "../../agents";
import styles from "../page/item-page.module.css";
import type { ItemFormProps } from "./item-form";
import { PlanForm } from "./plan-form";

export interface ContentFormProps extends ItemFormProps {
  /** Whether it is in a card of a canvas, where there is less room. */
  readonly isInCard?: boolean;
}

/** What an item says without its name. A canvas and a page of HTML have views of their own. */
export function ContentForm({
  draft,
  fresh,
  onChange,
  isInCard = false,
}: ContentFormProps) {
  const { content } = draft;
  // One that has nothing written in it is there to be written.
  const [wasBlank] = useState(() => isBlank(content));
  if (content.kind === "canvas" || content.kind === "page") return null;
  if (content.kind === "plan")
    return (
      <PlanForm
        plan={content}
        fresh={fresh}
        wasBlank={wasBlank}
        isInCard={isInCard}
        onChange={(content) => onChange({ ...draft, content })}
      />
    );
  const isScratch = content.kind === "scratch";
  const written = fresh?.get(sectionWords.text);
  const editor = (
    <Editor
      label={isScratch ? "Scratch" : sectionWords.text}
      text={content.text}
      onChange={(text) => onChange({ ...draft, content: { ...content, text } })}
      level={2}
      placeholder={`Write${isScratch ? " anything" : ""}, or press / to add something.`}
      maxLength={50_000}
      keepsLines={isScratch}
      hasScreens={!isScratch}
      isPage={!isInCard}
      isInCard={isInCard}
      autoFocus={wasBlank || isScratch || isInCard}
      marked={written?.letters}
    />
  );
  return (
    <>
      {written && (
        <p className={styles.fresh}>
          <FreshNote part={written} />
        </p>
      )}
      {editor}
    </>
  );
}
