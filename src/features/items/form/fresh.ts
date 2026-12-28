import { sentencesOf } from "../../../components/sentences";
import type { FreshPart } from "../../agents";

/** What apps at work have just written, by the names of the parts. */
export type Fresh = ReadonlyMap<string, FreshPart>;

/** Whether an app at work has just written one of these texts. */
export const isFresh = (
  part: FreshPart | undefined,
  ...texts: readonly string[]
) =>
  part !== undefined &&
  texts.some((text) =>
    sentencesOf(text).some(({ letters }) => part.letters.has(letters)),
  );
