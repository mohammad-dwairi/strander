import { type FC, useMemo } from 'react'

import { CodePreview } from '@components/code'

interface ShownProps {
  readonly name: string
  readonly lines: Parameters<typeof CodePreview>[0]['lines'] & object
}

export const Shown: FC<ShownProps> = ({ name, lines }) => {
  // The same lines are not drawn anew each time that the file is read.
  const key = JSON.stringify(lines)
  const same = useMemo(() => JSON.parse(key) as typeof lines, [key])
  return <CodePreview name={name} text="" lines={same} />
}
