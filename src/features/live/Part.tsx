import {
  createContext,
  type MouseEvent,
  type ReactNode,
  use,
  useState,
} from "react";
import { Button } from "react-aria-components";
import { IconButton } from "../../components/Button";
import { LinkMenu } from "../../components/editor/LinkMenu";
import { Icon } from "../../components/Icon";
import {
  formOf,
  type LiveControls,
  shownAs,
} from "../../components/markdown/live";
import styles from "./Live.module.css";

/** The address of the link that a part is, and what can be done with it where the text is written. */
export const Controls = createContext<
  Partial<LiveControls> & { readonly href: string; readonly words: string }
>({ href: "", words: "" });

/** Whether nothing is shown but what it is, as the person chose. */
export const useIsCompact = () => formOf(use(Controls).href) === "card";

export interface PartProps {
  readonly icon: ReactNode;
  /** The name of the colour that its strand has in the cable. */
  readonly knot: string;
  /** The name of a ticket, before its title. */
  readonly name?: string;
  readonly title: string;
  readonly fact?: ReactNode;
  /** What can be chosen of what it shows, as a section of its menu. */
  readonly choices?: ReactNode;
  readonly onOpen: () => void;
  readonly children?: ReactNode;
}

/**
 * One live part, in a box, so that nobody takes what it shows for the text around it: what it is, with its name that opens
 * it, and what it shows. A press anywhere else opens its menu where the text is written.
 */
export function Part({
  icon,
  knot,
  name,
  title,
  fact,
  choices,
  onOpen,
  children,
}: PartProps) {
  const isCompact = useIsCompact();
  return (
    <Box label={title} knot={knot} onOpen={onOpen} choices={choices}>
      {(options) => (
        <>
          <div className={styles.head}>
            {icon}
            <Button className={styles.name} onPress={onOpen}>
              {name && <span className={styles.key}>{name}</span>}
              {title}
            </Button>
            <span className={styles.fact}>{fact}</span>
            {options}
          </div>
          {!isCompact && children}
        </>
      )}
    </Box>
  );
}

/** A link that leads to nothing, with the words that it was written with. */
export function Nothing({
  words,
  children,
}: {
  readonly words: string;
  readonly children: ReactNode;
}) {
  return (
    <Box label={words}>
      {(options) => (
        <div className={styles.head}>
          <span className={styles.gone}>
            <Icon name="link-off" />
          </span>
          <span className={styles.lost}>{words}</span>
          <span className={styles.fact}>{children}</span>
          {options}
        </div>
      )}
    </Box>
  );
}

interface BoxProps {
  readonly label: string;
  readonly knot?: string;
  readonly choices?: ReactNode;
  readonly onOpen?: () => void;
  /** Gets the button that opens the menu, or nothing where the text is only read. */
  readonly children: (options: ReactNode) => ReactNode;
}

function Box({ label, knot, choices, onOpen, children }: BoxProps) {
  const { href, words, onChange, onReplace } = use(Controls);
  const [menuAt, setMenuAt] = useState<{ x: number; y: number }>();
  const canChoose = onChange !== undefined && onReplace !== undefined;
  const openMenu = (event: MouseEvent) => {
    const { target, clientX, clientY } = event;
    if (!canChoose) return;
    if (event.type === "click" && (target as Element).closest("button")) return;
    event.preventDefault();
    setMenuAt({ x: clientX, y: clientY });
  };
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
                  const { left, bottom } = target.getBoundingClientRect();
                  setMenuAt({ x: left, y: bottom });
                }}
              />
            </span>
          ),
        )}
      </section>
      {canChoose && menuAt && (
        <LinkMenu
          at={menuAt}
          href={href}
          words={words}
          onOpen={onOpen}
          onShow={(form) => onChange(shownAs(href, form))}
          onReplace={onReplace}
          onClose={() => setMenuAt(undefined)}
        >
          {choices}
        </LinkMenu>
      )}
    </>
  );
}
