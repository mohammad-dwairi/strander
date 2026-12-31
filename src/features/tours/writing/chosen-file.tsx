import type { FC } from 'react'

import { FileFinder, type FileFinderProps } from '@features/search'
import type { OneProject } from '@ipc/types/one-project'
import type { WrittenCode } from './use-written-code'

export type Finder = Pick<FileFinderProps, 'roots' | 'near' | 'isAll'>

interface ChosenFileProps {
  readonly written: WrittenCode
  readonly project: OneProject
  readonly finder: Finder
  /** Whether the step is about a file already. */
  readonly hasFile: boolean
  readonly autoFocus: boolean
}

/** Asks for the file that a step is about, or some of its words. */
export const ChosenFile: FC<ChosenFileProps> = ({ written, project, finder, hasFile, autoFocus }) => {
  const { choosing, chooseFor, chooseFile, cancel } = written
  const leave = () => (choosing === 'words' ? cancel() : chooseFor(undefined))
  const isNeeded = choosing === 'words' || hasFile
  return (
    <FileFinder
      project={project}
      {...finder}
      autoFocus={autoFocus}
      onPick={chooseFile}
      out={
        isNeeded
          ? { name: 'Cancel', onPress: leave }
          : { name: 'No file', says: 'Without a file, the text has the whole window.', onPress: leave }
      }
    />
  )
}
