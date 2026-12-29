import { Component, type ReactNode } from 'react'

import { Banner } from '@components/controls'
import { errorKind } from '@components/failures'
import { logError } from '@records/window'
import styles from './window-error.module.css'

interface Props {
  readonly children: ReactNode
}

/** Stands in for a window that failed while it was drawn. */
export class WindowError extends Component<Props, { hasFailed: boolean }> {
  override state = { hasFailed: false }

  static getDerivedStateFromError() {
    return { hasFailed: true }
  }

  /** Logs the kind and the place of the error and never its message, which can hold what a person wrote. */
  override componentDidCatch(error: unknown) {
    logError(`The window could not be drawn: ${errorKind(error)}`)
  }

  override render() {
    if (!this.state.hasFailed) {
      return this.props.children
    }
    return (
      <main className={styles.window}>
        <Banner onRetry={() => this.setState({ hasFailed: false })}>
          Something went wrong in Strander. What you saved is safe.
        </Banner>
      </main>
    )
  }
}
