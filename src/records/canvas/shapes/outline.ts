import type { Shape } from "../../../ipc/types/shape";

export interface Outline {
  /** What is filled, and its edge. */
  readonly body: string;
  /** What is drawn on it as a line alone. */
  readonly marks?: string;
}

/** The form of a shape in a box of a size, as paths of an SVG. */
export function outlineOf(shape: Shape, w: number, h: number): Outline {
  const rounded = (r: number) => {
    const c = Math.min(r, w / 2, h / 2);
    return `M${c},0H${w - c}A${c},${c} 0 0 1 ${w},${c}V${h - c}A${c},${c} 0 0 1 ${w - c},${h}H${c}A${c},${c} 0 0 1 0,${h - c}V${c}A${c},${c} 0 0 1 ${c},0Z`;
  };
  const ellipse = (inset = 0) => {
    const rx = w / 2 - inset;
    const ry = h / 2 - inset;
    return `M${inset},${h / 2}A${rx},${ry} 0 1 1 ${w - inset},${h / 2}A${rx},${ry} 0 1 1 ${inset},${h / 2}Z`;
  };
  switch (shape) {
    case "terminal":
      return { body: rounded(h) };
    case "state":
      return { body: rounded(14) };
    case "decision":
      return { body: `M${w / 2},0L${w},${h / 2}L${w / 2},${h}L0,${h / 2}Z` };
    case "data": {
      const lean = Math.min(20, w / 4);
      return { body: `M${lean},0H${w}L${w - lean},${h}H0Z` };
    }
    case "database": {
      const ry = Math.min(8, h / 4);
      return {
        body: `M0,${ry}A${w / 2},${ry} 0 0 1 ${w},${ry}V${h - ry}A${w / 2},${ry} 0 0 1 0,${h - ry}Z`,
        marks: `M0,${ry}A${w / 2},${ry} 0 0 0 ${w},${ry}`,
      };
    }
    case "circle":
    case "useCase":
    case "start":
      return { body: ellipse() };
    case "end":
      return { body: ellipse(), marks: ellipse(Math.min(w, h) * 0.22) };
    case "fork":
      return { body: rounded(3) };
    case "note": {
      const fold = Math.min(14, w / 3, h / 3);
      return {
        body: `M0,0H${w - fold}L${w},${fold}V${h}H0Z`,
        marks: `M${w - fold},0V${fold}H${w}`,
      };
    }
    case "component":
      return {
        body: rounded(6),
        // The sign of a component, in its corner.
        marks: `M${w - 20},7h12v13h-12zM${w - 23},10h6v2.5h-6zM${w - 23},14.5h6v2.5h-6z`,
      };
    case "actor": {
      const x = w / 2;
      return {
        body: `M${x - 8},10A8,8 0 1 1 ${x + 8},10A8,8 0 1 1 ${x - 8},10Z`,
        marks: `M${x},18V38M${x - 15},25H${x + 15}M${x - 13},56L${x},38L${x + 13},56`,
      };
    }
    default:
      return { body: rounded(6) };
  }
}
