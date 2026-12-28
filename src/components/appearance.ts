import { useSyncExternalStore } from "react";
import type { Look } from "../ipc/types/Look";
import type { Width } from "../ipc/types/Width";

/** What the person can choose for the whole app. */
export const themes = [
  { id: "dark", name: "Dark" },
  { id: "light", name: "Light" },
  { id: "system", name: "Same as the Mac" },
] as const;

/** What they can choose for code. `codeThemes.css` has the colours of each, on a dark and on a light ground. */
export const codeThemes = [
  { id: "strander", name: "Strander" },
  { id: "github", name: "GitHub" },
  { id: "dracula", name: "Dracula" },
  { id: "one", name: "One" },
  { id: "solarized", name: "Solarized" },
  { id: "catppuccin", name: "Catppuccin" },
] as const;

/** How wide documents can be. `ItemPage.module.css` says what each one is. */
export const widths = [
  { id: "normal", name: "Normal" },
  { id: "wide", name: "Wide" },
  { id: "full", name: "Full width" },
] as const satisfies readonly { id: Width; name: string }[];

export type Theme = (typeof themes)[number]["id"];
export type CodeTheme = (typeof codeThemes)[number]["id"];

export interface Appearance {
  readonly theme: Theme;
  readonly codeTheme: CodeTheme;
  /** Whether documents have the grain of smooth paper, but for one that has a look of its own. */
  readonly hasTexture: boolean;
  /** Whether they have a cable at their side, with a strand to each thing that they show. */
  readonly hasCable: boolean;
  /** How wide they are. */
  readonly width: Width;
  /** Whether the title bar has the arrows that go back and forward. */
  readonly hasArrows: boolean;
}

/** `public/firstTheme.js` reads it too, before the page is there. */
const THEME = "theme";
const CODE_THEME = "code-theme";
const TEXTURE = "document-texture";
const CABLE = "document-cable";
const WIDTH = "document-width";
const ARROWS = "title-bar-arrows";

/** What a person turns on or leaves off, and what is off until they do. */
const switches = [{ id: "off" }, { id: "on" }] as const;
/** The same for what is on until they turn it off. */
const onSwitches = [{ id: "on" }, { id: "off" }] as const;

function kept<Id extends string>(
  key: string,
  choices: readonly { readonly id: Id }[],
) {
  try {
    const id = localStorage.getItem(key);
    return (choices.find((choice) => choice.id === id) ?? choices[0]).id;
  } catch {
    return choices[0].id;
  }
}

const read = (): Appearance => ({
  theme: kept(THEME, themes),
  codeTheme: kept(CODE_THEME, codeThemes),
  hasTexture: kept(TEXTURE, switches) === "on",
  hasCable: kept(CABLE, switches) === "on",
  width: kept(WIDTH, widths),
  hasArrows: kept(ARROWS, onSwitches) === "on",
});

let appearance = read();
const listeners = new Set<() => void>();

/** Tells of each change of a colour, until the function that it returns is called. */
export function onThemeChange(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

const root = document.documentElement;

/** Gives buttons and what is selected the colour of the project on screen. Without one they have Strander's own. */
export function showProjectColour(colour?: string) {
  if (colour) root.dataset.project = colour;
  else delete root.dataset.project;
  listeners.forEach((listener) => listener());
}

/** How many views show what goes on paper, which is light in either theme. */
let onPaper = 0;

/** Has the whole window light until the function that it returns is called. What the person chose stays chosen. */
export function showOnPaper() {
  onPaper++;
  show();
  return () => {
    onPaper--;
    show();
  };
}

const isLight = () => root.dataset.theme === "light";

function show() {
  const { theme, codeTheme } = appearance;
  const isMacLight = () =>
    window.matchMedia("(prefers-color-scheme: light)").matches;
  const chosen = theme === "system" ? (isMacLight() ? "light" : "dark") : theme;
  root.dataset.theme = onPaper > 0 ? "light" : chosen;
  root.dataset.code = codeTheme;
  for (const listener of listeners) listener();
}

/** Gives the page the colours that the person chose on this Mac, and goes along with the Mac when they chose that. */
export function showAppearance() {
  appearance = read();
  show();
  window
    .matchMedia("(prefers-color-scheme: light)")
    .addEventListener("change", show);
  // Another window chose something.
  window.addEventListener("storage", () => {
    appearance = read();
    show();
  });
}

function choose(change: Partial<Appearance>) {
  appearance = { ...appearance, ...change };
  show();
  try {
    localStorage.setItem(THEME, appearance.theme);
    localStorage.setItem(CODE_THEME, appearance.codeTheme);
    localStorage.setItem(TEXTURE, appearance.hasTexture ? "on" : "off");
    localStorage.setItem(CABLE, appearance.hasCable ? "on" : "off");
    localStorage.setItem(WIDTH, appearance.width);
    localStorage.setItem(ARROWS, appearance.hasArrows ? "on" : "off");
  } catch {
    // Storage that is refused or full changes only what the next launch looks like.
  }
}

export const chooseTheme = (theme: Theme) => choose({ theme });
export const chooseCodeTheme = (codeTheme: CodeTheme) => choose({ codeTheme });
export const chooseTexture = (hasTexture: boolean) => choose({ hasTexture });
export const chooseCable = (hasCable: boolean) => choose({ hasCable });
export const chooseWidth = (width: Width) => choose({ width });
export const chooseArrows = (hasArrows: boolean) => choose({ hasArrows });

export const useAppearance = () =>
  useSyncExternalStore(onThemeChange, () => appearance);

/** How a document looks: as the person chose for this one, and else as they have it for all. */
export function useLook(look: Look = {}) {
  const { hasTexture, hasCable, width } = useAppearance();
  return {
    hasTexture: look.texture ?? hasTexture,
    hasCable: look.cable ?? hasCable,
    width: look.width ?? width,
  };
}

/** The colour of the project on screen, or nothing where Strander has its own. */
export const useProjectColour = () =>
  useSyncExternalStore(onThemeChange, () => root.dataset.project);

/** Whether the app is light now. */
export const useIsLight = () => useSyncExternalStore(onThemeChange, isLight);
