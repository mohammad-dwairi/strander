import type { Look } from "../../ipc/types/look";
import { useAppearance } from "./use-appearance";

/** How a document looks: as the person chose for this one, and else as they have it for all. */
export function useLook(look: Look = {}) {
  const { hasTexture, hasCable, width } = useAppearance();
  return {
    hasTexture: look.texture ?? hasTexture,
    hasCable: look.cable ?? hasCable,
    width: look.width ?? width,
  };
}
