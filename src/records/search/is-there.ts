interface Asked {
  readonly data: unknown
  readonly error: unknown
  readonly isPlaceholderData: boolean
}

/** Whether what was asked for is there, or could not be found, and not only what was found before it. */
export const isThere = ({ data, error, isPlaceholderData }: Asked) =>
  Boolean(error) || (data !== undefined && !isPlaceholderData)
