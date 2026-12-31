import type { OpenFile } from '@records/codebase'

/** Whether a file has nothing that is shown as text here. One that got too long while it was open still has its text. */
export const isNoText = (file?: OpenFile) =>
  !file?.editor && ['code.no-text', 'code.too-large'].includes(file?.error?.code ?? '')
