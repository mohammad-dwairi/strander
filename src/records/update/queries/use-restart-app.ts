import { useMutation } from '@tanstack/react-query'

import { call } from '@ipc/commands'

/** Ends every window and starts the version that was installed. The page is gone with it. */
export const useRestartApp = () => useMutation({ mutationFn: () => call('restart_app', {}) })
