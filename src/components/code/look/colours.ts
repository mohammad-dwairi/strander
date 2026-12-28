import { HighlightStyle } from '@codemirror/language'
import { tags } from '@lezer/highlight'

/** The colours of the language, as `code-themes.css` names them. */
export const colours = HighlightStyle.define([
  {
    tag: [
      tags.keyword,
      tags.modifier,
      tags.operatorKeyword,
      tags.bool,
      tags.null,
      tags.self,
      tags.atom,
      tags.processingInstruction,
      tags.tagName,
      tags.standard(tags.typeName)
    ],
    color: 'var(--code-keyword)'
  },
  {
    tag: [tags.string, tags.special(tags.string), tags.attributeValue],
    color: 'var(--code-string)'
  },
  {
    tag: [tags.escape, tags.regexp, tags.character, tags.inserted],
    color: 'var(--code-escape)'
  },
  { tag: tags.number, color: 'var(--code-number)' },
  {
    tag: tags.comment,
    color: 'var(--code-comment)',
    fontStyle: 'italic'
  },
  {
    tag: [
      tags.function(tags.variableName),
      tags.function(tags.propertyName),
      tags.function(tags.definition(tags.variableName)),
      tags.labelName,
      tags.url,
      tags.link
    ],
    color: 'var(--code-function)'
  },
  {
    tag: [tags.meta, tags.annotation, tags.attributeName],
    color: 'var(--code-annotation)'
  },
  {
    tag: [tags.propertyName, tags.constant(tags.variableName)],
    color: 'var(--code-field)'
  },
  {
    tag: [tags.heading, tags.strong],
    color: 'var(--text-strong)',
    fontWeight: '600'
  },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.strikethrough, textDecoration: 'line-through' },
  { tag: [tags.invalid, tags.deleted], color: 'var(--text-danger)' }
])
