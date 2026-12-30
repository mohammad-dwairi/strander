import { Component, type ReactNode } from 'react'

import { Standing } from '@app/opening'
import { shellStyles as styles } from '@app/shell'
import { errorKind } from '@components/failures'
import { logError } from '@records/window'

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
      // Without the bar of the window, which can be what failed. The window is still moved by the place where it is.
      <div className={styles.window}>
        <div data-tauri-drag-region className={styles.barless} />
        <div className={styles.middle} data-alone>
          <main className={styles.panel}>
            <Standing title="Something went wrong in Strander" onRetry={() => this.setState({ hasFailed: false })}>
              What you saved is safe.
            </Standing>
          </main>
        </div>
      </div>
    )
  }
}
