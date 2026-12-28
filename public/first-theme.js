/* global document, localStorage, matchMedia */

// Gives the page the theme that the person chose before anything of it is drawn, which a module comes too late for.
// `src/components/appearance.ts` keeps the choice, and gives the page all of its colours a moment later.
(() => {
  let chosen;
  try {
    chosen = localStorage.getItem("theme");
  } catch {
    // Storage that is refused leaves the page dark.
  }
  const isLight =
    chosen === "light" ||
    (chosen === "system" &&
      matchMedia("(prefers-color-scheme: light)").matches);
  document.documentElement.dataset.theme = isLight ? "light" : "dark";
})();
