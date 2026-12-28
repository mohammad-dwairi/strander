import { browser } from "@wdio/globals";
import { mkdirSync } from "node:fs";

/** Keeps what the window shows, for a person who looks at the run when `STRANDER_E2E_PICTURES` names a folder. */
export async function picture(name: string) {
  const folder = process.env.STRANDER_E2E_PICTURES;
  if (!folder) return;
  mkdirSync(folder, { recursive: true });
  await browser.pause(300);
  await browser.saveScreenshot(`${folder}/${name}.png`);
}
