import styles from "./Banner.module.css";
import { Button } from "./Button";
import { Icon } from "./Icon";

export interface BannerProps {
  /** What went wrong, and what the person can do. */
  readonly children: string;
  /** Tries again what failed. */
  readonly onRetry?: () => void;
  /** What the person can choose between instead. */
  readonly actions?: readonly {
    readonly name: string;
    readonly onPress: () => void;
  }[];
}

/** Says that something failed, and is read out when it appears. */
export function Banner({ children, onRetry, actions = [] }: BannerProps) {
  return (
    <div role="alert" className={styles.banner}>
      <span className={styles.icon}>
        <Icon name="warning" />
      </span>
      <p className={styles.words}>{children}</p>
      {onRetry && <Button onPress={onRetry}>Try again</Button>}
      {actions.map(({ name, onPress }) => (
        <Button key={name} onPress={onPress}>
          {name}
        </Button>
      ))}
    </div>
  );
}
