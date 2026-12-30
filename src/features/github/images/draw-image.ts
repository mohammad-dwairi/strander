/** The longest side that is drawn, in pixels: a text is never as wide, also on a sharp screen. */
const LONGEST_SIDE = 2_048

/** Draws the image of `bytes` on the canvas, when that is still there once the image was read. */
export const drawImage = async (bytes: Uint8Array<ArrayBuffer>, canvasOf: () => HTMLCanvasElement | null) => {
  // Without a type it is read as an image of pixels, whatever it is.
  const image = await createImageBitmap(new Blob([bytes]))
  const canvas = canvasOf()
  if (canvas) {
    const scale = Math.min(1, LONGEST_SIDE / Math.max(image.width, image.height))
    canvas.width = Math.max(1, Math.round(image.width * scale))
    canvas.height = Math.max(1, Math.round(image.height * scale))
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
  }
  image.close()
}
