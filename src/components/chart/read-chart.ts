export type ChartKind = 'bars' | 'line' | 'numbers'

export interface Series {
  readonly name: string
  readonly unit: string
  /** One for each name, and nothing where the table has no number. */
  readonly values: readonly (number | undefined)[]
}

export interface ChartData {
  readonly names: readonly string[]
  readonly series: readonly Series[]
  /** The numbers as they were written, for each name and series. */
  readonly written: readonly (readonly string[])[]
}

/** More cannot be told apart by their colors. */
const MOST_SERIES = 4

/** The number that a cell begins with, such as "1,200 ms", "€ 4.50" or "−3 %". */
export const numberIn = (text: string): number | undefined => {
  const [, minus, digits] = /^[^\d\p{L}]*?([-−]?)[^\d\p{L}]*(\d[\d,]*(?:\.\d+)?)/u.exec(text) ?? []
  if (!digits) {
    return undefined
  }
  const value = Number(digits.replaceAll(',', ''))
  return minus ? -value : value
}

/** What a table says as a chart, or nothing when its numbers are none that this kind can show. */
export const readChart = (
  kind: ChartKind,
  [head = [], ...rows]: readonly (readonly string[])[]
): ChartData | undefined => {
  const width = head.length - 1
  if (width < 1 || rows.length === 0) {
    return undefined
  }
  if (kind !== 'numbers' && width > MOST_SERIES) {
    return undefined
  }
  const series = head.slice(1).map((title, column): Series => {
    const [, name, unit] = /^(.*\S)\s*,\s*([^,]+)$/s.exec(title) ?? []
    return {
      name: name ?? title,
      unit: unit ?? '',
      values: rows.map((row) => numberIn(row[column + 1] ?? ''))
    }
  })
  const all = series.flatMap(({ values }) => values.filter((value) => value !== undefined))
  if (kind === 'numbers') {
    if (series[0].values.includes(undefined)) {
      return undefined
    }
  } else if (all.length === 0 || Math.max(...all.map(Math.abs)) === 0) {
    return undefined
  }
  if (kind === 'bars' && all.some((value) => value < 0)) {
    return undefined
  }
  if (kind === 'line' && rows.length < 2) {
    return undefined
  }
  return {
    names: rows.map(([name = '']) => name),
    series,
    written: rows.map((row) => row.slice(1))
  }
}

/** Round numbers for the lines behind a chart, from the lowest value or 0 to above the highest. */
export const ticksFor = (values: readonly number[]): readonly number[] => {
  const low = Math.min(0, ...values)
  const high = Math.max(0, ...values)
  const rough = (high - low) / 3
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((part) => part * power).find((step) => (high - low) / step <= 4.2) ?? rough
  const first = Math.floor(low / step)
  const last = Math.ceil(high / step)
  return Array.from({ length: last - first + 1 }, (_, place) =>
    // Without the crumbs that a sum of parts of ten leaves.
    Number(((first + place) * step).toPrecision(12))
  )
}

const format = new Intl.NumberFormat('en-US', { maximumFractionDigits: 6 })

export const shown = (value: number) => format.format(value)
