import { type ChosenLines, type CodeEditor, type CodePlace, type CodeText, createCodeEditor } from '@components/code'
import type { CodeFile } from '@ipc/types/code-file'
import type { CodeFileChange } from '@ipc/types/code-file-change'
import type { CodeFileRead } from '@ipc/types/code-file-read'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { CommandError } from '@ipc/types/command-error'
import { codeTabId } from './places'

/** How long the person rests until what they typed is saved, in milliseconds. */
export const REST = 1000

/** A file that is open. Each change makes another one. */
export interface OpenFile {
  readonly codebase: CodebaseOfProject
  readonly path: string
  /** Nothing until the file is read. */
  readonly editor?: CodeEditor
  /** What the file has, as far as Strander knows, and the stamp of it. */
  readonly saved?: CodeText
  readonly stamp?: string
  readonly canWrite: boolean
  readonly isUnsaved: boolean
  readonly isSaving: boolean
  /** Whether anything was typed since it was opened. */
  readonly isChanged: boolean
  /** Why it could not be read or saved. Nothing is saved after it until the person types on, tries again or chooses. */
  readonly error?: CommandError
  /** Its tab is closed, so it ends once it is saved. */
  readonly isEnding: boolean
  /** The lines that are selected, or nothing for a cursor alone. */
  readonly lines?: ChosenLines
  /** Whether it is shown who wrote its lines. */
  readonly hasBlame?: boolean
}

export interface CodeCore {
  /** The file, or nothing when it still is as it is known. */
  readonly read: (file: CodeFileRead) => Promise<CodeFile | null>
  /** Writes a file and gives its new stamp. */
  readonly save: (change: CodeFileChange) => Promise<string>
}

/** Failures that are over once the disk has the file as Strander knows it. */
const passing = ['code.changed', 'code.not-found', 'codebase.folder-missing']

/** Refusals that typing on cannot heal: the person has to choose. */
const isHeld = (error?: CommandError) => error?.code === 'code.changed'

/**
 * The files of codebases that are open in the window. They stand above every view, so that what is typed in one, and what
 * can be undone, stays while another is on screen. A file saves itself: once the person rests, and at once when they leave
 * it. Other programs write the same files, so an open one is read again and again: it follows the disk while nothing is
 * typed in it that is not saved, and otherwise the person chooses. Neither text is ever dropped without them.
 */
export const createCodeFiles = (core: CodeCore) => {
  let all: ReadonlyMap<string, OpenFile> = new Map()
  const listeners = new Set<() => void>()
  const rests = new Map<string, ReturnType<typeof setTimeout>>()
  const reading = new Set<string>()
  /** The files that are not read yet and that the person goes on in, some at a place. */
  const awaited = new Map<string, CodePlace | undefined>()

  const put = (id: string, file?: OpenFile) => {
    const next = new Map(all)
    if (file) {
      next.set(id, file)
    } else {
      clearTimeout(rests.get(id))
      rests.delete(id)
      awaited.delete(id)
      next.get(id)?.editor?.dispose()
      next.delete(id)
    }
    all = next
    listeners.forEach((listener) => listener())
  }

  const update = (id: string, change: Partial<OpenFile>) => {
    const file = all.get(id)
    if (file) {
      put(id, { ...file, ...change })
    }
  }

  const onTyped = (id: string) => {
    const file = all.get(id)
    if (!file?.editor || !file.saved) {
      return
    }
    const isUnsaved = !file.editor.text().eq(file.saved)
    if (!file.isChanged || file.isUnsaved !== isUnsaved) {
      update(id, { isUnsaved, isChanged: true })
    }
    clearTimeout(rests.get(id))
    rests.set(
      id,
      setTimeout(() => void save(id), REST)
    )
  }

  /** Takes what the disk has, as it was read. */
  const take = (id: string, { text, stamp, canWrite }: CodeFile) => {
    const file = all.get(id)
    if (!file) {
      return
    }
    let { editor } = file
    if (editor) {
      editor.replace(text)
    } else {
      editor = createCodeEditor({
        name: file.path.slice(file.path.lastIndexOf('/') + 1),
        text,
        canWrite,
        onChange: () => onTyped(id),
        onSelect: (lines) => {
          const before = all.get(id)?.lines
          if (lines?.join() !== before?.join()) {
            update(id, { lines })
          }
        }
      })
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

  /** Reads a file again, unless a save is under way, which would make what is read old. */
  const check = async (id: string) => {
    const before = all.get(id)
    if (!before || before.isSaving || reading.has(id)) {
      return
    }
    const { codebase, path, stamp } = before
    reading.add(id)
    try {
      const read = await core.read({ codebase, path, known: stamp ?? null })
      const file = all.get(id)
      // Saved meanwhile, so this is what was there before.
      if (!file || file.isSaving || file.stamp !== stamp) {
        return
      }
      if (!read) {
        // The file is back as it was, so what stood in the way is over.
        if (file.error && passing.includes(file.error.code)) {
          update(id, { error: undefined })
          if (file.isUnsaved) {
            void save(id)
          }
        }
      } else if (file.isUnsaved) {
        update(id, { error: changed })
      } else {
        take(id, read)
      }
    } catch (error) {
      if (all.get(id)?.stamp === stamp) {
        update(id, { error: error as CommandError })
      }
    } finally {
      reading.delete(id)
    }
  }

  const save = async (id: string): Promise<void> => {
    clearTimeout(rests.get(id))
    rests.delete(id)
    const file = all.get(id)
    if (!file || file.isSaving) {
      return
    }
    const { codebase, path, editor, stamp } = file
    if (!editor || !stamp || !file.isUnsaved) {
      if (file.isEnding) {
        put(id)
      }
      return
    }
    if (isHeld(file.error)) {
      return update(id, { isEnding: false })
    }
    const typed = editor.text()
    update(id, { isSaving: true })
    try {
      const text = typed.toString()
      const next = await core.save({ codebase, path, stamp, text })
      update(id, {
        isSaving: false,
        error: undefined,
        saved: typed,
        stamp: next,
        isUnsaved: !editor.text().eq(typed)
      })
    } catch (error) {
      return update(id, {
        isSaving: false,
        isEnding: false,
        error: error as CommandError
      })
    }
    // What was typed meanwhile waits for its own rest, unless that is over already or the person has left.
    if (!rests.has(id) || all.get(id)?.isEnding) {
      return save(id)
    }
  }

  /** Waits for a state of the files. */
  const until = (isSo: () => boolean) =>
    new Promise<void>((resolve) => {
      const look = () => {
        if (!isSo()) {
          return
        }
        listeners.delete(look)
        resolve()
      }
      listeners.add(look)
      look()
    })

  /** Opens a file, or goes on with it when it is open. */
  const open = (codebase: CodebaseOfProject, path: string) => {
    const id = codeTabId({ codebaseId: codebase.id, path })
    if (all.has(id)) {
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

  /** Changes the text of a file past its own view, where it can be written, and saves it at once. */
  const change = (id: string, by: (editor: CodeEditor) => void) => {
    const file = all.get(id)
    if (!file?.editor || !file.canWrite) {
      return
    }
    by(file.editor)
    void save(id)
  }

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    all: () => all,

    open,

    /** Opens a file with the cursor in it, at a place or where it was, once it is read. */
    goTo: (codebase: CodebaseOfProject, path: string, place?: CodePlace) => {
      const id = codeTabId({ codebaseId: codebase.id, path })
      const editor = all.get(id)?.editor
      if (editor) {
        editor.goTo(place)
      } else {
        awaited.set(id, place)
      }
      return open(codebase, path)
    },

    check,
    save,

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
    switchBlame: (id: string) => update(id, { hasBlame: !all.get(id)?.hasBlame }),

    /** Saves at once what is typed anywhere. */
    saveAll: () => [...all.keys()].forEach((id) => void save(id)),

    /** Saves what is typed in a codebase, or in some of its files, and says whether the disk has all of it then. */
    settle: async (codebaseId: string, isMeant?: (path: string) => boolean) => {
      const own = () =>
        [...all].filter(([, { codebase, path }]) => codebase.id === codebaseId && (isMeant?.(path) ?? true))
      // What was typed while it was saved is left for one more time each.
      for (let times = 0; times < 5; times++) {
        await Promise.all(own().map(([id]) => save(id)))
        await until(() => own().every(([, { isSaving }]) => !isSaving))
        const left = own().filter(([, { isUnsaved }]) => isUnsaved)
        if (left.length === 0) {
          return true
        }
        if (left.some(([, { error }]) => error)) {
          return false
        }
      }
      return false
    },

    /** Reads every open file of a codebase again, after something else wrote them. */
    checkAll: (codebaseId: string) =>
      [...all].forEach(([id, { codebase }]) => {
        if (codebase.id === codebaseId) {
          void check(id)
        }
      }),

    /** Saves what is typed in a file and closes it once that is done. */
    end: (id: string) => {
      update(id, { isEnding: true })
      void save(id)
    },

    /** Keeps what is typed, over what another program wrote. */
    keepMine: async (id: string) => {
      const file = all.get(id)
      if (!file || file.isSaving) {
        return
      }
      const { codebase, path } = file
      update(id, { isSaving: true })
      try {
        const read = await core.read({ codebase, path, known: null })
        update(id, { isSaving: false, stamp: read!.stamp, error: undefined })
      } catch (error) {
        return update(id, { isSaving: false, error: error as CommandError })
      }
      return save(id)
    },

    /** Takes what another program wrote. What was typed is one step back, with "Undo". */
    takeTheirs: async (id: string) => {
      const file = all.get(id)
      if (!file || file.isSaving) {
        return
      }
      const { codebase, path } = file
      try {
        take(id, (await core.read({ codebase, path, known: null }))!)
      } catch (error) {
        update(id, { error: error as CommandError })
      }
    },

    /** Closes files of a codebase that are gone from the disk, or have another way there. */
    dropFiles: (codebaseId: string, isGone: (path: string) => boolean) => {
      for (const [id, { codebase, path }] of all) {
        if (codebase.id === codebaseId && isGone(path)) {
          put(id)
        }
      }
    },

    /** Closes the files of a codebase that was unlinked, or of a deleted project. */
    drop: (gone: string) => {
      for (const [id, { codebase }] of all) {
        if (codebase.id === gone || codebase.projectId === gone) {
          put(id)
        }
      }
    }
  }
}

/** What is said when a file changed on the disk while something is typed in it, in the words of the core. */
const changed: CommandError = {
  kind: 'user',
  code: 'code.changed',
  message: 'The file was changed since it was read.'
}

export type CodeFiles = ReturnType<typeof createCodeFiles>
