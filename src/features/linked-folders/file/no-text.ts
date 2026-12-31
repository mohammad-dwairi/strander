import type { OpenFile } from '@records/codebase'

/** Whether a file that was read has nothing that is shown as text here. */
export const isNoText = (file?: OpenFile) => ['code.no-text', 'code.too-large'].includes(file?.error?.code ?? '')
