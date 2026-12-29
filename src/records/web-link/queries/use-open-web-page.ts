import { useMutation } from '@tanstack/react-query'

import { call } from '@ipc/commands'

/** Opens a page of the web in the person's browser. */
export const useOpenWebPage = () => useMutation({ mutationFn: (address: string) => call('open_web_page', { address }) })
