import type { ReactNode } from "react";
import { IconButton } from "../button";
import { Menu } from "./menu";

/** What is done seldom with what is on screen, behind one quiet button. */
export function MoreMenu({ children }: { readonly children: ReactNode }) {
  return (
    <Menu label="More" trigger={<IconButton icon="more" label="More" />}>
      {children}
    </Menu>
  );
}
