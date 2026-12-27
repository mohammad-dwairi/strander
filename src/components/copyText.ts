/**
 * Puts a text on the clipboard, and says whether it is there. What shows it on screen is selected meanwhile, so that ⌘C
 * takes it when the web view refuses.
 */
export function copyText(text: string, shown: HTMLElement) {
  const put = (event: ClipboardEvent) => {
    event.clipboardData?.setData("text/plain", text);
    event.preventDefault();
  };
  document.getSelection()?.selectAllChildren(shown);
  document.addEventListener("copy", put, { once: true, capture: true });
  // The other way asks for a permission, and the window denies every one.
  const isCopied = document.execCommand("copy");
  document.removeEventListener("copy", put, { capture: true });
  return isCopied;
}
