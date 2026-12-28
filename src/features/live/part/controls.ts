import { createContext } from "react";
import type { LiveControls } from "../../../components/links";

/** The address of the link that a part is, and what can be done with it where the text is written. */
export const Controls = createContext<
  Partial<LiveControls> & { readonly href: string; readonly words: string }
>({ href: "", words: "" });
