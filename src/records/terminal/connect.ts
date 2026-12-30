import type { CommandError } from '@ipc/types/command-error'
import type { TerminalStart } from '@ipc/types/terminal-start'
import { closeTerminal, openTerminal, readTerminal, resizeTerminal, writeTerminal } from './queries'
import type { TerminalFailure } from './terminals-state'

/** The most that is sent at once, in UTF-16 code units. In bytes it is under the limit of the core in every language. */
const PART = 16_000

/** The start of a text, which ends between two signs and never inside one. */
export const firstPart = (text: string) => {
  if (text.length <= PART) {
    return text
  }
  const last = text.charCodeAt(PART - 1)
  return text.slice(0, last >= 0xd800 && last < 0xdc00 ? PART - 1 : PART)
}

interface Listener {
  readonly onBytes: (bytes: Uint8Array) => Promise<void>
  readonly onEnd: (failure?: TerminalFailure) => void
  /** Whether the person still has it open. */
  readonly isOpen: () => boolean
}

/**
 * Joins a screen to a terminal of the core, which starts once the screen knows its size. Commands can overtake each other
 * on their way, so what is typed waits for the answer to what was typed before.
 */
export const connect = (id: string, begin: TerminalStart, { onBytes, onEnd, isOpen }: Listener) => {
  let typed = ''
  let size: readonly [number, number] | undefined
  let hasStarted = false
  let isRunning = false
  let isSending = false

  const start = async () => {
    const [columns, rows] = size!
    size = undefined
    try {
      await openTerminal(id, columns, rows, begin)
      // Closed before it was there: nobody would close it later.
      if (!isOpen()) {
        return void closeTerminal(id)
      }
      isRunning = true
      void send()
      for (;;) {
        const bytes = await readTerminal(id)
        if (bytes.length === 0) {
          return onEnd()
        }
        await onBytes(bytes)
      }
    } catch (error) {
      onEnd({ error: error as CommandError, hasOpened: isRunning })
    } finally {
      isRunning = false
    }
  }
  const send = async () => {
    if (isSending || !isRunning) {
      return
    }
    isSending = true
    try {
      while (isRunning && (size || typed)) {
        if (size) {
          const [columns, rows] = size
          size = undefined
          await resizeTerminal(id, columns, rows)
        } else {
          const part = firstPart(typed)
          typed = typed.slice(part.length)
          await writeTerminal(id, part)
        }
      }
    } catch {
      // The shell has just ended, which the reading tells.
      typed = ''
    } finally {
      isSending = false
    }
  }

  return {
    onInput: (text: string) => {
      typed += text
      void send()
    },
    onSize: (columns: number, rows: number) => {
      size = [columns, rows]
      if (hasStarted) {
        return void send()
      }
      hasStarted = true
      void start()
    }
  }
}
