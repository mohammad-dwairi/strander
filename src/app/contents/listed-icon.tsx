import type { ReactNode } from "react";
import { Icon } from "../../components/controls";
import { KindIcon } from "../../records/item";
import type { Listed } from "./lists";

export function ListedIcon({ what }: { readonly what: Listed }): ReactNode {
  return what === "project" ? <Icon name="folder" /> : <KindIcon kind={what} />;
}
