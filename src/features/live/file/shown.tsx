import { useMemo } from "react";
import { CodePreview } from "../../../components/code";

export function Shown({
  name,
  lines,
}: {
  readonly name: string;
  readonly lines: Parameters<typeof CodePreview>[0]["lines"] & object;
}) {
  // The same lines are not drawn anew each time that the file is read.
  const key = JSON.stringify(lines);
  const same = useMemo(() => JSON.parse(key) as typeof lines, [key]);
  return <CodePreview name={name} text="" lines={same} />;
}
