import { shown } from "./read-chart";

export const withUnit = (value: number, unit: string) =>
  unit ? `${shown(value)} ${unit}` : shown(value);
