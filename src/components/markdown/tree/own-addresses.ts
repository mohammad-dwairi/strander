import type { Nodes } from 'mdast'

import { isOwn } from '@components/links'

interface Place {
  readonly from: number
  readonly to: number
}

declare module 'hast' {
  interface RootData {
    /** Where the text gives an address of Strander a name, as in `[plan]: strander://…`. Nothing is drawn of that. */
    ownAddresses?: readonly Place[]
  }
}

/** Finds where a text gives an address of Strander a name. */
export const ownAddressesIn = (node: Nodes): readonly Place[] => {
  if (node.type === 'definition') {
    const { start, end } = node.position!
    return isOwn(node.url) ? [{ from: start.offset!, to: end.offset! }] : []
  }
  return 'children' in node ? node.children.flatMap(ownAddressesIn) : []
}
