import { type FC, useState } from 'react'

import { Dialog, TextField } from '@components/controls'
import { nameOf, renamedPath, useRenameCode } from '@records/codebase'
import { errorWords } from '@records/words'
import type { CodeTarget, CodeTargetProps } from './code-target'
import { problemOf } from './problem-of'

export interface RenameCodeProps extends CodeTargetProps, CodeTarget {
  /** What the person should know of the old name. */
  readonly help?: string
  /** Called with the way that it has now. */
  readonly onRenamed: (path: string) => void
}

/** Asks for another name for a file or a folder, which stays where it is. */
export const RenameCode: FC<RenameCodeProps> = ({
  place,
  files,
  path,
  isFolder,
  help = 'Links to it in your documents keep the old name. Code that names it stays as it is too.',
  onRenamed,
  onClose
}) => {
  const before = nameOf(path)
  const [name, setName] = useState(before)
  const rename = useRenameCode(files)
  const what = isFolder ? 'folder' : 'file'
  const next = name.trim()
  return (
    <Dialog
      title={`Rename “${before}”`}
      action={`Rename ${what}`}
      isPending={rename.isPending}
      problem={rename.error ? errorWords(rename.error) : undefined}
      onSubmit={() =>
        next === before
          ? onClose()
          : rename.mutate(
              { codebase: place, path, name: next },
              { onSuccess: () => onRenamed(renamedPath(path, next)) }
            )
      }
      onClose={onClose}
    >
      <TextField
        label="Name"
        help={help}
        value={name}
        onChange={setName}
        validate={(name) => (name.includes('/') ? 'A name has no slash.' : problemOf(name.trim(), what))}
        maxLength={255}
        autoFocus
        autoCorrect="off"
        spellCheck="false"
      />
    </Dialog>
  )
}
