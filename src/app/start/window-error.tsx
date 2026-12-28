import { Component, type ReactNode } from "react";
import { Banner } from "../../components/controls";
import { logError } from "../../ipc/commands";
import styles from "./window-error.module.css";

interface Props {
  readonly children: ReactNode;
}

/** Stands in for a window that failed while it was drawn. */
export class WindowError extends Component<Props, { hasFailed: boolean }> {
  state = { hasFailed: false };

  static getDerivedStateFromError() {
    return { hasFailed: true };
  }

  /** Logs the kind of the error and never its message, which can hold what a person wrote. */
  componentDidCatch(error: unknown) {
    const kind = error instanceof Error ? error.name : typeof error;
    logError(`The window could not be drawn: ${kind}`);
  }

  render() {
    if (!this.state.hasFailed) return this.props.children;
    return (
      <main className={styles.window}>
        <Banner onRetry={() => this.setState({ hasFailed: false })}>
          Something went wrong in Strander. What you saved is safe.
        </Banner>
      </main>
    );
  }
}
