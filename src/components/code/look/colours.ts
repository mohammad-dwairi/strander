import { HighlightStyle } from '@codemirror/language'
import { tags } from '@lezer/highlight'

import styles from './colours.module.css'

/** What each word of a language is, wherever code is shown. */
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
    class: styles.keyword
  },
  {
    tag: [tags.string, tags.special(tags.string), tags.attributeValue],
    class: styles.string
  },
  {
    tag: [tags.escape, tags.regexp, tags.character, tags.inserted],
    class: styles.escape
  },
  { tag: tags.number, class: styles.number },
  {
    tag: tags.comment,
    class: styles.comment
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
    class: styles.function
  },
  {
    tag: [tags.meta, tags.annotation, tags.attributeName],
    class: styles.annotation
  },
  {
    tag: [tags.propertyName, tags.constant(tags.variableName)],
    class: styles.field
  },
  {
    tag: [tags.heading, tags.strong],
    class: styles.strong
  },
  { tag: tags.emphasis, class: styles.emphasis },
  { tag: tags.strikethrough, class: styles.gone },
  { tag: [tags.invalid, tags.deleted], class: styles.wrong }
])
