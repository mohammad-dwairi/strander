import type { FC } from 'react'

import { useIsLight } from '@components/appearance'
import styles from './file-icon.module.css'
import { fileIcon, folderIcon, iconAddress } from './file-icons'

export interface FileIconProps {
  readonly name: string
  readonly isFolder?: boolean
  readonly isOpen?: boolean
  /** How wide and high it is drawn, in pixels. */
  readonly size?: number
}

/** What a file is, at a glance, from the icons of the Material Icon Theme. The name beside it says the same. */
export const FileIcon: FC<FileIconProps> = ({ name, isFolder, isOpen = false, size = 16 }) => {
  const isLight = useIsLight()
  const icon = isFolder ? folderIcon(name, isOpen, isLight) : fileIcon(name, isLight)
  return <img alt="" width={size} height={size} draggable={false} src={iconAddress(icon)} className={styles.icon} />
}
