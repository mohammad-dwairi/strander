import { type ReactNode, useSyncExternalStore } from "react";
import { Icon } from "../../components/Icon";
import {
  ContextMenu,
  MenuItem,
  MenuLine,
  MenuSection,
  MoreMenu,
  Submenu,
} from "../../components/Menu";
import { useAppearance } from "../../components/appearance";
import type { Look } from "../../ipc/types/Look";
import type { Screens } from "../../ipc/types/Screens";
import styles from "./ItemActions.module.css";
import { type Draft, lookOf } from "./draft";
import { isUnsaved, type Writing, type Writings } from "./writings";

export interface ItemActionsProps {
  readonly id: string;
  readonly writings: Writings;
  /** Nothing for a scratch, which is in no folder. */
  readonly onMove?: () => void;
  readonly onDelete: () => void;
  /** What pins it to a home page. */
  readonly pins: ReactNode;
  /** Nothing for what is no document. */
  readonly onPresent?: () => void;
  /** Makes a copy for others. Nothing for what no copy is made of. */
  readonly onCopyOut?: () => void;
  /** Whether the file is shown that a page is made of, and what shows and hides it. Nothing for any other item. */
  readonly file?: { readonly isShown: boolean; readonly onToggle: () => void };
  /** Where the page was pressed with the right button, which opens the same menu there. */
  readonly menuAt?: { readonly x: number; readonly y: number };
  readonly onMenuClose: () => void;
}

/** Where a new screen starts when a document is presented, beside the breaks that the person made. */
const screenWords: Record<Screens, string> = {
  headings: "Headings",
  "all-headings": "Headings and small headings",
  breaks: "Screen breaks only",
};

/** What the person chooses of the look of one document. */
const looks = [
  { of: "texture", name: "Paper texture" },
  { of: "cable", name: "Cable to what it shows" },
] as const satisfies readonly { of: keyof Look; name: string }[];

/** The keys that present the open document, or the one whose row has the focus. */
export const PRESENT_KEYS = "⌥⌘P";

/** What can be done with the open item, and whether what is typed in it is saved. */
export function ItemActions({
  id,
  writings,
  onMove,
  onDelete,
  pins,
  onPresent,
  onCopyOut,
  file,
  menuAt,
  onMenuClose,
}: ItemActionsProps) {
  const all = useSyncExternalStore(writings.subscribe, writings.all);
  const writing = all.get(id);
  const draft = writing?.draft;
  const content = draft?.content;
  const { hasTexture, hasCable } = useAppearance();
  const defaults = { texture: hasTexture, cable: hasCable };
  const look = content && lookOf(content);
  const chooseLook = (of: keyof Look, isOn?: boolean) =>
    writings.change(id, {
      ...draft!,
      content: { ...content!, look: { ...look, [of]: isOn } },
    } as Draft);
  const items = (
    <>
      {onPresent && (
        <MenuItem
          icon={<Icon name="present" />}
          name="Present"
          shortcut={PRESENT_KEYS}
          onAction={onPresent}
        />
      )}
      {onPresent && content?.kind === "document" && (
        <Submenu icon={<Icon name="screen-break" />} name="New screen at">
          {(Object.keys(screenWords) as Screens[]).map((screens) => (
            <MenuItem
              key={screens}
              name={screenWords[screens]}
              isCurrent={screens === content.screens}
              onAction={() =>
                writings.change(id, {
                  ...draft!,
                  content: { ...content, screens },
                })
              }
            />
          ))}
        </Submenu>
      )}
      {look && (
        <Submenu icon={<Icon name="palette" />} name="Look">
          {looks.map(({ of, name }) => (
            <MenuSection key={of} title={name}>
              {[
                {
                  isOn: undefined,
                  name: `Default (${defaults[of] ? "on" : "off"})`,
                },
                { isOn: true, name: "On" },
                { isOn: false, name: "Off" },
              ].map(({ isOn, name }) => (
                <MenuItem
                  key={name}
                  id={`${of} ${String(isOn)}`}
                  name={name}
                  isCurrent={isOn === look[of]}
                  onAction={() => chooseLook(of, isOn)}
                />
              ))}
            </MenuSection>
          ))}
        </Submenu>
      )}
      {file && (
        <MenuItem
          icon={<Icon name="code" />}
          name={file.isShown ? "Hide file" : "Show file"}
          onAction={file.onToggle}
        />
      )}
      {onCopyOut && (
        <MenuItem
          icon={<Icon name="download" />}
          name="Save a copy…"
          onAction={onCopyOut}
        />
      )}
      {(onPresent || look || onCopyOut || file) && <MenuLine />}
      {onMove && (
        <MenuItem
          icon={<Icon name="move" />}
          name="Move to…"
          onAction={onMove}
        />
      )}
      {pins}
      <MenuItem
        icon={<Icon name="trash" />}
        name="Delete"
        onAction={onDelete}
      />
    </>
  );
  return (
    <>
      <span role="status" className={styles.state}>
        {writing && stateWords(writing)}
      </span>
      <MoreMenu>{items}</MoreMenu>
      {menuAt && (
        <ContextMenu label="More" at={menuAt} onClose={onMenuClose}>
          {items}
        </ContextMenu>
      )}
    </>
  );
}

/** Of an item that is only read there is nothing to say. */
function stateWords(writing: Writing) {
  if (writing.error) return "Not saved";
  if (writing.isSaving || isUnsaved(writing)) return "Saving";
  return writing.isChanged ? "Saved" : "";
}

/** Names what could not be saved, also when it is not on screen. */
export function Unsaved({ writings }: { readonly writings: Writings }) {
  const all = useSyncExternalStore(writings.subscribe, writings.all);
  const failed = [...all.values()].filter(({ error }) => error);
  if (failed.length === 0) return null;
  return (
    <span className={styles.unsaved}>
      Not saved: {failed.map(({ saved }) => saved.title).join(", ")}
    </span>
  );
}
