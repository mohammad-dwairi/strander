import { type FC, useState } from 'react'

import { Button } from '@components/controls'
import { nameOfFile } from '@components/links'
import { PickList, type PickRow } from '@components/lists'
import type { OneProject } from '@ipc/types/one-project'
import { codebaseName, FileIcon, type FileRoot } from '@records/codebase'
import { isThere, useFoundFiles } from '@records/search'
import { errorWords } from '@records/words'
import styles from './file-finder.module.css'
import { fileRows } from './file-rows'

/** Files that are near to what the person does, named with the folder of their codebase. */
export interface NearFiles {
  readonly title: string
  readonly files: readonly string[]
}

export interface FileFinderProps {
  readonly project: OneProject
  /** The codebases that are looked through. */
  readonly roots: readonly FileRoot[]
  /** What is offered before anything is typed. */
  readonly near: readonly NearFiles[]
  /** Whether what is offered is all that can be chosen, so that typing looks through that. */
  readonly isAll?: boolean
  readonly autoFocus?: boolean
  readonly onPick: (file: string) => void
  /** What the other way out is called, and what it is for. */
  readonly out: { readonly name: string; readonly says?: string; readonly onPress: () => void }
}

const rowOf = (file: string): PickRow => {
  const name = nameOfFile(file)
  return { id: file, name, note: file.slice(0, -name.length - 1), icon: <FileIcon name={name} /> }
}

const nothingWords = (sought: string, isLooking: boolean) => {
  if (isLooking) {
    return 'Looking…'
  }
  return sought ? 'No file has that name.' : 'Type the name of a file.'
}

/** Finds a file of the codebases by its name, in the place where its code will stand. */
export const FileFinder: FC<FileFinderProps> = ({ project, roots, near, isAll, autoFocus, onPick, out }) => {
  const [typed, setTyped] = useState('')
  const sought = isAll ? '' : typed.trim()
  const found = useFoundFiles(project, roots, sought)
  const isLooking = sought !== '' && !isThere(found)
  const parts = near
    .filter(({ files }) => files.length > 0)
    .map(({ title, files }) => ({ title, rows: files.map(rowOf) }))
  const byId = new Map(
    (found.data ?? []).map(({ root, path }) => [`${root.id}/${path}`, `${codebaseName(root)}/${path}`])
  )
  return (
    <section aria-label="Choose a file" className={styles.finder}>
      <PickList
        title="Files"
        find="Which file is it about?"
        rows={sought ? fileRows(found.data ?? [], roots.length > 1) : parts.flatMap(({ rows }) => rows)}
        parts={sought ? undefined : parts}
        noMatch={errorWords(found.error) ?? nothingWords(sought, isLooking)}
        onType={isAll ? undefined : setTyped}
        isLooking={isLooking}
        autoFocus={autoFocus}
        onPick={(id) => onPick(byId.get(id) ?? id)}
      />
      <footer className={styles.out}>
        <span>{out.says}</span>
        <Button onPress={out.onPress}>{out.name}</Button>
      </footer>
    </section>
  )
}
