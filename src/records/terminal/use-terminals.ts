import { useSyncExternalStore } from 'react'

import type { Terminals } from './terminals-state'

export const useTerminals = (terminals: Terminals) => useSyncExternalStore(terminals.subscribe, terminals.state)
