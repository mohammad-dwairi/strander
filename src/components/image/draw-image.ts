export interface ImageSize {
  readonly width: number
  readonly height: number
}

/**
 * Draws the image of `bytes` on the canvas, when that is still there once the image was read, and gives how large it was
 * made. Neither side is drawn with more pixels than `longest`.
 */
export const drawImage = async (
  bytes: Uint8Array<ArrayBuffer>,
  longest: number,
  canvasOf: () => HTMLCanvasElement | null
): Promise<ImageSize> => {
  // Without a type it is read as an image of pixels, whatever it is.
  const image = await createImageBitmap(new Blob([bytes]))
  const { width, height } = image
  const canvas = canvasOf()
  if (canvas) {
    const scale = Math.min(1, longest / Math.max(width, height))
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
  }
  image.close()
  return { width, height }
}
