import {
  closeSearchPanel,
  findNext,
  findPrevious,
  replaceAll,
  replaceNext,
  SearchQuery,
  selectMatches,
  setSearchQuery
} from '@codemirror/search'
import { type EditorView, runScopeHandlers } from '@codemirror/view'
import type { FC, KeyboardEvent } from 'react'

import { Button, Icon, IconButton } from '@components/controls'
import { type Matches, matchWords } from './count-matches'
import styles from './find-bar.module.css'
import { FindChoice } from './find-choice'

export interface FindBarProps {
  readonly view: EditorView
  readonly query: SearchQuery
  readonly matches: Matches
  /** Whether the row to replace is there. Nothing where the text cannot be changed. */
  readonly isReplacing?: boolean
  readonly onReplacing: (isReplacing: boolean) => void
}

/** Finds words in the code that is open, and replaces them. */
export const FindBar: FC<FindBarProps> = ({ view, query, matches, isReplacing, onReplacing }) => {
  const { search, replace, caseSensitive, wholeWord, regexp } = query
  const look = (change: Partial<Pick<SearchQuery, 'search' | 'replace' | 'caseSensitive' | 'wholeWord' | 'regexp'>>) =>
    view.dispatch({
      effects: setSearchQuery.of(new SearchQuery({ search, replace, caseSensitive, wholeWord, regexp, ...change }))
    })
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) {
      return
    }
    if (runScopeHandlers(view, event.nativeEvent, 'search-panel')) {
      event.preventDefault()
    } else if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
      event.preventDefault()
      const next = event.shiftKey ? findPrevious : findNext
      const run = event.target.name === 'replace' ? replaceNext : next
      run(view)
    }
  }
  const hasMatches = matches.count > 0
  return (
    <div className={styles.bar} onKeyDown={onKeyDown}>
      <div className={styles.row}>
        <label className={styles.field}>
          <Icon name="find" />
          <input
            // CodeMirror gives the focus to the field with this name.
            {...{ 'main-field': 'true' }}
            name="search"
            aria-label="Find"
            placeholder="Find"
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="off"
            value={search}
            onChange={({ target }) => look({ search: target.value })}
          />
          <span role="status" className={styles.count}>
            {search && matchWords(matches)}
          </span>
        </label>
        <FindChoice
          sign="Aa"
          label="Match case"
          isChosen={caseSensitive}
          onChange={(caseSensitive) => look({ caseSensitive })}
        />
        <FindChoice sign="W" label="Whole words" isChosen={wholeWord} onChange={(wholeWord) => look({ wholeWord })} />
        <FindChoice sign=".*" label="Regular expression" isChosen={regexp} onChange={(regexp) => look({ regexp })} />
        <IconButton
          icon="up"
          label="Previous"
          keysOf="findPrevious"
          isDisabled={!hasMatches}
          onPress={() => findPrevious(view)}
        />
        <IconButton
          icon="down"
          label="Next"
          keysOf="findNext"
          isDisabled={!hasMatches}
          onPress={() => findNext(view)}
        />
        <IconButton
          icon="cursor"
          label="Select all matches"
          isDisabled={!hasMatches}
          onPress={() => selectMatches(view) && view.focus()}
        />
        {isReplacing !== undefined && (
          <IconButton
            icon="switch"
            label="Find and replace"
            keysOf="replace"
            aria-expanded={isReplacing}
            onPress={() => onReplacing(!isReplacing)}
          />
        )}
        <IconButton icon="close" label="Close" fixedKeys="Esc" onPress={() => closeSearchPanel(view)} />
      </div>
      {isReplacing && (
        <div className={styles.row}>
          <label className={styles.field}>
            <Icon name="pencil" />
            <input
              name="replace"
              aria-label="Replace with"
              placeholder="Replace with"
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              value={replace}
              onChange={({ target }) => look({ replace: target.value })}
            />
          </label>
          <Button isDisabled={!hasMatches} onPress={() => replaceNext(view)}>
            Replace
          </Button>
          <Button isDisabled={!hasMatches} onPress={() => replaceAll(view)}>
            Replace all
          </Button>
        </div>
      )}
    </div>
  )
}
