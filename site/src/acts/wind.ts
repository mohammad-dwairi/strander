import { around, between, change, clamp, find, isCalm, mix, show, smooth } from '../scroll/timeline'
import { type Act } from '../stage'
import { type End, endOf, hanging, leading, loose, type Room, type Scene, winding } from '../strands'

/** When each part begins and ends, in heights of the window. The height of the act in `acts.css` is made for these. */
const GATHERS = [0.05, 1.15]
const WINDS = [1.45, 2.65]
const OPENS = [2.95, 4.05]
const FIRST_KIND = 4.1
const EACH_KIND = 0.7

/** The strand of each kind in the list, from the top. The names have its colour. */
const STRAND_OF_KIND = [1, 2, 3, 6, 4, 0, 5]
/** The strand that each of the notes hangs on, and where all of them hang: from the left, and from the top. */
const STRAND_OF_NOTE = [1, 0, 2, 3, 5]
const HANGS = [
  [0.32, 0.5],
  [0.12, 0.3],
  [0.53, 0.33],
  [0.74, 0.55],
  [0.43, 0.2],
  [0.9, 0.36],
  [0.64, 0.24]
]
const HANGS_NARROW = [
  [0.7, 0.13],
  [0.25, 0.2],
  [0.62, 0.3],
  [0.3, 0.42],
  [0.05, 0.1],
  [0.72, 0.52],
  [0.95, 0.15]
]

const middleOf = (element: HTMLElement): End & { width: number; height: number } => {
  const { left, top, width, height } = element.getBoundingClientRect()
  return { x: left + width / 2, y: top + height / 2, width, height }
}

const endsOf = ({ width, height, isNarrow }: Room): End[] =>
  (isNarrow ? HANGS_NARROW : HANGS).map(([x, y]) => ({ x: x * width, y: y * height }))

/** Hangs the notes on the ends of their strands. */
const hangNotes = (notes: readonly HTMLElement[], scene: Scene, scrolled: number) => {
  notes.forEach((note, index) => {
    const { x, y } = endOf(scene, STRAND_OF_NOTE[index])
    const share =
      around(scrolled, [0.55 + index * 0.04, 0.95 + index * 0.04], GATHERS) * (1 - around(scrolled, [1.42, 1.8], WINDS))
    show(note, share)
    note.style.translate = `calc(${x}px - 50%) ${y - 3}px`
  })
}

/** Opens the window out of the icon: only a square of it is there at first, below the icon. */
const openWindow = (frame: HTMLElement, tile: HTMLElement, machine: End, opened: number, came: number) => {
  frame.style.translate = 'none'
  const { x, y, width, height } = middleOf(frame)
  const half = tile.offsetWidth * 0.402
  const [sides, ends] = [mix(width / 2 - half, 0, opened), mix(height / 2 - half, 0, opened)]
  const [aside, down] = [mix(machine.x - x, 0, opened), mix(machine.y - y, 0, opened)]
  frame.style.translate = `${aside}px ${down}px`
  frame.style.visibility = came > 0 ? 'visible' : 'hidden'
  const views = find('.views', frame)
  views.style.clipPath = `inset(${ends}px ${sides}px round ${mix(half * 0.7, 12, opened)}px)`
  views.style.opacity = opened > 0 ? '1' : '0'
  tile.style.opacity = String(clamp(came * 2) * (1 - between(opened, 0.05, 0.5)))
  tile.style.scale = String(mix(0.5, 1, came) * mix(1, 1.5, opened))
}

const kindAt = (scrolled: number) =>
  clamp(Math.floor((scrolled - FIRST_KIND) / EACH_KIND + 0.15), 0, STRAND_OF_KIND.length - 1)

/** How far the picture of a kind has come over the one before. */
const cameTo = (scrolled: number, kind: number) => {
  const at = (scrolled - FIRST_KIND) / EACH_KIND + 0.15 - kind
  return isCalm() ? Number(at >= 0) : smooth(between(at, -0.2, 0.2))
}

/** How much a kind is the one that is looked at. */
const chosenShare = (scrolled: number, kind: number) =>
  (kind === 0 ? 1 : cameTo(scrolled, kind)) * (kind === STRAND_OF_KIND.length - 1 ? 1 : 1 - cameTo(scrolled, kind + 1))

/** Words rise as they come, and go on rising as they go. */
const pass = (words: HTMLElement, came: number, stays: number) => {
  show(words, came * stays, 44 * (1 - came) - 44 * (1 - stays))
}

/** Where the strands begin and end that lead from the names to the window. */
const waysToWindow = (names: readonly HTMLElement[], frame: HTMLElement, room: Room) => {
  const { x, y, width, height } = middleOf(frame)
  const [starts, ends]: [End[], End[]] = [[], []]
  STRAND_OF_KIND.forEach((strand, kind) => {
    const aside = (kind - 3) * (room.isNarrow ? 13 : room.height * 0.045)
    if (room.isNarrow) {
      const at = x + width / 2 - 52 + aside
      starts[strand] = { x: at, y: -20 }
      ends[strand] = { x: at, y: y - height / 2 + 20 }
      return
    }
    const name = names[kind].getBoundingClientRect()
    starts[strand] = { x: name.right + 14, y: name.top + name.height / 2 }
    ends[strand] = { x: x - width / 2 + 24, y: y + aside }
  })
  return leading(starts, ends)
}

export const startWind = (): Act => {
  const section = find('.act.wind')
  const [hero, scattered, machine, inside] = ['.hero', '.scattered', '.machine', '.inside'].map((name) =>
    find(name, section)
  )
  const [frame, tile] = [find('.window', section), find('.tile', section)]
  const notes = [...section.querySelectorAll<HTMLElement>('.notes li')]
  const names = [...section.querySelectorAll<HTMLElement>('.kinds button')]
  const views = [...section.querySelectorAll<HTMLElement>('.views img')]

  names.forEach((name, kind) => {
    name.addEventListener('click', () => {
      const top = section.offsetTop + (FIRST_KIND + (kind + 0.35) * EACH_KIND) * window.innerHeight
      window.scrollTo({ top, behavior: 'instant' })
    })
  })
  const choose = (scrolled: number) => {
    const chosen = kindAt(scrolled)
    names.forEach((name, kind) => {
      name.setAttribute('aria-current', String(kind === chosen))
      // Each picture comes over the one before, which stays whole below it, so that nothing shines through.
      views[kind].style.opacity = String(kind === 0 ? 1 : cameTo(scrolled, kind))
    })
  }

  const showWords = (scrolled: number) => {
    pass(hero, 1, 1 - around(scrolled, [0.08, 0.62], GATHERS))
    pass(scattered, around(scrolled, [0.62, 1.08], GATHERS), 1 - around(scrolled, [1.42, 1.86], WINDS))
    pass(machine, around(scrolled, [2, 2.55], WINDS), 1 - around(scrolled, [2.85, 3.25], OPENS))
    pass(inside, around(scrolled, [3.45, 4], OPENS), 1)
  }

  const sceneAt = (scrolled: number, room: Room, middle: End): Scene => {
    if (scrolled < 1.3) {
      const share = change(scrolled, GATHERS[0], GATHERS[1])
      return { from: loose(room), to: hanging(room, endsOf(room)), share, isShy: true }
    }
    if (scrolled < 2.8) {
      const share = change(scrolled, WINDS[0], WINDS[1])
      const from = hanging(room, endsOf(room))
      return {
        from,
        to: winding(room, middle, between(share, 0.7, 1) ** 2),
        share,
        isShy: true,
        reach: room.width * 0.45
      }
    }
    const share = change(scrolled, OPENS[0], OPENS[1])
    return {
      from: winding(room, middle, (1 - between(share, 0, 0.3)) ** 2),
      to: waysToWindow(names, frame, room),
      share,
      look: (strand) => {
        const chosen = chosenShare(scrolled, STRAND_OF_KIND.indexOf(strand))
        return { thick: mix(1, mix(0.55, 1, chosen), share), lit: mix(1, mix(0.4, 1, chosen), share) }
      }
    }
  }

  return {
    section,
    hold: find('.hold', section),
    beginsCovered: false,
    at: (scrolled, room) => {
      const middle = { x: room.width / 2, y: room.height * 0.62 }
      showWords(scrolled)
      openWindow(frame, tile, middle, change(scrolled, OPENS[0], OPENS[1]), around(scrolled, [1.8, 2.4], WINDS))
      choose(scrolled)
      const scene = sceneAt(scrolled, room, middle)
      hangNotes(notes, scene, scrolled)
      return scene
    }
  }
}
