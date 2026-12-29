import { Component, type ContextType, Fragment, type ReactNode } from 'react'

import { errorKind, FailureLogContext } from '@components/failures'

/** An editor that fails again so soon after it began anew cannot show its text, in milliseconds. */
const SOON = 1000

interface Props {
  /** Draws the editor, which knows whether it stands in for one that failed. */
  readonly children: (isAnew: boolean) => ReactNode
  /** Stands in for an editor that cannot show its text. */
  readonly plain: ReactNode
}

interface State {
  readonly hasFailed: boolean
  readonly isPlain: boolean
  /** Counts the editors that failed, so that each one after it is new. */
  readonly turn: number
}

/**
 * Keeps an editor that failed while it was drawn from taking the window with it, and with that whatever else is open.
 * It begins anew with the text as it was written by then.
 */
export class EditorError extends Component<Props, State> {
  static override readonly contextType = FailureLogContext

  declare context: ContextType<typeof FailureLogContext>

  override state: State = { hasFailed: false, isPlain: false, turn: 0 }

  private failedAt = -Infinity

  static getDerivedStateFromError() {
    return { hasFailed: true }
  }

  override componentDidCatch(error: unknown) {
    // Nothing simpler is left to show, so the window says that something went wrong.
    if (this.state.isPlain) {
      throw error
    }
    this.context(`An editor could not be drawn: ${errorKind(error)}`)
    const now = performance.now()
    const isPlain = now - this.failedAt < SOON
    this.failedAt = now
    this.setState(({ turn }) => ({ hasFailed: false, isPlain, turn: turn + 1 }))
  }

  override render() {
    const { hasFailed, isPlain, turn } = this.state
    if (hasFailed) {
      return null
    }
    return isPlain ? this.props.plain : <Fragment key={turn}>{this.props.children(turn > 0)}</Fragment>
  }
}
