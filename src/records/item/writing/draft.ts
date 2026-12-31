import type { ItemDetails } from '@ipc/types/item-details'
import type { Look } from '@ipc/types/look'
import type { CanvasDraft, Draft } from './draft-types'

/** What the person chose of the look of this one, or nothing for a kind that has none. */
export const lookOf = (content: Draft['content']): Look | undefined =>
  content.kind === 'document' || content.kind === 'scratch' ? (content.look ?? {}) : undefined

/** Whether nothing is written in it but its title. */
export const isBlank = (content: Draft['content']) => {
  switch (content.kind) {
    case 'canvas':
      return content.nodes.length === 0
    case 'page':
      return !content.html
    case 'tour':
      return !content.text && content.steps.length === 0
    default:
      return !content.text
  }
}

/** What the core takes of a draft: without its blanks, and with the last name while it has none. */
export const detailsOf = ({ title, content }: Draft, lastTitle: string): ItemDetails => {
  const named = title.trim() || lastTitle
  if (content.kind === 'canvas') {
    return { title: named, content: trimmedCanvas(content) }
  }
  if (content.kind === 'page') {
    return {
      title: named,
      content: { ...content, html: content.html.trim() }
    }
  }
  if (content.kind === 'tour') {
    const steps = content.steps.map((step) => ({ ...step, title: step.title.trim(), text: step.text.trim() }))
    return { title: named, content: { ...content, text: content.text.trim(), steps } }
  }
  return { title: named, content: { ...content, text: content.text.trim() } }
}

/** Without the blanks around each text, which the core cuts too. */
const trimmedCanvas = (canvas: CanvasDraft): CanvasDraft => ({
  ...canvas,
  nodes: canvas.nodes.map((node) => {
    if (node.type === 'text' || node.type === 'page') {
      return { ...node, text: node.text.trim() }
    }
    if (node.type === 'group') {
      return { ...node, label: node.label.trim() }
    }
    if (node.type === 'item') {
      return node
    }
    return {
      ...node,
      name: node.name.trim(),
      stereotype: node.stereotype.trim(),
      fields: rowsOf(node.fields),
      methods: rowsOf(node.methods)
    }
  }),
  edges: canvas.edges.map((edge) => ({
    ...edge,
    label: edge.label.trim(),
    fromLabel: edge.fromLabel.trim(),
    toLabel: edge.toLabel.trim()
  }))
})

/** The rows of a class or a table that say something. */
const rowsOf = (rows: readonly string[]) => rows.map((row) => row.trim()).filter(Boolean)
