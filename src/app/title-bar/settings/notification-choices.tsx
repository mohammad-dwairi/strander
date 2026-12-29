import type { FC } from 'react'

import { Icon, MenuItem, MenuSection, Submenu } from '@components/controls'
import { useChooseNotifications, useNotifications } from '@records/notification'

/** What the person can be notified of. */
const noticeKinds = [
  { id: 'reminders', name: 'Reminders' },
  { id: 'agents', name: 'AI apps that wait for me' }
] as const

/** What the person wants to be notified of. Nothing where Strander cannot notify at all. */
export const NotificationChoices: FC = () => {
  const notifications = useNotifications()
  const choose = useChooseNotifications()
  if (!notifications || notifications.standing === 'unavailable') {
    return null
  }
  const { standing, choices } = notifications
  return (
    <Submenu icon={<Icon name="bell" />} name="Notifications">
      <MenuSection title={standing === 'refused' ? 'Not allowed in System Settings' : 'Notify me of'}>
        {noticeKinds.map(({ id, name }) => (
          <MenuItem
            key={id}
            id={id}
            name={name}
            isCurrent={choices[id]}
            onAction={() => choose.mutate({ ...choices, [id]: !choices[id] })}
          />
        ))}
      </MenuSection>
    </Submenu>
  )
}
