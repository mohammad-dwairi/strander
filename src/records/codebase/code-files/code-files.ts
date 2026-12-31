import type { CodeEditor } from '@components/code'
import { createFilesOfWindow } from './files-of-window'
import type { CodeCore, OpenFile } from './open-file'
import { createReader } from './reader'
import { createSaver } from './saver'

/**
 * The files of codebases that are open in the window. They stand above every view, so that what is typed in one, and what
 * can be undone, stays while another is on screen. A file saves itself: once the person rests, and at once when they leave
 * it. Other programs write the same files, so an open one is read again and again: it follows the disk while nothing is
 * typed in it that is not saved, and otherwise the person chooses. Neither text is ever dropped without them.
 */
export const createCodeFiles = (core: CodeCore) => {
  const files = createFilesOfWindow((id) => void save(id))
  const { subscribe, all, get, update, close } = files
  const { save, saveAll, settle, end, keepMine } = createSaver(core, files)
  const { check, open, goTo, checkAll, takeTheirs } = createReader(core, files, save)

  /** Changes the text of a file past its own view, where it can be written, and saves it at once. */
  const change = (id: string, by: (editor: CodeEditor) => void) => {
    const file = get(id)
    if (!file?.editor || !file.canWrite || file.isMoving) {
      return
    }
    by(file.editor)
    void save(id)
  }

  /** Closes the files that something is true of. */
  const closeAll = (isGone: (file: OpenFile) => boolean) => {
    for (const [id, file] of all()) {
      if (isGone(file)) {
        close(id)
      }
    }
  }

  /** Lets nobody type in some files of a codebase, whose place changes, and gives what lets them again. */
  const hold = (codebaseId: string, isMeant: (path: string) => boolean) => {
    const held = [...all()].filter(([, { codebase, path }]) => codebase.id === codebaseId && isMeant(path))
    const mark = (isMoving: boolean) => {
      for (const [id] of held) {
        const file = get(id)
        file?.editor?.allowWriting(file.canWrite && !isMoving)
        update(id, { isMoving })
      }
    }
    mark(true)
    return () => mark(false)
  }

  return {
    subscribe,
    all,
    open,
    goTo,
    check,
    checkAll,
    save,
    saveAll,
    settle,
    hold,
    end,
    keepMine,
    takeTheirs,

    /** Puts another text in the place of the one that the person saw, unless the file has another one by now. */
    rewrite: (id: string, seen: string, text: string) =>
      change(id, (editor) => {
        if (editor.text().toString() === seen) {
          editor.rewrite(text)
        }
      }),
    undo: (id: string) => change(id, (editor) => editor.undo()),
    redo: (id: string) => change(id, (editor) => editor.redo()),

    /** Shows who wrote the lines of a file, or does not any more. */
    switchBlame: (id: string) => update(id, { hasBlame: !get(id)?.hasBlame }),

    /** Closes files of a codebase that are gone from the disk, or have another way there. */
    dropFiles: (codebaseId: string, isGone: (path: string) => boolean) =>
      closeAll(({ codebase, path }) => codebase.id === codebaseId && isGone(path)),

    /** Closes the files of a codebase that was unlinked, or of a deleted project. */
    drop: (gone: string) => closeAll(({ codebase }) => codebase.id === gone || codebase.projectId === gone)
  }
}

export type CodeFiles = ReturnType<typeof createCodeFiles>
