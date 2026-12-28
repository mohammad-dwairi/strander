import type { ReactNode } from "react";
import { Icon } from "../components/Icon";
import { ContextMenu, MenuItem, MenuLine, Submenu } from "../components/Menu";
import {
  canMoveTo,
  folderToMove,
  itemToMove,
  type Movable,
} from "../features/folders/tree";
import { PRESENT_KEYS } from "../features/items/ItemActions";
import { KindIcon } from "../features/items/KindIcon";
import { kindWords, newWords } from "../features/items/kindWords";
import type { Folder } from "../ipc/types/Folder";
import type { ItemKind } from "../ipc/types/ItemKind";
import type { ItemSummary } from "../ipc/types/ItemSummary";
import type { FolderTask } from "./FolderDialogs";
import type { Listed } from "./lists";

/** What is done with an item from its row. */
export type ItemTask = "present" | "rename" | "copy" | "delete";

/** The keys that do what the menu of a row does, on the row that has the focus. */
export const rowKeys = {
  present: PRESENT_KEYS,
  rename: "⇧F6",
  copy: "⌘D",
  delete: "⌘⌫",
} as const;

/** What can be done with the contents, wherever it is asked for. */
export interface ContentsActions {
  readonly onOpen: (id: string) => void;
  /** Creates a plan, a document or a canvas in what is open, in a folder of it, and a scratch in the workspace. */
  readonly onCreate: (what: Listed, folder?: Folder) => void;
  /** Does something with folders that asks first. */
  readonly onTask: (task: FolderTask) => void;
  readonly onItem: (task: ItemTask, item: ItemSummary) => void;
  /** Sorts what is in a folder by name, or at the top level when it is null. */
  readonly onSort: (id: string | null) => void;
  /** What the menu of an item offers to pin it to a home page. */
  readonly pinsOf: (id: string) => ReactNode;
}

/** What a menu is about: a folder, an item, the group of the scratches, or all that is open. */
export type MenuTarget =
  | { readonly folder: Folder }
  | { readonly item: ItemSummary }
  | "scratches"
  | "all";

interface CreateItemsProps {
  readonly folder?: Folder;
  readonly folders?: readonly Folder[];
  readonly blocked: readonly Listed[];
  readonly on: ContentsActions;
}

function newItem(
  kind: ItemKind,
  name: string,
  { blocked, on, folder }: CreateItemsProps,
) {
  return (
    <MenuItem
      icon={<KindIcon kind={kind} />}
      name={name}
      isDisabled={blocked.includes(kind)}
      onAction={() => on.onCreate(kind, folder)}
    />
  );
}

/** What can be created there, as items of a menu. `isWhole` gives each its whole name: "New document", and not "Document". */
export function newItems(props: CreateItemsProps, isWhole = false): ReactNode {
  const { folder, folders, on } = props;
  const name = (one: string) =>
    isWhole ? `New ${one}` : one[0].toUpperCase() + one.slice(1);
  return (
    <>
      {newItem("plan", name(newWords("plan")), props)}
      {newItem("document", name(newWords("document")), props)}
      {newItem("canvas", name(newWords("canvas")), props)}
      {newItem("page", name(newWords("page")), props)}
      <MenuItem
        icon={<Icon name="folder-plus" />}
        name={name("folder")}
        isDisabled={!folders}
        onAction={() => on.onTask({ do: "create", parentId: folder?.id })}
      />
    </>
  );
}

/** A new scratch goes to the others, whatever is open. */
export const newScratch = (props: CreateItemsProps) =>
  newItem("scratch", "New scratch", { ...props, folder: undefined });

export interface ContentsMenuProps {
  readonly target: MenuTarget;
  readonly at: { readonly x: number; readonly y: number };
  readonly folders?: readonly Folder[];
  readonly blocked: readonly Listed[];
  readonly on: ContentsActions;
  /** Opens or folds a folder and all in it, or everything without an id. Nothing where there is none. */
  readonly onFold?: (isOpen: boolean) => void;
  readonly onClose: () => void;
}

/** The menu of a row, or of the contents as a whole: beside the pointer, or below the row's button. */
export function ContentsMenu({
  target,
  at,
  onFold,
  onClose,
  ...place
}: ContentsMenuProps) {
  const { folders, on } = place;
  const create = (folder?: Folder) => (
    <Submenu icon={<Icon name="plus" />} name="New">
      {newItems({ ...place, folder })}
    </Submenu>
  );
  const moveTo = (what: Movable) => (
    <MenuItem
      icon={<Icon name="move" />}
      name="Move to…"
      isDisabled={
        what.from === null &&
        !folders?.some(({ id }) => canMoveTo(folders, what, id))
      }
      onAction={() => on.onTask({ do: "move", what })}
    />
  );
  const sort = (id: string | null) => (
    <MenuItem
      icon={<Icon name="sort" />}
      name="Sort by name"
      isDisabled={!folders}
      onAction={() => on.onSort(id)}
    />
  );
  const fold = (
    <>
      <MenuItem
        icon={<Icon name="expand" />}
        name="Expand all"
        isDisabled={!onFold}
        onAction={() => onFold?.(true)}
      />
      <MenuItem
        icon={<Icon name="collapse" />}
        name="Collapse all"
        isDisabled={!onFold}
        onAction={() => onFold?.(false)}
      />
    </>
  );
  const menu = (label: string, children: ReactNode) => (
    <ContextMenu label={label} at={at} onClose={onClose}>
      {children}
    </ContextMenu>
  );

  if (target === "all")
    return menu(
      "Contents",
      <>
        {create()}
        <MenuLine />
        {sort(null)}
        <MenuLine />
        {fold}
      </>,
    );
  if (target === "scratches")
    return menu(kindWords.scratch.many, newScratch(place));
  if ("folder" in target) {
    const { folder } = target;
    const { id, name } = folder;
    return menu(
      `Actions for ${name}`,
      <>
        {create(folder)}
        <MenuLine />
        <MenuItem
          icon={<Icon name="pencil" />}
          name="Rename…"
          shortcut={rowKeys.rename}
          onAction={() => on.onTask({ do: "rename", id })}
        />
        {moveTo(folderToMove(folder))}
        {sort(id)}
        <MenuLine />
        {fold}
        <MenuLine />
        <MenuItem
          icon={<Icon name="trash" />}
          name="Delete…"
          shortcut={rowKeys.delete}
          onAction={() => on.onTask({ do: "delete", id })}
        />
      </>,
    );
  }
  const { item } = target;
  const isScratch = item.kind === "scratch";
  return menu(
    `Actions for ${item.title}`,
    <>
      <MenuItem
        icon={<KindIcon kind={item.kind} />}
        name="Open"
        onAction={() => on.onOpen(item.id)}
      />
      {item.kind === "document" && (
        <MenuItem
          icon={<Icon name="present" />}
          name="Present"
          shortcut={rowKeys.present}
          onAction={() => on.onItem("present", item)}
        />
      )}
      {isScratch
        ? newScratch(place)
        : create(folders?.find(({ id }) => id === item.folderId))}
      <MenuLine />
      <MenuItem
        icon={<Icon name="pencil" />}
        name="Rename…"
        shortcut={rowKeys.rename}
        onAction={() => on.onItem("rename", item)}
      />
      <MenuItem
        icon={<Icon name="copy" />}
        name="Duplicate"
        shortcut={rowKeys.copy}
        onAction={() => on.onItem("copy", item)}
      />
      {!isScratch && moveTo(itemToMove(item))}
      {on.pinsOf(item.id)}
      <MenuLine />
      <MenuItem
        icon={<Icon name="trash" />}
        name="Delete…"
        shortcut={rowKeys.delete}
        onAction={() => on.onItem("delete", item)}
      />
    </>,
  );
}
