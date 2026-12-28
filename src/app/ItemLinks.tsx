import type { ReactNode } from "react";
import type { CodePlace } from "../features/code/places";
import type { Writings } from "../features/items/writings";
import { LiveParts } from "../features/live/LiveParts";
import type { Codebase } from "../ipc/types/Codebase";
import type { FoundRecord } from "../ipc/types/FoundRecord";
import type { ItemOfPlace } from "../ipc/types/ItemOfPlace";
import { FileLinks } from "./FileLinks";

export interface ItemLinksProps {
  /** The item whose text it is. */
  readonly place: ItemOfPlace;
  /** Those of its project, once they are known. */
  readonly codebases?: readonly Codebase[];
  readonly writings: Writings;
  readonly onOpenFile: (file: CodePlace, line?: number) => void;
  readonly onOpenRecord: (record: FoundRecord) => void;
  readonly children: ReactNode;
}

/** Lets the text of an item lead to what is in Strander and to the code, and show it as it is now. */
export function ItemLinks({
  place,
  codebases,
  writings,
  onOpenFile,
  onOpenRecord,
  children,
}: ItemLinksProps) {
  return (
    <FileLinks place={place} codebases={codebases} onOpen={onOpenFile}>
      <LiveParts
        place={place}
        codebases={codebases}
        writings={writings}
        onOpen={onOpenRecord}
      >
        {children}
      </LiveParts>
    </FileLinks>
  );
}
