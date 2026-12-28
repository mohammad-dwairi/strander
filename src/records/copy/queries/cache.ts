import type { Copied } from "../../../ipc/types/copied";

/** The colour of the project on screen, which a copy has too. */
export const project = () => document.documentElement.dataset.project ?? null;

/** Saves a document as the window drew it. */
export const documentCopy = (drawn: {
  html: string;
  style: string;
}): Copied => ({ kind: "document", ...drawn, project: project() });
