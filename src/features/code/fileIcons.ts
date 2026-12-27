import {
  file,
  fileExtensions,
  fileNames,
  folder,
  folderNames,
} from "material-icon-theme/dist/material-icons.json";

const find = (names: Readonly<Record<string, string>>, name: string) =>
  // A file can be called "constructor".
  Object.hasOwn(names, name) ? names[name] : undefined;

/** The name of the icon of a file, by its whole name first and then by its longest ending. */
export function fileIcon(name: string) {
  const lower = name.toLowerCase();
  const whole = find(fileNames, lower);
  if (whole) return whole;
  for (
    let dot = lower.indexOf(".");
    dot >= 0;
    dot = lower.indexOf(".", dot + 1)
  ) {
    const icon = find(fileExtensions, lower.slice(dot + 1));
    if (icon) return icon;
  }
  return file;
}

export function folderIcon(name: string, isOpen: boolean) {
  const icon = find(folderNames, name.toLowerCase()) ?? folder;
  return isOpen ? `${icon}-open` : icon;
}

/** Where the picture of an icon is. The build puts them all beside the page. */
export const iconAddress = (icon: string) =>
  new URL(
    `../../../node_modules/material-icon-theme/icons/${icon}.svg`,
    import.meta.url,
  ).href;
