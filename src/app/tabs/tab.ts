import type { ReactNode } from 'react'

/** The tab of an item, of a file with code, of the page with all of a kind, of a tracker or of one of its tickets. */
export interface Tab {
  readonly id: string
  readonly icon: ReactNode
  readonly title: string
  /** Which part or state of it is shown, such as ", changes". It is whole where the title is cut. */
  readonly part?: string
  /** What it belongs to, such as the codebase of a file, where the name alone does not say it. */
  readonly of?: string
  /** Whether it can be shown over the whole window. */
  readonly canPresent?: boolean
  /** What was done to the file since the last commit, which colours its name. */
  readonly change?: string
  /** Where the file is on this Mac, and in its codebase when it has one. */
  readonly path?: { readonly full: string; readonly short?: string }
}
