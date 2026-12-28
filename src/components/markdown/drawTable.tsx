import type { ReactElement } from "react";
import { Chart } from "../chart/Chart";
import { readChart } from "../chart/readChart";
import { Phases } from "../phases/Phases";
import { readPhases } from "../phases/readPhases";
import type { DrawnLook } from "./tableLooks";

/** What the cells of a table say, and what each row after the first leads to in Strander. */
export interface TableWords {
  readonly rows: readonly (readonly string[])[];
  readonly hrefs: readonly (string | undefined)[];
}

/** Draws a table as something else, or gives nothing when what is in it cannot be that. */
export function drawTable(
  look: DrawnLook,
  { rows, hrefs }: TableWords,
): ReactElement | undefined {
  if (look === "phases") {
    const phases = readPhases(rows, hrefs);
    return phases && <Phases phases={phases} />;
  }
  const data = readChart(look, rows);
  return data && <Chart kind={look} data={data} />;
}
