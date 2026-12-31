import { type ComponentProps, createContext, type ReactNode, use } from 'react'
import { type Components, defaultUrlTransform, type ExtraProps } from 'react-markdown'

import { Icon } from '@components/controls'
import { Diagram, isDiagram } from '@components/diagram'
import { fileOf, isOwn, linesAt, recordAt } from '@components/links'
import { type NoteKind, noteKinds } from './boxes'
import { Code } from './code'
import { drawTable } from './drawn-table'
import { Folded } from './folded'
import { FileLink, RecordLink, WebLink } from './links'
import type { MarkdownProps } from './markdown'
import styles from './markdown.module.css'
import { Paragraph } from './paragraph'
import { Picture } from './picture'
import type { DrawnLook, TableWords } from './table'
import { wordsOf } from './words-of'

export type Props<Tag extends keyof React.JSX.IntrinsicElements> = ComponentProps<Tag> & ExtraProps

/** Keeps the addresses of Strander's own too, which `Address` would not show and nothing else follows. */
export const urlTransform = (url: string) => (isOwn(url) ? url : defaultUrlTransform(url))

/** A block of code that says its language, with its text. */
const codeIn = (node: Props<'pre'>['node']) => {
  const [code] = node?.children ?? []
  if (code?.type !== 'element' || code.tagName !== 'code') {
    return undefined
  }
  const { className } = code.properties
  const says = Array.isArray(className) ? className.find((one) => String(one).startsWith('language-')) : undefined
  if (!says) {
    return undefined
  }
  const text = code.children.map((child) => (child.type === 'text' ? child.value : '')).join('')
  return { language: String(says).slice('language-'.length), text, hasCuts: code.children.length > 1 }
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
    const link = { words: node ? wordsOf(node) : '', children }
    const file = fileOf(href)
    if (file) {
      return <FileLink file={file} line={linesAt(href)?.from} {...link} />
    }
    return href && recordAt(href) ? <RecordLink href={href} {...link} /> : <WebLink to={href} {...link} />
  },
  img: Picture,
  input: ({ checked }: Props<'input'>) => (
    <span
      role="img"
      aria-label={checked ? 'Done' : 'Not done'}
      data-checked={checked || undefined}
      className={styles.task}
    />
  ),
  pre: ({ node, children }: Props<'pre'>) => {
    const code = codeIn(node)
    if (code && isDiagram(code.language, code.text)) {
      return <Diagram text={code.text} />
    }
    // Words that were cut, so that they do not hold the window, stay cut and have no colours.
    return code && !code.hasCuts ? <Code language={code.language} text={code.text} /> : <pre>{children}</pre>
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
  section: ({ node, children }: Props<'section'>) => {
    const { dataAnswer, ariaLabel } = node?.properties ?? {}
    return (
      <section aria-label={ariaLabel} data-answer={dataAnswer}>
        {dataAnswer === 'open' && (
          <span className={styles.sign}>
            <Icon name="answer" />
          </span>
        )}
        {children}
      </section>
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
      <span>{children}</span>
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
