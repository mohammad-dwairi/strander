import type { FC } from 'react'

import type { LinkedFilePlace } from '@ipc/types/linked-file-place'
import { type CodeFiles, nameOf, useCodeFiles } from '@records/codebase'
import { fileIdOf, isImage, useImageSize, useLinkedFile } from '@records/linked-folder'
import { sizeWords } from '@records/words'
import { isNoText } from './no-text'

interface LinkedFileFactsProps extends LinkedFilePlace {
  readonly files: CodeFiles
}

const pixels = new Intl.NumberFormat('en-US')

/** How large an image or a file that is not shown is. A text says it by itself. */
export const LinkedFileFacts: FC<LinkedFileFactsProps> = ({ folder, path, files }) => {
  const facts = useLinkedFile({ folder, path }).data
  const made = useImageSize({ folder, path })
  const file = useCodeFiles(files).get(fileIdOf({ folderId: folder.id, path }))
  if (!facts || !(isImage(nameOf(path)) || isNoText(file))) {
    return null
  }
  const size = made && `${pixels.format(made.width)} × ${pixels.format(made.height)}, `
  return `${size ?? ''}${sizeWords(facts.size)}`
}
