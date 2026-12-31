import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { NoticeChoices } from '@ipc/types/notice-choices'
import { changeRead } from '@records/saving'
import { notificationsKey } from './cache'

/** Changes what the person is notified of. */
export const useChooseNotifications = () => {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: (choices: NoticeChoices) => call('choose_notifications', choices),
    onSuccess: (state) => changeRead(cache, notificationsKey, () => state)
  })
}
