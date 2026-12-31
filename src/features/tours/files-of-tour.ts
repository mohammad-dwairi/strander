import { nameOfFile } from '@components/links'
import type { Tour } from '@ipc/types/tour'

export interface StepOfFile {
  /** Its number, from 1. */
  readonly step: number
  readonly title: string
}

export interface FileOfTour {
  readonly file: string
  readonly name: string
  readonly steps: readonly StepOfFile[]
}

export interface FolderOfTour {
  /** With the name of its codebase first. */
  readonly folder: string
  readonly files: readonly FileOfTour[]
}

/** The files that a tour goes through by their folders, each where the tour comes to it first. */
export const filesOfTour = ({ steps }: Tour): readonly FolderOfTour[] => {
  const folders = new Map<string, Map<string, StepOfFile[]>>()
  steps.forEach(({ file, title }, at) => {
    const folder = file.slice(0, file.lastIndexOf('/'))
    const files = folders.get(folder) ?? new Map<string, StepOfFile[]>()
    folders.set(folder, files)
    files.set(file, [...(files.get(file) ?? []), { step: at + 1, title }])
  })
  return [...folders].map(([folder, files]) => ({
    folder,
    files: [...files].map(([file, steps]) => ({ file, name: nameOfFile(file), steps }))
  }))
}

/** How long a tour is, such as "6 steps, 5 files". */
export const sizeWords = ({ steps }: Tour) => {
  const files = new Set(steps.map(({ file }) => file)).size
  return `${steps.length} ${steps.length === 1 ? 'step' : 'steps'}, ${files} ${files === 1 ? 'file' : 'files'}`
}
