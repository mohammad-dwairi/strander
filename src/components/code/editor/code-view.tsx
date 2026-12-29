import { type FC, useEffectEvent, useLayoutEffect, useRef } from 'react'

import styles from './code-view.module.css'
import type { BesideLines, CodeEditor } from './types'

interface CodeViewProps {
  readonly editor: CodeEditor
  /** What happens when something beside the lines is pressed here. */
  readonly beside?: BesideLines
}

/** Shows the editor of a file, which stays as it is when it is not shown. */
export const CodeView: FC<CodeViewProps> = ({ editor, beside }) => {
  const host = useRef<HTMLDivElement>(null)
  const hearing = useEffectEvent(() => beside)
  useLayoutEffect(() => editor.mount(host.current!, () => hearing()), [editor])
  return <div ref={host} className={styles.view} />
}
