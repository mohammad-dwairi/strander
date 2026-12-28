import {
  file,
  fileExtensions,
  fileNames,
  folder,
  folderNames,
  light,
} from "material-icon-theme/dist/material-icons.json";

const find = (names: Readonly<Record<string, string>>, name: string) =>
  // A file can be called "constructor".
  Object.hasOwn(names, name) ? names[name] : undefined;

/**
 * The name of the icon of a file, by its whole name first and then by its longest ending. Some have another picture on a
 * light ground.
 */
export function fileIcon(name: string, isLight = false) {
  const lower = name.toLowerCase();
  const whole =
    (isLight ? find(light.fileNames, lower) : undefined) ??
    find(fileNames, lower);
  if (whole) return whole;
  for (
    let dot = lower.indexOf(".");
    dot >= 0;
    dot = lower.indexOf(".", dot + 1)
  ) {
    const ending = lower.slice(dot + 1);
    const icon =
      (isLight ? find(light.fileExtensions, ending) : undefined) ??
      find(fileExtensions, ending);
    if (icon) return icon;
  }
  return file;
}

export function folderIcon(name: string, isOpen: boolean, isLight = false) {
  const lower = name.toLowerCase();
  const names =
    isLight && (isOpen ? light.folderNamesExpanded : light.folderNames);
  const own = names ? find(names, lower) : undefined;
  if (own) return own;
  const icon = find(folderNames, lower) ?? folder;
  return isOpen ? `${icon}-open` : icon;
}

/** Where the picture of an icon is. The build puts them all beside the page. */
export const iconAddress = (icon: string) =>
  new URL(
    `../../../node_modules/material-icon-theme/icons/${icon}.svg`,
    import.meta.url,
  ).href;
