import type { FC } from 'react'

import type { Tour } from '@ipc/types/tour'
import { FileIcon } from '@records/codebase'
import { Dot } from './dot'
import { filesOfTour } from './files-of-tour'
import styles from './full-picture.module.css'

export interface FullPictureProps {
  readonly tour: Tour
  readonly notes: readonly (string | undefined)[]
  readonly onGo: (step: number) => void
}

/** All files that a tour goes through, with its steps in each. */
export const FullPicture: FC<FullPictureProps> = ({ tour, notes, onGo }) => (
  <section aria-label="Files of the tour" className={styles.picture}>
    <div className={styles.column}>
      {filesOfTour(tour).map(({ folder, files }) => (
        <section key={folder} aria-label={folder} className={styles.folder}>
          <h2 className={styles.path}>
            <FileIcon name={folder} isFolder />
            {folder.replaceAll('/', ' › ')}
          </h2>
          <div className={styles.files}>
            {files.map(({ file, name, steps }) => (
              <section key={file} aria-label={name} className={styles.file}>
                <h3 className={styles.name}>
                  <FileIcon name={name} />
                  {name}
                </h3>
                {steps.map(({ step, title }) => (
                  <button key={step} type="button" className={styles.step} onClick={() => onGo(step)}>
                    <Dot step={step} isNoted={notes[step - 1] !== undefined} />
                    <span>{title}</span>
                  </button>
                ))}
              </section>
            ))}
          </div>
        </section>
      ))}
    </div>
  </section>
)
