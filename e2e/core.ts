import { browser } from '@wdio/globals'

interface Core {
  readonly __TAURI_INTERNALS__: {
    readonly invoke: (command: string, args: object) => Promise<unknown>
  }
}

/** Calls a command as the page does. */
export const call = <Result = unknown>(command: string, args: object) =>
  browser.execute(
    (command, args) => (window as unknown as Core).__TAURI_INTERNALS__.invoke(command, { args }),
    command,
    args
  ) as Promise<Result>

/** The code of the error with which the core refuses a command, or null when it carries it out. */
export const refusalOf = (command: string, args: object) =>
  browser.execute(
    (command, args) =>
      (window as unknown as Core).__TAURI_INTERNALS__.invoke(command, { args }).then(
        () => null,
        (error: { code: string }) => error.code
      ),
    command,
    args
  )
