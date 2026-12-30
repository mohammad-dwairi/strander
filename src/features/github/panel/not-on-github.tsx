import type { FC } from 'react'

import { Nothing } from '@components/nothing'
import type { GitHubPlace } from '@ipc/types/github-place'

interface NotOnGitHubProps {
  readonly name: string
  readonly place: GitHubPlace | null
}

/** There is nothing to turn on, so Strander stays offline. */
export const NotOnGitHub: FC<NotOnGitHubProps> = ({ name, place }) => (
  <Nothing title="This repository isn’t on GitHub">
    {place
      ? `The remote “${place.remote}” of ${name} is ${place.host ? `on ${place.host}` : 'not on a server'}. Strander shows the pull requests of GitHub alone for now.`
      : `${name} has no remote yet. Its pull requests are here once it is on GitHub.`}
  </Nothing>
)
