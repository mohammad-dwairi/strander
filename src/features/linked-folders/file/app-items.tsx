import type { FC } from 'react'

import { MenuItem } from '@components/controls'
import type { InstalledApp } from '@ipc/types/installed-app'

interface AppItemsProps {
  readonly apps: readonly InstalledApp[]
  readonly onOpen: (app: string) => void
}

/** Each app that opens a file. */
export const AppItems: FC<AppItemsProps> = ({ apps, onOpen }) =>
  apps.map(({ id, name }) => <MenuItem key={id} id={id} name={name} onAction={() => onOpen(id)} />)
