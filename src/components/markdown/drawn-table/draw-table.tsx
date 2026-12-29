import type { ReactElement } from 'react'

import { Chart, readChart } from '@components/chart'
import { Phases, readPhases } from '@components/phases'
import type { DrawnLook, TableWords } from '../table'

/** Draws a table as something else, or gives nothing when what is in it cannot be that. */
export const drawTable = (look: DrawnLook, { rows, hrefs }: TableWords): ReactElement | undefined => {
  if (look === 'phases') {
    const phases = readPhases(rows, hrefs)
    return phases && <Phases phases={phases} />
  }
  const data = readChart(look, rows)
  return data && <Chart kind={look} data={data} />
}
