import { Component, type FC, type ReactNode } from 'react'

import { Drawn } from './drawn'
import { Source } from './source'

export interface MarkdownProps {
  /** Markdown that a person or an AI session wrote. It is never trusted. */
  readonly text: string
  /** The level of its largest headings: the text can stand under a title, or under the heading of a section. */
  readonly level: 2 | 3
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
 * looks. Nothing in it acts: HTML is text, no image is loaded, and no link can be followed but one to a file of the code,
 * in a text of the person’s own project.
 */
export const Markdown: FC<MarkdownProps> = (props) => (
  <SourceOnFailure text={props.text}>
    <Drawn {...props} />
  </SourceOnFailure>
)
