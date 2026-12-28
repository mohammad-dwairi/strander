import { useIsLight } from "../../components/appearance";
import styles from "./file-icon.module.css";
import { fileIcon, folderIcon, iconAddress } from "./file-icons";

export interface FileIconProps {
  readonly name: string;
  readonly isFolder?: boolean;
  readonly isOpen?: boolean;
}

/** What a file is, at a glance, from the icons of the Material Icon Theme. The name beside it says the same. */
export function FileIcon({ name, isFolder, isOpen = false }: FileIconProps) {
  const isLight = useIsLight();
  const icon = isFolder
    ? folderIcon(name, isOpen, isLight)
    : fileIcon(name, isLight);
  return (
    <img
      alt=""
      width="16"
      height="16"
      draggable={false}
      src={iconAddress(icon)}
      className={styles.icon}
    />
  );
}
