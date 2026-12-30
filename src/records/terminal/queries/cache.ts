import { call, logError } from '@ipc/commands'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'

/** A terminal in the core, which runs the shell in the folder of a codebase, or in the person's home folder. */
export const openTerminal = (id: string, columns: number, rows: number, codebase?: CodebaseOfProject) =>
  call('open_terminal', { id, columns, rows, codebase: codebase ?? null })

/** What the terminal wrote since the last call, once there is something. No bytes mean that its shell has ended. */
export const readTerminal = async (id: string) => new Uint8Array(await call('read_terminal', { id }))

export const writeTerminal = (id: string, text: string) => call('write_terminal', { id, text })

export const resizeTerminal = (id: string, columns: number, rows: number) =>
  call('resize_terminal', { id, columns, rows })

export const closeTerminal = (id: string) =>
  call('close_terminal', { id }).catch(() => logError('A terminal could not be closed'))

/** Shows a terminal in the window that has it, which comes to the front. One that has just closed is nowhere to go to. */
export const goToTerminal = (id: string) =>
  call('go_to_terminal', { id }).catch(() => logError('The window of a terminal could not be shown'))

export interface TerminalWithProgram {
  /** The terminal. */
  readonly id: string
  /** What the program is called, unless the system does not tell. */
  readonly program: string | null
}

/**
 * Those of some terminals in which a program runs, which would end with them. When no answer comes, that is all of them, so
 * that the person is asked.
 */
export const programsIn = async (ids: readonly string[]): Promise<readonly TerminalWithProgram[]> => {
  try {
    const running = await call('list_running_programs', {})
    return running.filter(({ id }) => ids.includes(id))
  } catch {
    return ids.map((id) => ({ id, program: null }))
  }
}
