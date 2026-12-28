/**
 * Keys that are pressed together, written as a Mac shows them: "⌥⌘P", "⇧F6", "⌘⌫". The signs of ⌃, ⌥, ⇧ and ⌘ stand first,
 * in this order, so two chords are the same when their texts are. ⇧ pressed twice is one too.
 */
export type Chord = string

export const TWICE_SHIFT: Chord = '⇧⇧'

type Pressed = Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'>

const named: Readonly<Record<string, string>> = {
  Enter: '↩',
  Backspace: '⌫',
  Delete: '⌦',
  Escape: '⎋',
  Tab: '⇥',
  ' ': 'Space',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  PageUp: '⇞',
  PageDown: '⇟',
  Home: '↖',
  End: '↘'
}

const isNamed = new Set(Object.values(named))

/** The signs of the keys without a letter or a digit, by their places on an American keyboard. */
const places: Readonly<Record<string, string>> = {
  Minus: '−',
  Equal: '+',
  NumpadSubtract: '−',
  NumpadAdd: '+',
  Quote: '’',
  Semicolon: ';',
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backslash: '\\',
  Backquote: '`'
}

/** What is typed with these keys, where the sign is at another place. */
const typed: Readonly<Record<string, string>> = {
  '-': '−',
  '=': '+',
  '+': '+',
  "'": '’',
  ';': ';',
  ',': ',',
  '.': '.',
  '/': '/',
  '\\': '\\',
  '`': '`'
}

/**
 * The key of a chord. A letter is the one that is typed, so that it is where the keyboard has it. With ⌥, and on a keyboard
 * for another script, a key types something else, and its place says which one it is. Digits and brackets always go by
 * their place, because on many keyboards other signs are there.
 */
const keyOf = ({ key, code, altKey }: Pressed): string | undefined => {
  if (named[key]) {
    return named[key]
  }
  if (/^F\d{1,2}$/.test(key)) {
    return key
  }
  const digit = /^(?:Digit|Numpad)(\d)$/.exec(code)?.[1]
  if (digit) {
    return digit
  }
  if (code === 'BracketLeft') {
    return '['
  }
  if (code === 'BracketRight') {
    return ']'
  }
  if (!altKey || !code) {
    if (/^[a-z]$/i.test(key)) {
      return key.toUpperCase()
    }
    if (/^[\d[\]]$/.test(key)) {
      return key
    }
    if (typed[key]) {
      return typed[key]
    }
  }
  return /^Key([A-Z])$/.exec(code)?.[1] ?? places[code]
}

const signsOf = ({ ctrlKey, altKey, shiftKey, metaKey }: Pressed) =>
  `${ctrlKey ? '⌃' : ''}${altKey ? '⌥' : ''}${shiftKey ? '⇧' : ''}${metaKey ? '⌘' : ''}`

/** What is pressed, or nothing while only ⌃, ⌥, ⇧ or ⌘ is. */
export const chordOf = (event: Pressed): Chord | undefined => {
  const key = keyOf(event)
  return key && signsOf(event) + key
}

const isMac = () => /Mac/.test(navigator.platform)

/** The same, with ⌃ in the place of ⌘ too where a keyboard has no ⌘, as when Strander is worked on under Linux. */
export const chordsOf = (event: Pressed): readonly Chord[] => {
  const chord = chordOf(event)
  if (!chord) {
    return []
  }
  if (isMac() || !event.ctrlKey || event.metaKey) {
    return [chord]
  }
  // Fields of an event are not its own, so a copy of it would have none.
  const { key, code, altKey, shiftKey } = event
  const swapped = {
    key,
    code,
    altKey,
    shiftKey,
    ctrlKey: false,
    metaKey: true
  }
  return [chord, chordOf(swapped)!]
}

const KEY = /^(⌃?)(⌥?)(⇧?)(⌘?)([A-Z\d[\]−+’;,./\\`↩⌫⌦⎋⇥↑↓←→⇞⇟↖↘]|Space|F\d{1,2})$/

/** Whether a text that was kept is a chord. */
export const isChord = (text: unknown): text is Chord =>
  typeof text === 'string' && (text === TWICE_SHIFT || KEY.test(text))

/** What macOS itself does in every app, or in every text. */
const ofMac = new Set(
  '⌥← ⌥→ ⌥⇧← ⌥⇧→ ⌘← ⌘→ ⇧⌘← ⇧⌘→ ⌥⌫ ⌘Q ⌘H ⌥⌘H ⌘M ⌘C ⌘X ⌘V ⌘A ⌘Z ⇧⌘Z ⌃⌘F ⌃⌘Q ⌘Space ⌥⌘Space ⌃⌘Space ⌘⇥ ⇧⌘⇥ ⇧⌘3 ⇧⌘4 ⇧⌘5'.split(
    ' '
  )
)

/** Why a chord cannot be given to anything, or nothing when it can. `isPlain` is for what is never asked for while writing. */
export const refusalOf = (chord: Chord, isPlain: boolean) => {
  if (chord === TWICE_SHIFT) {
    return undefined
  }
  if (ofMac.has(chord)) {
    return `macOS uses ${chord} itself.`
  }
  const [, control, alt, shift, command, key] = KEY.exec(chord) ?? []
  if (!key) {
    return 'This key cannot be used.'
  }
  if (control || command || /^F\d/.test(key)) {
    return undefined
  }
  const isSign = !isNamed.has(key) || key === 'Space'
  if (isPlain && isSign && key !== 'Space') {
    return undefined
  }
  if (isSign) {
    return `${chord} types a sign. Add ⌘ or ⌃.`
  }
  // ⌥ with a key such as an arrow is free enough, and ⇧ alone selects or goes back.
  if (alt) {
    return undefined
  }
  return `${shift}${key} is needed for writing and for going through lists. Add ⌘, ⌃ or ⌥.`
}
