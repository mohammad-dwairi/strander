import type { CommandError } from '@ipc/types/command-error'
import type { FilesOfWindow } from './files-of-window'
import type { CodeCore } from './open-file'

/** Refusals that typing on cannot heal: the person has to choose. */
const isHeld = (error?: CommandError) => error?.code === 'code.changed'

/** Saves what is typed: one save of a file is under way at a time, on what the one before left. */
export const createSaver = (core: CodeCore, { all, get, update, close, rests, until }: FilesOfWindow) => {
  const save = async (id: string): Promise<void> => {
    rests.stop(id)
    const file = get(id)
    if (!file || file.isSaving) {
      return
    }
    const { codebase, path, editor, stamp } = file
    if (!editor || !stamp || !file.isUnsaved) {
      if (file.isEnding) {
        close(id)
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
    if (!rests.has(id) || get(id)?.isEnding) {
      return save(id)
    }
  }

  return {
    save,

    /** Saves at once what is typed anywhere. */
    saveAll: () => [...all().keys()].forEach((id) => void save(id)),

    /** Saves what is typed in a codebase, or in some of its files, and says whether the disk has all of it then. */
    settle: async (codebaseId: string, isMeant?: (path: string) => boolean) => {
      const own = () =>
        [...all()].filter(([, { codebase, path }]) => codebase.id === codebaseId && (isMeant?.(path) ?? true))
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

    /** Saves what is typed in a file and closes it once that is done. */
    end: (id: string) => {
      update(id, { isEnding: true })
      void save(id)
    },

    /** Keeps what is typed, over what another program wrote. */
    keepMine: async (id: string) => {
      const file = get(id)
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
    }
  }
}

export type Saver = ReturnType<typeof createSaver>
