import { around, between, change, clamp, find, mix, scrolledIn, show } from '../scroll/timeline'
import { type Act } from '../stage'
import { type End, hanging, leading, loose, type Room, type Scene, winding } from '../strands'

/** When each part begins and ends, in heights of the window. The height of the act in `acts.css` is made for these. */
const GATHERS = [0.2, 1]
const WINDS = [1.6, 2.5]
const OPENS = [3.1, 4]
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
const hangNotes = (notes: readonly HTMLElement[], room: Room, scrolled: number) => {
  const shape = hanging(room, endsOf(room))
  const place = { x: 0, y: 0, z: 0 }
  notes.forEach((note, index) => {
    shape(STRAND_OF_NOTE[index], 1, place)
    const share =
      around(scrolled, [0.62 + index * 0.06, 0.95 + index * 0.06], GATHERS) * (1 - around(scrolled, [1.6, 1.85], WINDS))
    show(note, share)
    note.style.translate = `calc(${place.x}px - 50%) ${place.y - 6}px`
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

/** Where the strands begin and end that lead from the names to the window. */
const waysToWindow = (names: readonly HTMLElement[], frame: HTMLElement, room: Room) => {
  const { x, y, width, height } = middleOf(frame)
  const [starts, ends]: [End[], End[]] = [[], []]
  STRAND_OF_KIND.forEach((strand, kind) => {
    const aside = (kind - 3) * room.thick * (room.isNarrow ? 1.5 : 2.2)
    if (room.isNarrow) {
      const at = x + width / 2 - room.thick * 5.5 + aside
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
  const choose = (chosen: number) => {
    names.forEach((name, kind) => {
      name.setAttribute('aria-current', String(kind === chosen))
      views[kind].dataset.is = kind === chosen ? 'here' : 'away'
    })
  }

  const showWords = (scrolled: number) => {
    show(hero, 1 - around(scrolled, [0.15, 0.55], GATHERS), -60 * between(scrolled, 0.1, 0.6))
    show(scattered, around(scrolled, [0.7, 1], GATHERS) * (1 - around(scrolled, [1.6, 1.9], WINDS)))
    show(machine, around(scrolled, [2.15, 2.5], WINDS) * (1 - around(scrolled, [3, 3.25], OPENS)))
    show(inside, around(scrolled, [3.6, 4], OPENS))
  }

  const sceneAt = (scrolled: number, room: Room, middle: End): Scene => {
    if (scrolled < 1.3) {
      const share = change(scrolled, GATHERS[0], GATHERS[1])
      return { from: loose(room), to: hanging(room, endsOf(room)), share, isShy: true }
    }
    if (scrolled < 2.8) {
      const share = change(scrolled, WINDS[0], WINDS[1])
      const from = hanging(room, endsOf(room))
      return { from, to: winding(room, middle), share, isShy: true, reach: room.width * 0.45 }
    }
    const share = change(scrolled, OPENS[0], OPENS[1])
    const chosen = STRAND_OF_KIND[kindAt(scrolled)]
    return {
      from: winding(room, middle),
      to: waysToWindow(names, frame, room),
      share,
      look: (strand) => {
        const isChosen = strand === chosen
        return { thick: mix(1, isChosen ? 0.85 : 0.45, share), lit: mix(1, isChosen ? 1 : 0.45, share) }
      }
    }
  }

  return {
    section,
    beginsCovered: false,
    at: (_, room) => {
      const scrolled = scrolledIn(section)
      const middle = { x: room.width / 2, y: room.height * 0.62 }
      showWords(scrolled)
      hangNotes(notes, room, scrolled)
      openWindow(frame, tile, middle, change(scrolled, OPENS[0], OPENS[1]), around(scrolled, [1.8, 2.4], WINDS))
      choose(kindAt(scrolled))
      return sceneAt(scrolled, room, middle)
    }
  }
}
