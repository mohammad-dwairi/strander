import {
  type CSSProperties,
  use,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Checkbox,
  Dialog,
  Heading,
  Label,
  Modal,
  ModalOverlay,
  Radio,
  RadioGroup,
} from "react-aria-components";
import { showOnPaper } from "../../components/appearance";
import { Banner } from "../../components/Banner";
import { Button } from "../../components/Button";
import { Buttons } from "../../components/Buttons";
import { Icon } from "../../components/Icon";
import { fileOf } from "../../components/markdown/fileLinks";
import { type Live, LiveContext } from "../../components/markdown/live";
import {
  MarkdownTree,
  ownLinksIn,
  Source,
} from "../../components/markdown/Markdown";
import { useTree } from "../../components/markdown/useTree";
import { errorWords } from "../words";
import styles from "./CopyView.module.css";
import { markdownCopy } from "./markdown";
import { documentCopy, usePrint, useSaveCopy, useWhenRead } from "./queries";
import { snapshotOf } from "./snapshot";

const formats = {
  web: {
    name: "Web page",
    about: "One file that opens in any browser.",
    action: "Save web page…",
  },
  pdf: {
    name: "PDF or paper",
    about: "Choose “Save as PDF” in the next dialog, or a printer.",
    action: "Print…",
  },
  markdown: {
    name: "Markdown",
    about: "The text, with what it shows written out.",
    action: "Save Markdown…",
  },
} as const;
type Format = keyof typeof formats;

const day = new Intl.DateTimeFormat("en-GB", { dateStyle: "long" });

/** The heights that a page of HTML can have in a copy, in pixels. */
const [LOWEST, HIGHEST] = [200, 6000];

export interface CopyViewProps {
  readonly title: string;
  readonly text: string;
  readonly onClose: () => void;
}

/**
 * A copy of a document for others, as they will see it: on light ground, with what it shows as that is now, and the day
 * beside it. The person says what goes with it before anything is saved, and code stays here unless they say so.
 */
export function CopyView({ title, text, onClose }: CopyViewProps) {
  const tree = useTree(text);
  const parts = useMemo(() => {
    const all = typeof tree === "string" ? [] : ownLinksIn(tree).alone;
    return [...new Map(all.map((part) => [part.href, part])).values()];
  }, [tree]);
  /** What the person said of a part, by its address. Of the others, everything goes with it but code. */
  const [said, setSaid] = useState<ReadonlyMap<string, boolean>>(new Map());
  /** How high each page of HTML is. Nobody but the person can see where one ends, because it is sealed. */
  const [heights, setHeights] = useState<ReadonlyMap<string, number>>(
    new Map(),
  );
  const heightOf = (href: string) => heights.get(href) ?? 600;
  const [format, setFormat] = useState<Format>("web");
  const sheet = useRef<HTMLElement>(null);
  const [date] = useState(() => day.format(new Date()));
  const save = useSaveCopy();
  const print = usePrint();
  const whenRead = useWhenRead();
  const [isReading, setReading] = useState(false);
  const isIn = (href: string) => said.get(href) ?? fileOf(href) === undefined;
  const live = use(LiveContext);
  const names = live?.names;
  const ask = live?.ask;
  const drawn: Live | undefined = live && {
    ...live,
    // Nobody can follow a link to Strander in a copy, so it is only its words.
    names: new Map(),
    draw: (part) =>
      isIn(part.href) ? (
        <div
          data-copied={part.href}
          style={
            { "--page-height": `${heightOf(part.href)}px` } as CSSProperties
          }
        >
          {live.draw(part)}
          <div className={styles.below}>
            <p>As of {date}</p>
            <label data-only-here className={styles.height}>
              Height
              <input
                type="range"
                min={LOWEST}
                max={HIGHEST}
                step={40}
                value={heightOf(part.href)}
                onChange={({ target }) =>
                  setHeights(new Map(heights).set(part.href, +target.value))
                }
              />
            </label>
          </div>
        </div>
      ) : (
        <></>
      ),
  };

  useEffect(() => showOnPaper(), []);
  useEffect(() => {
    const root = document.documentElement;
    root.toggleAttribute("data-copying", true);
    return () => void root.toggleAttribute("data-copying", false);
  }, []);
  useEffect(
    () =>
      ask?.(
        parts
          .map(({ href }) => href)
          .filter((href) => fileOf(href) === undefined),
      ),
    [ask, parts],
  );

  const submit = async () => {
    if (!sheet.current || typeof tree === "string") return;
    setReading(true);
    await whenRead(sheet.current);
    setReading(false);
    // They left meanwhile.
    if (!sheet.current) return;
    if (format === "pdf") return print.mutateAsync();
    const shown = (href: string) =>
      sheet.current!.querySelector(`[data-copied="${CSS.escape(href)}"]`);
    const copy =
      format === "web"
        ? documentCopy(snapshotOf(sheet.current))
        : ({
            kind: "markdown",
            text: markdownCopy(title, text, tree, shown, date),
          } as const);
    if (await save.mutateAsync({ title, copy })) onClose();
  };
  const isPending = isReading || save.isPending || print.isPending;
  const error = save.error ?? print.error;

  return (
    <ModalOverlay
      isOpen
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      className={styles.overlay}
    >
      <Modal className={styles.modal}>
        <Dialog className={styles.dialog}>
          <form
            className={styles.side}
            onSubmit={(event) => {
              event.preventDefault();
              // The mutation has the reason of a failure.
              if (!isPending) void submit().catch(() => {});
            }}
          >
            <Heading slot="title" className={styles.title}>
              Save a copy
            </Heading>
            <div className={styles.choices}>
              <RadioGroup
                value={format}
                onChange={(format) => setFormat(format as Format)}
                className={styles.group}
              >
                <Label className={styles.label}>Format</Label>
                {(Object.keys(formats) as Format[]).map((id) => (
                  <Radio key={id} value={id} className={styles.choice}>
                    <span aria-hidden className={styles.dot} />
                    <span>
                      <span className={styles.name}>{formats[id].name}</span>
                      <span className={styles.about}>{formats[id].about}</span>
                    </span>
                  </Radio>
                ))}
              </RadioGroup>
              {parts.length > 0 && (
                <div
                  role="group"
                  aria-label="Goes with it"
                  className={styles.group}
                >
                  <p className={styles.label}>Goes with it</p>
                  {parts.map(({ href, words }) => (
                    <Checkbox
                      key={href}
                      isSelected={isIn(href)}
                      onChange={(isSelected) =>
                        setSaid(new Map(said).set(href, isSelected))
                      }
                      className={styles.choice}
                    >
                      <span aria-hidden className={styles.check}>
                        <Icon name="check" />
                      </span>
                      <span className={styles.name}>
                        {names?.get(href) ?? words}
                      </span>
                    </Checkbox>
                  ))}
                  <p className={styles.hint}>
                    Whoever gets the copy sees these as they are now. It does
                    not change with them.
                  </p>
                </div>
              )}
              {error && <Banner>{errorWords(error)}</Banner>}
            </div>
            <footer className={styles.footer}>
              <Buttons>
                <Button onPress={onClose}>Cancel</Button>
                <Button
                  kind="primary"
                  type="submit"
                  isPending={isPending}
                  isDisabled={tree === "waiting"}
                >
                  {formats[format].action}
                </Button>
              </Buttons>
            </footer>
          </form>
          <div
            tabIndex={0}
            role="region"
            aria-label="The copy"
            className={styles.desk}
          >
            <article
              ref={sheet}
              data-on-paper={format === "pdf" || undefined}
              className={styles.sheet}
            >
              <h1 className={styles.heading}>{title}</h1>
              <LiveContext value={drawn}>
                {tree === "refused" ? (
                  <Source text={text} />
                ) : (
                  <MarkdownTree
                    tree={tree === "waiting" ? undefined : tree}
                    level={2}
                    isUnfolded={format === "pdf"}
                  />
                )}
              </LiveContext>
            </article>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
