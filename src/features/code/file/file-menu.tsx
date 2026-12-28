import type { ReactNode } from "react";
import { MenuLine, MoreMenu } from "../../../components/controls";
import { useApps } from "../../../records/codebase";
import { OpenItems } from "./open-items";

export interface FileMenuProps {
  /** Opens the file in the app with that identifier. */
  readonly onOpenIn: (app: string) => void;
  /** What else can be done with it, before that. */
  readonly children?: ReactNode;
}

/** What is done seldom with a file, such as to go on with it in another app. The one that was chosen last is there at once. */
export function FileMenu({ onOpenIn, children }: FileMenuProps) {
  const { data: apps = [] } = useApps();
  if (apps.length === 0 && !children) return null;
  return (
    <MoreMenu>
      {children}
      {children && apps.length > 0 && <MenuLine />}
      <OpenItems onOpenIn={onOpenIn} />
    </MoreMenu>
  );
}
