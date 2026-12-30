import { useMutation } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CommandError } from '@ipc/types/command-error'

/**
 * Hands out the extension that adds Strander to an app: to the app that opens such files, or to where the person says. Tells
 * whether it got there.
 */
export const useExtension = () =>
  useMutation<boolean, CommandError, 'open' | 'save'>({
    mutationFn: async (way) => {
      if (way === 'save') {
        return call('save_extension', {})
      }
      await call('open_extension', {})
      return true
    }
  })
