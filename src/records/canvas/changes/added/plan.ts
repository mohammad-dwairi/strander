import type { Canvas } from '@ipc/types/canvas'
import type { NewPart } from '@ipc/types/new-part'
import { ChangeError } from '../change-error'
import { nodeOf } from '../new-node'

/** Finds out what new parts belong to, by the keys that they were named with, and refuses what makes no sense. */
export const planOf = (canvas: Canvas, parts: readonly NewPart[], newId: () => string) => {
  const there = new Map(canvas.nodes.map((node) => [node.id, node]))
  const keys = new Map<string, string>()
  for (const { key } of parts) {
    if (keys.has(key) || there.has(key)) {
      throw new ChangeError(`Two parts have the key “${key}”.`)
    }
    keys.set(key, newId())
  }
  const idOf = (name: string) => {
    const id = keys.get(name) ?? (there.has(name) ? name : undefined)
    if (!id) {
      throw new ChangeError(`“${name}” is neither the key of a new part nor the id of one on this canvas.`)
    }
    return id
  }
  const nodes = new Map(
    parts.map((part) => {
      const id = keys.get(part.key)!
      return [id, nodeOf(part, id)] as const
    })
  )
  const nodeAt = (id: string) => nodes.get(id) ?? there.get(id)

  const parents = new Map<string, string>()
  /** The groups that are drawn around what is there, once that has its place. */
  const frames = new Map<string, readonly string[]>()
  for (const { key, group, around } of parts) {
    const id = keys.get(key)!
    if (around?.length) {
      const other = around.find((name) => !there.has(name))
      if (other !== undefined) {
        throw new ChangeError(`“${other}” is no part of this canvas. What is new goes into a group by its \`group\`.`)
      }
      frames.set(id, around)
    }
    if (group == null) {
      continue
    }
    const parent = idOf(group)
    if (nodeAt(parent)?.type !== 'group') {
      throw new ChangeError(`“${group}” is no group.`)
    }
    parents.set(id, parent)
  }
  for (const id of parents.keys()) {
    let parent = parents.get(id)
    for (let deep = 0; parent; parent = parents.get(parent)) {
      if (parent === id || ++deep > parts.length) {
        throw new ChangeError('A group cannot be in itself.')
      }
    }
  }
  /** What goes into a frame comes to stand beside what it is around. */
  const besideOf = (id: string): string | undefined => {
    const parent = parents.get(id)
    if (!parent) {
      return undefined
    }
    return frames.has(parent) ? frames.get(parent)![0] : besideOf(parent)
  }
  /** The group on the canvas that something goes into, however deep it is in new ones. */
  const goalOf = (id: string): string | undefined => {
    const parent = parents.get(id)
    return parent && there.has(parent) ? parent : parent && goalOf(parent)
  }
  /** How many groups something is in. */
  const depthOf = (id: string): number => {
    const parent = parents.get(id)
    return parent ? 1 + depthOf(parent) : 0
  }
  return { there, nodes, idOf, nodeAt, parents, frames, besideOf, goalOf, depthOf }
}

export type Plan = ReturnType<typeof planOf>
