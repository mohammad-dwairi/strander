import {
  Autocomplete,
  Button,
  Dialog,
  DialogTrigger,
  Input,
  Menu,
  MenuItem,
  Popover,
  SearchField,
  useFilter,
} from "react-aria-components";
import { Banner } from "../../components/Banner";
import { IconButton } from "../../components/Button";
import { Icon } from "../../components/Icon";
import type { ItemSummary } from "../../ipc/types/ItemSummary";
import type { Part } from "../../ipc/types/Part";
import { errorWords } from "../words";
import styles from "./Details.module.css";
import { KindIcon } from "./KindIcon";
import { kindWords, sectionWords } from "./kindWords";
import { useChangeLink, useItem } from "./queries";

export interface DetailsProps {
  readonly workspaceId: string;
  /** Nothing for the workspace itself. */
  readonly projectId: string | null;
  readonly item: ItemSummary;
  readonly items: readonly ItemSummary[];
  readonly onOpen: (id: string) => void;
  readonly onHide: () => void;
}

/** What is known of the open item: whether it has each section of its format, and what it is linked to. */
export function Details({
  workspaceId,
  projectId,
  item,
  items,
  onOpen,
  onHide,
}: DetailsProps) {
  const place = { workspaceId, projectId, id: item.id };
  const whole = useItem(place);
  const link = useChangeLink();
  const linked = items.filter(({ id }) => item.linked.includes(id));
  // A scratch goes as easily as it came, so nothing is linked to one.
  const others = items.filter(
    ({ id, kind }) =>
      id !== item.id && kind !== "scratch" && !item.linked.includes(id),
  );
  const change = (otherId: string, isLinked: boolean) =>
    link.mutate({ ...place, otherId, isLinked });
  return (
    <section aria-label="Details" className={styles.panel}>
      <header className={styles.header}>
        <h2 className={styles.title}>Details</h2>
        <IconButton icon="minus" label="Hide details" onPress={onHide} />
      </header>
      <div className={styles.content}>
        <section>
          <h3 className={styles.label}>{kindWords[item.kind].format}</h3>
          <ul className={styles.list}>
            {whole.data?.format.map((part) => (
              <FormatRow key={part.section} {...part} />
            ))}
          </ul>
        </section>
        <section>
          <h3 className={styles.label}>Linked here</h3>
          {linked.length > 0 && (
            <ul aria-label="Linked here" className={styles.list}>
              {linked.map(({ id, kind, title }) => (
                <li key={id} className={styles.link}>
                  <Button className={styles.row} onPress={() => onOpen(id)}>
                    <KindIcon kind={kind} />
                    <span className={styles.name}>{title}</span>
                  </Button>
                  <Button
                    aria-label={`Remove the link to ${title}`}
                    className={styles.remove}
                    onPress={() => change(id, false)}
                  >
                    <Icon name="close" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {others.length > 0 && (
            <LinkPicker
              label={projectId ? "Link a plan or document" : "Link a document"}
              items={others}
              onPick={(id) => change(id, true)}
            />
          )}
          {linked.length + others.length === 0 && (
            <p className={styles.nothing}>
              There is nothing else here to link to yet.
            </p>
          )}
          {link.error && <Banner>{errorWords(link.error)}</Banner>}
        </section>
      </div>
    </section>
  );
}

function FormatRow({ section, state }: Part) {
  return (
    <li data-state={state} className={styles.row}>
      <Icon name={state === "written" ? "check" : "minus"} />
      <span className={styles.name}>{sectionWords[section]}</span>
      {state !== "written" && (
        <span className={styles.state}>
          {state === "empty" ? "Empty" : "Unfinished"}
        </span>
      )}
    </li>
  );
}

/** Finds one of the other items by its name. */
function LinkPicker({
  label,
  items,
  onPick,
}: {
  readonly label: string;
  readonly items: readonly ItemSummary[];
  readonly onPick: (id: string) => void;
}) {
  const { contains } = useFilter({ sensitivity: "base" });
  return (
    <DialogTrigger>
      <Button className={`${styles.row} ${styles.add}`}>
        <Icon name="plus" />
        {label}
      </Button>
      <Popover className={styles.popover} placement="bottom end">
        <Dialog aria-label={label} className={styles.picker}>
          {({ close }) => (
            <Autocomplete filter={contains}>
              <SearchField aria-label="Find by name" autoFocus>
                <Input placeholder="Find by name" className={styles.find} />
              </SearchField>
              <Menu
                aria-label="Names"
                className={styles.menu}
                renderEmptyState={() => (
                  <p className={styles.nothing}>Nothing has that name.</p>
                )}
              >
                {items.map(({ id, kind, title }) => (
                  <MenuItem
                    key={id}
                    id={id}
                    textValue={title}
                    className={styles.item}
                    onAction={() => {
                      onPick(id);
                      close();
                    }}
                  >
                    <KindIcon kind={kind} />
                    <span className={styles.name}>{title}</span>
                  </MenuItem>
                ))}
              </Menu>
            </Autocomplete>
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
