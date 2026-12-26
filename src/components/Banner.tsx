import styles from "./Banner.module.css";
import { Button } from "./Button";
import { Icon } from "./Icon";

export interface BannerProps {
  /** What went wrong, and what the person can do. */
  readonly children: string;
  /** Tries again what failed. */
  readonly onRetry?: () => void;
}

/** Says that something failed, and is read out when it appears. */
export function Banner({ children, onRetry }: BannerProps) {
  return (
    <div role="alert" className={styles.banner}>
      <span className={styles.icon}>
        <Icon name="warning" />
      </span>
      <p className={styles.words}>{children}</p>
      {onRetry && <Button onPress={onRetry}>Try again</Button>}
    </div>
  );
}
