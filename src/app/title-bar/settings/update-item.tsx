import type { FC } from 'react'

import { Icon, MenuItem } from '@components/controls'
import { useCheckUpdate, useKnownUpdate } from '@records/update'
import { updateNews } from './update-news'

export interface UpdateItemProps {
  /** Opens what there is about a newer Strander. */
  readonly onUpdate: () => void
}

/** Looks for a newer Strander by a press and says here what came of it. Once there is one, it leads to that. */
export const UpdateItem: FC<UpdateItemProps> = ({ onUpdate }) => {
  const news = updateNews(useKnownUpdate())
  const check = useCheckUpdate()
  if (news) {
    return <MenuItem icon={<Icon name="download" />} name={news.name} onAction={onUpdate} />
  }
  return (
    <MenuItem
      icon={<Icon name={check.isSuccess ? 'check' : 'download'} />}
      name={wordsOf(check)}
      keepsOpen
      onAction={() => {
        if (!check.isPending) {
          check.mutate()
        }
      }}
    />
  )
}

const wordsOf = ({ data, error, isPending }: ReturnType<typeof useCheckUpdate>) => {
  if (isPending) {
    return 'Checking for updates…'
  }
  if (error) {
    return error.code === 'update.unreachable' ? 'No answer from GitHub, try again' : 'The check failed, try again'
  }
  return data ? `Strander ${data.current} is up to date` : 'Check for updates'
}
