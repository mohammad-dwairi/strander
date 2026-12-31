import type { ComponentProps, CSSProperties, FC, ReactNode } from 'react'

import { IconButton, type ResizeHandleProps } from '@components/controls'
import styles from './panel.module.css'

export interface PanelProps extends Omit<ComponentProps<'section'>, 'title' | 'className' | 'style' | 'aria-label'> {
  /** Names it to assistive technology, and is its title where there is no other. */
  readonly label: string
  /** Another title, or what stands in its place. */
  readonly title?: ReactNode
  /** The side of the window that it is at. */
  readonly side: ResizeHandleProps['side']
  /** The custom property that holds its size, the one that its `ResizeHandle` writes. */
  readonly property: ResizeHandleProps['property']
  /** Goes one step back, for a panel with several steps. */
  readonly onBack?: () => void
  /** What fills the header beside the title, such as a row of tabs. */
  readonly beside?: ReactNode
  /** What can be done, before the button that hides it. */
  readonly actions?: ReactNode
  /** The button that hides it. */
  readonly hide: Pick<ComponentProps<typeof IconButton>, 'label' | 'keysOf' | 'onPress'>
  /** Whether it scrolls as a whole when the window is too low for all of it. */
  readonly scrolls?: boolean
}

/** A panel at a side of the window, with its title and its buttons at the top. */
export const Panel: FC<PanelProps> = ({
  label,
  title = label,
  side,
  property,
  onBack,
  beside,
  actions,
  hide,
  scrolls,
  children,
  ...props
}) => (
  <section
    {...props}
    aria-label={label}
    data-side={side}
    data-scrolls={scrolls || undefined}
    className={styles.panel}
    style={{ '--size': `var(${property})` } as CSSProperties}
  >
    <header className={styles.header} data-back={onBack && true}>
      {onBack && <IconButton icon="left" label="Back" onPress={onBack} />}
      {typeof title === 'string' ? <h2 className={styles.title}>{title}</h2> : title}
      {beside && <div className={styles.beside}>{beside}</div>}
      {actions}
      <IconButton icon="minus" {...hide} />
    </header>
    {children}
  </section>
)
