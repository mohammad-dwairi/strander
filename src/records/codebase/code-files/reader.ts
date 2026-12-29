import { type CodePlace, createCodeEditor } from '@components/code'
import type { CodeFile } from '@ipc/types/code-file'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { CommandError } from '@ipc/types/command-error'
import { codeTabId, nameOf } from '../places'
import type { FilesOfWindow } from './files-of-window'
import type { CodeCore, OpenFile } from './open-file'

/** Failures that are over once the disk has the file as Strander knows it. */
const passing = ['code.changed', 'code.not-found', 'codebase.folder-missing']

/** What is said when a file changed on the disk while something is typed in it, in the words of the core. */
const changed: CommandError = {
  kind: 'user',
  code: 'code.changed',
  message: 'The file was changed since it was read.'
}

/** Reads the files, again and again while they are open, and makes the editor of each one. */
export const createReader = (
  core: CodeCore,
  { all, get, put, update, rests, awaited }: FilesOfWindow,
  save: (id: string) => Promise<void>
) => {
  const reading = new Set<string>()

  const onTyped = (id: string) => {
    const file = get(id)
    if (!file?.editor || !file.saved) {
      return
    }
    const isUnsaved = !file.editor.text().eq(file.saved)
    if (!file.isChanged || file.isUnsaved !== isUnsaved) {
      update(id, { isUnsaved, isChanged: true })
    }
    rests.start(id)
  }

  const editorOf = (id: string, { path }: OpenFile, { text, canWrite }: Pick<CodeFile, 'text' | 'canWrite'>) =>
    createCodeEditor({
      name: nameOf(path),
      text,
      canWrite,
      onChange: () => onTyped(id),
      onSelect: (lines) => {
        const before = get(id)?.lines
        if (lines?.join() !== before?.join()) {
          update(id, { lines })
        }
      }
    })

  /** Takes what the disk has, as it was read. */
  const take = (id: string, { text, stamp, canWrite }: CodeFile) => {
    const file = get(id)
    if (!file) {
      return
    }
    const editor = file.editor ?? editorOf(id, file, { text, canWrite })
    if (file.editor) {
      editor.replace(text)
    }
    if (canWrite !== file.canWrite) {
      editor.allowWriting(canWrite)
    }
    update(id, {
      editor,
      saved: editor.text(),
      stamp,
      canWrite,
      isUnsaved: false,
      error: undefined
    })
    if (!awaited.has(id)) {
      return
    }
    const place = awaited.get(id)
    awaited.delete(id)
    editor.goTo(place)
  }

  /** The disk has a file as it was, so what stood in the way of it is over. */
  const passOver = (id: string, { error, isUnsaved }: OpenFile) => {
    if (!error || !passing.includes(error.code)) {
      return
    }
    update(id, { error: undefined })
    if (isUnsaved) {
      void save(id)
    }
  }

  /** Reads a file again, unless a save is under way, which would make what is read old. */
  const check = async (id: string) => {
    const before = get(id)
    if (!before || before.isSaving || reading.has(id)) {
      return
    }
    const { codebase, path, stamp } = before
    reading.add(id)
    try {
      const read = await core.read({ codebase, path, known: stamp ?? null })
      const file = get(id)
      // Saved meanwhile, so this is what was there before.
      if (!file || file.isSaving || file.stamp !== stamp) {
        return
      }
      if (!read) {
        passOver(id, file)
      } else if (file.isUnsaved) {
        update(id, { error: changed })
      } else {
        take(id, read)
      }
    } catch (error) {
      if (get(id)?.stamp === stamp) {
        update(id, { error: error as CommandError })
      }
    } finally {
      reading.delete(id)
    }
  }

  /** Opens a file, or goes on with it when it is open. */
  const open = (codebase: CodebaseOfProject, path: string) => {
    const id = codeTabId({ codebaseId: codebase.id, path })
    if (all().has(id)) {
      update(id, { isEnding: false })
    } else {
      put(id, {
        codebase,
        path,
        canWrite: true,
        isUnsaved: false,
        isSaving: false,
        isChanged: false,
        isEnding: false
      })
    }
    return check(id)
  }

  return {
    check,
    open,

    /** Opens a file with the cursor in it, at a place or where it was, once it is read. */
    goTo: (codebase: CodebaseOfProject, path: string, place?: CodePlace) => {
      const id = codeTabId({ codebaseId: codebase.id, path })
      const editor = get(id)?.editor
      if (editor) {
        editor.goTo(place)
      } else {
        awaited.set(id, place)
      }
      return open(codebase, path)
    },

    /** Reads every open file of a codebase again, after something else wrote them. */
    checkAll: (codebaseId: string) =>
      [...all()].forEach(([id, { codebase }]) => {
        if (codebase.id === codebaseId) {
          void check(id)
        }
      }),

    /** Takes what another program wrote. What was typed is one step back, with "Undo". */
    takeTheirs: async (id: string) => {
      const file = get(id)
      if (!file || file.isSaving) {
        return
      }
      const { codebase, path } = file
      try {
        take(id, (await core.read({ codebase, path, known: null }))!)
      } catch (error) {
        update(id, { error: error as CommandError })
      }
    }
  }
}
