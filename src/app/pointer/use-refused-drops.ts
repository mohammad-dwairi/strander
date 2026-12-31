import { useEffect } from 'react'

import { linkedEntryType } from '@records/linked-folder'

/** What a row of the contents is while it is dragged. */
export const rowType = 'strander-row'

/**
 * Refuses everything that is dropped on the window but a row of the contents or of the linked folders: files, links, and text for a field. No view
 * hears of them, and the webview does nothing of its own with them, such as to open a file in place of the page.
 */
export const useRefusedDrops = () => {
  useEffect(() => {
    const listening = new AbortController()
    const options = { capture: true, signal: listening.signal }
    for (const type of ['dragenter', 'dragover', 'drop'] as const) {
      window.addEventListener(type, refuse, options)
    }
    return () => listening.abort()
  }, [])
}

const refuse = (event: DragEvent) => {
  const { dataTransfer } = event
  if (dataTransfer && [rowType, linkedEntryType].some((type) => dataTransfer.types.includes(type))) {
    return
  }
  event.preventDefault()
  event.stopImmediatePropagation()
  if (dataTransfer) {
    dataTransfer.dropEffect = 'none'
  }
}
