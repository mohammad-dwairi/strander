import { type FC, type MouseEvent, type ReactNode, use, useState } from 'react'

import { IconButton } from '@components/controls'
import { LinkMenu } from '@components/editor'
import { shownAs, webAddress } from '@components/links'
import styles from '../live.module.css'
import { Controls } from './controls'

interface BoxProps {
  readonly label: string
  readonly knot?: string
  readonly choices?: ReactNode
  readonly onOpen?: () => void
  /** Gets the button that opens the menu, or nothing where the text is only read. */
  readonly children: (options: ReactNode) => ReactNode
}

export const Box: FC<BoxProps> = ({ label, knot, choices, onOpen, children }) => {
  const { href, words, as, onChange, onReplace } = use(Controls)
  const [menuAt, setMenuAt] = useState<{ x: number; y: number }>()
  const canChoose = onChange !== undefined && onReplace !== undefined
  const openMenu = (event: MouseEvent) => {
    const { target, clientX, clientY } = event
    if (!canChoose) {
      return
    }
    if (event.type === 'click' && (target as Element).closest('button')) {
      return
    }
    event.preventDefault()
    setMenuAt({ x: clientX, y: clientY })
  }
  return (
    <>
      <section
        aria-label={label}
        data-knot={knot}
        data-can-choose={canChoose || undefined}
        className={styles.part}
        onClick={openMenu}
        onContextMenu={openMenu}
      >
        {children(
          canChoose && (
            <span className={styles.options}>
              <IconButton
                icon="chevron-down"
                label="Link options"
                data-part-options
                onPress={({ target }) => {
                  const { left, bottom } = target.getBoundingClientRect()
                  setMenuAt({ x: left, y: bottom })
                }}
              />
            </span>
          )
        )}
      </section>
      {canChoose && menuAt && (
        <LinkMenu
          at={menuAt}
          href={href}
          words={words}
          as={as ?? undefined}
          onOpen={onOpen}
          onShow={(form) => (webAddress(href) ? onChange(href, form) : onChange(shownAs(href, form)))}
          onReplace={onReplace}
          onClose={() => setMenuAt(undefined)}
        >
          {choices}
        </LinkMenu>
      )}
    </>
  )
}
