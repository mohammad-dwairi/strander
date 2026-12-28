import { type ComponentProps, createContext, type ReactNode, use } from 'react'
import { type Components, defaultUrlTransform, type ExtraProps } from 'react-markdown'

import { Icon } from '@components/controls'
import { Diagram, isDiagram } from '@components/diagram'
import { fileOf, isOwn, linesAt, recordAt } from '@components/links'
import { Address } from './address'
import { type NoteKind, noteKinds } from './boxes'
import { drawTable } from './drawn-table'
import { FileLink } from './file-link'
import { Folded } from './folded'
import type { MarkdownProps } from './markdown'
import styles from './markdown.module.css'
import { Paragraph } from './paragraph'
import { RecordLink } from './record-link'
import type { DrawnLook, TableWords } from './table'

export type Props<Tag extends keyof React.JSX.IntrinsicElements> = ComponentProps<Tag> & ExtraProps

/** Keeps the addresses of Strander's own too, which `Address` would not show and nothing else follows. */
export const urlTransform = (url: string) => (isOwn(url) ? url : defaultUrlTransform(url))

/** The text of a block of code when it is a diagram, which is drawn and not shown as code. */
const diagramIn = (node: Props<'pre'>['node']) => {
  const [code] = node?.children ?? []
  if (code?.type !== 'element' || code.tagName !== 'code') {
    return undefined
  }
  const { className } = code.properties
  if (!Array.isArray(className) || !className.includes('language-mermaid')) {
    return undefined
  }
  const text = code.children.map((child) => (child.type === 'text' ? child.value : '')).join('')
  return isDiagram('mermaid', text) ? text : undefined
}

/** What is drawn in the place of the elements that would lead somewhere, load something or take a press. */
const elements: Components = {
  a: ({ node, href, children }: Props<'a'>) => {
    const { dataFootnoteRef, dataFootnoteBackref } = node?.properties ?? {}
    if (dataFootnoteBackref !== undefined) {
      return null
    }
    if (dataFootnoteRef) {
      return children
    }
    const file = fileOf(href)
    if (file) {
      return (
        <FileLink file={file} line={linesAt(href)?.from}>
          {children}
        </FileLink>
      )
    }
    if (href && recordAt(href)) {
      return <RecordLink href={href}>{children}</RecordLink>
    }
    return <Address to={href}>{children}</Address>
  },
  img: ({ src, alt }: Props<'img'>) => <Address to={src}>{alt || 'Image'}</Address>,
  input: ({ checked }: Props<'input'>) => (
    <span
      role="img"
      aria-label={checked ? 'Done' : 'Not done'}
      data-checked={checked || undefined}
      className={styles.task}
    />
  ),
  pre: ({ node, children }: Props<'pre'>) => {
    const diagram = diagramIn(node)
    if (diagram !== undefined) {
      return <Diagram text={diagram} />
    }
    return <pre>{children}</pre>
  },
  aside: ({ node, children }: Props<'aside'>) => {
    const kind = node?.properties.dataNote as NoteKind
    const { name, icon } = noteKinds[kind]
    return (
      <aside aria-label={name} data-note={kind}>
        <span className={styles.sign}>
          <Icon name={icon} />
        </span>
        {children}
      </aside>
    )
  },
  ol: ({ node, children, start }: Props<'ol'>) => {
    const isSteps = node?.properties.dataSteps !== undefined
    return isSteps ? (
      <ol data-steps="" aria-label="Walkthrough">
        {children}
      </ol>
    ) : (
      <ol start={start}>{children}</ol>
    )
  },
  details: Folded,
  summary: ({ children }: Props<'summary'>) => (
    <summary data-title="">
      <span className={styles.sign}>
        <Icon name="chevron-right" />
      </span>
      {children}
    </summary>
  ),
  // One wider than its place scrolls in it, also by the keyboard.
  table: ({ node, children }: Props<'table'>) => {
    const isComparison = node?.properties.dataComparison !== undefined
    return (
      <div
        role="group"
        aria-label={isComparison ? 'Comparison' : 'Table'}
        tabIndex={0}
        data-comparison={isComparison || undefined}
        className={styles.table}
      >
        <table>{children}</table>
      </div>
    )
  },
  figure: ({ node, children }: Props<'figure'>) => {
    const { dataLook, dataWords } = node?.properties ?? {}
    const words = JSON.parse(dataWords as string) as TableWords
    return drawTable(dataLook as DrawnLook, words) ?? children
  }
}

export const Level = createContext<MarkdownProps['level']>(2)

/** One of two looks for a heading, so that no text brings a size of its own. */
const headingOf =
  (depth: number) =>
  ({ children }: { children?: ReactNode }) => {
    const Tag = use(Level) === 2 && depth <= 2 ? 'h2' : 'h3'
    return <Tag>{children}</Tag>
  }

export const components: Components = {
  ...elements,
  p: Paragraph,
  h1: headingOf(1),
  h2: headingOf(2),
  h3: headingOf(3),
  h4: headingOf(4),
  h5: headingOf(5),
  h6: headingOf(6)
}
