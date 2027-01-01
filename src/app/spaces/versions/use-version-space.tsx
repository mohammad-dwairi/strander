import { useState } from 'react'

import { StripeSwitch } from '@app/shell'
import { VersionPage } from '@features/versions'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import type { Writings } from '@records/item'
import type { Looking } from '@records/version'
import { DocumentVersions } from './document-versions'
import { VersionLine } from './version-line'

export interface VersionSpaceOptions {
  /** The document on screen that the panel is about. */
  readonly document?: {
    readonly place: ItemOfPlace
    /** Whether an app wrote in it since the person looked. */
    readonly hasNews: boolean
  }
  /** The ids of the tabs. */
  readonly tabs: readonly string[]
  readonly now: Date
  readonly writings: Writings
  readonly isShown: boolean
  readonly onShow: (isShown: boolean) => void
}

/** The versions of the documents on screen: what each part of the window shows of them. */
export const useVersionSpace = ({ document, tabs, now, writings, isShown, onShow }: VersionSpaceOptions) => {
  /** The versions that have the place of a text, by the id of its document. */
  const [looked, setLooked] = useState<ReadonlyMap<string, Looking>>(new Map())
  // A document that was closed opens with its text.
  const open = [...looked].filter(([id]) => tabs.includes(id))
  if (open.length < looked.size) {
    setLooked(new Map(open))
  }
  const look = (id: string, looking?: Looking) => {
    const next = new Map(looked)
    if (looking) {
      next.set(id, looking)
    } else {
      next.delete(id)
    }
    setLooked(next)
  }

  return {
    isLooking: (id: string) => looked.has(id),

    /** What stands above the text of a document. Nothing is read for one that has nothing new. */
    lineOf: (document: ItemOfPlace, hasNews: boolean) =>
      (hasNews || looked.has(document.id)) && (
        <VersionLine
          key={document.id}
          {...{ document, writings, now }}
          looking={looked.get(document.id)}
          onLook={(looking) => look(document.id, looking)}
        />
      ),

    /** The version that is on screen in the place of the text of a document. */
    pageOf: (document: ItemOfPlace, title: string) => {
      const looking = looked.get(document.id)
      return looking && <VersionPage {...{ document, title, looking, writings }} />
    },

    /** The switch of the panel, for the strip at the right. */
    button: document && (
      <StripeSwitch
        name="Versions"
        icon="versions"
        isOn={isShown}
        news={document.hasNews ? 'new' : undefined}
        onPress={() => onShow(!isShown)}
      />
    ),

    panel: isShown && document && (
      <DocumentVersions
        // What is typed in it is of one document.
        key={`versions ${document.place.id}`}
        document={document.place}
        {...{ writings, now }}
        looking={looked.get(document.place.id)}
        onLook={(looking) => look(document.place.id, looking)}
        onHide={() => onShow(false)}
      />
    )
  }
}

export type VersionSpace = ReturnType<typeof useVersionSpace>
