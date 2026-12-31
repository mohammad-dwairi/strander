import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'

import { call } from '@ipc/commands'
import type { CommandError } from '@ipc/types/command-error'
import type { LinkedFilePlace } from '@ipc/types/linked-file-place'

export interface MadeSize {
  readonly width: number
  readonly height: number
}

const sizeKey = ({ folder, path }: LinkedFilePlace) => ['linked-image-size', folder.id, path]

/** An image, as its bytes. The one before stays until the next one is read. */
export const useLinkedImage = ({ folder, path }: LinkedFilePlace) =>
  useQuery<Uint8Array<ArrayBuffer>, CommandError>({
    queryKey: ['linked-image', folder.id, path],
    queryFn: async () => new Uint8Array(await call('read_linked_image', { folder, path })),
    placeholderData: keepPreviousData,
    // To look for one in the other is slow, and photos are too large to be kept.
    structuralSharing: false,
    gcTime: 0
  })

/** Notes how large an image was made, which is known once it was drawn. */
export const useNoteImageSize = () => {
  const cache = useQueryClient()
  return useCallback((file: LinkedFilePlace, size: MadeSize) => cache.setQueryData(sizeKey(file), size), [cache])
}

/** How large an image was made, once it was drawn. */
export const useImageSize = (file: LinkedFilePlace) =>
  useQuery<MadeSize>({ queryKey: sizeKey(file), queryFn: () => Promise.reject(new Error()), enabled: false }).data
