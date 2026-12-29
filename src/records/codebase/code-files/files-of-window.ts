import type { CodePlace } from '@components/code'
import { createOpenRecords, createRests } from '@records/saving'
import type { OpenFile } from './open-file'

/** How long the person rests until what they typed is saved, in milliseconds. */
export const REST = 1000

/** The files that are open in the window, and what each one waits for. `onRest` is called for one that nobody types in any more. */
export const createFilesOfWindow = (onRest: (id: string) => void) => {
  const files = createOpenRecords<OpenFile>()
  const rests = createRests(REST, onRest)
  /** The files that are not read yet and that the person goes on in, some at a place. */
  const awaited = new Map<string, CodePlace | undefined>()
  return {
    ...files,
    rests,
    awaited,

    close: (id: string) => {
      rests.stop(id)
      awaited.delete(id)
      files.get(id)?.editor?.dispose()
      files.put(id)
    },

    /** Waits for a state of the files. */
    until: (isSo: () => boolean) =>
      new Promise<void>((resolve) => {
        const look = () => {
          if (!isSo()) {
            return
          }
          stop()
          resolve()
        }
        const stop = files.subscribe(look)
        look()
      })
  }
}

export type FilesOfWindow = ReturnType<typeof createFilesOfWindow>
