import { Component, type FC, type ReactNode } from 'react'

import { Drawn } from './drawn'
import { Source } from './source'
import type { From } from './tree'

export interface MarkdownProps {
  /** Markdown that a person or an AI session wrote. It is never trusted. */
  readonly text: string
  /** The level of its largest headings: the text can stand under a title, or under the heading of a section. */
  readonly level: 2 | 3
  /** Where it is from. The HTML in one of GitHub is drawn as elements of ours, and is text in any other. */
  readonly from?: From
}

/** Shows the text as it was written when it could not be drawn, so that it never takes the window with it. */
class SourceOnFailure extends Component<{ readonly text: string; readonly children: ReactNode }, { failed?: string }> {
  override state: { failed?: string } = {}

  static getDerivedStateFromError() {
    return { failed: '' }
  }

  override componentDidCatch() {
    this.setState({ failed: this.props.text })
  }

  override render() {
    const { text, children } = this.props
    const { failed } = this.state
    return failed === '' || failed === text ? <Source text={text} /> : children
  }
}

/**
 * Draws Markdown, which only this file may. The text says what is a heading, a list or a table, and never how one
 * looks. Nothing in it acts: HTML is text or an element of ours, no image is loaded here, and no link can be followed but in the text of an
 * item and, to the web alone, in one of GitHub, when the person presses it.
 */
export const Markdown: FC<MarkdownProps> = (props) => (
  <SourceOnFailure text={props.text}>
    <Drawn {...props} />
  </SourceOnFailure>
)
