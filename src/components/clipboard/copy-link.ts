import { copyText } from "./copy-text";

/** Copies a link as it stands in a text, so that it is one again wherever it is pasted. */
export function copyLink(words: string, href: string) {
  const link = document.createElement("span");
  link.className = "selectable";
  const said = words.replace(/[\\[\]*_`<~]/g, "\\$&");
  link.textContent = `[${said}](${href})`;
  document.body.append(link);
  copyText(link.textContent, link);
  link.remove();
}
