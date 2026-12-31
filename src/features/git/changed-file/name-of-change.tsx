import type { FC } from 'react'

import type { GitChange } from '@ipc/types/git-change'
import { FileIcon, foldersTo, nameOf } from '@records/codebase'
import { changeWords, colourOf } from '@records/git'
import styles from '../git.module.css'

interface NameOfChangeProps {
  readonly change: Pick<GitChange, 'path' | 'kind'>
}

/** The name of a file in the colour of what happened to it, with its folder and that in words. */
export const NameOfChange: FC<NameOfChangeProps> = ({ change: { path, kind } }) => (
  <>
    <FileIcon name={nameOf(path)} />
    <span className={styles.file} data-change={colourOf(kind)}>
      {nameOf(path)}
    </span>
    <span className={styles.folder}>{foldersTo(path).at(-1)}</span>
    <span className={styles.kind}>{changeWords[kind]}</span>
  </>
)
