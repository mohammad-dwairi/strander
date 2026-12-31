import { type FC, use, useEffect } from 'react'

import { FileLinksContext, linesAt } from '@components/links'
import type { OneProject } from '@ipc/types/one-project'
import { FileIcon, type FileRoot, nameOf } from '@records/codebase'
import { isImage } from '@records/linked-folder'
import { Controls, Nothing, Part, useIsCompact } from '../part'
import { LiveImage } from './live-image'
import { Start } from './start'

export interface LiveFileProps {
  /** The name of a folder of the Mac and the way in it, such as `shop/src/Price.java`. */
  readonly file: string
  readonly words: string
  /** Those with that name, which can be more than one. */
  readonly roots: readonly FileRoot[]
  readonly project: OneProject
}

/** The start of a file, or an image of a linked folder, as the disk has it. */
export const LiveFile: FC<LiveFileProps> = ({ file, words, roots, project }) => {
  const links = use(FileLinksContext)
  const at = linesAt(use(Controls).href)
  const isCompact = useIsCompact()
  const ask = links?.ask
  useEffect(() => ask?.([file]), [ask, file])
  const state = links?.states.get(file)
  const slash = file.indexOf('/')
  const path = file.slice(slash + 1)
  if (state === 'gone') {
    return <Nothing words={words}>The file is gone.</Nothing>
  }
  if (state === 'unlinked') {
    return <Nothing words={words}>{file.slice(0, slash)} is not linked to this project.</Nothing>
  }
  const folders = roots.filter(({ isCodebase }) => !isCodebase).map(({ id }) => ({ ...project, id }))
  const isDrawn = folders.length > 0 && isImage(path)
  const folder = path.slice(0, Math.max(0, path.lastIndexOf('/')))
  // They can be elsewhere in the file by now, which the lines themselves show.
  const linesWords = at && isCompact && (at.from === at.to ? `Line ${at.from}` : `Lines ${at.from} to ${at.to}`)
  return (
    <Part
      icon={<FileIcon name={nameOf(path)} />}
      knot={isDrawn ? undefined : 'kind-code'}
      title={nameOf(path)}
      fact={
        <>
          <span>{folder}</span>
          {linesWords && <span>{linesWords}</span>}
        </>
      }
      onOpen={() => links?.open(file, at?.from)}
    >
      {state === 'there' &&
        (isDrawn ? (
          <LiveImage folders={folders} path={path} />
        ) : (
          <Start roots={roots} project={project} path={path} at={at} />
        ))}
    </Part>
  )
}
