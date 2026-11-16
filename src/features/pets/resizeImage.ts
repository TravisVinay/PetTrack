export const PHOTO_MAX_SIDE = 1024

/** Scales a size down (never up) so its longer side is at most `maxSide`. */
export function fitWithin(
  width: number,
  height: number,
  maxSide: number,
): { width: number; height: number } {
  const longest = Math.max(width, height)
  if (longest <= maxSide) return { width, height }
  const scale = maxSide / longest
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

/**
 * Shrinks a photo to a JPEG no larger than PHOTO_MAX_SIDE on its longer side.
 * Phone photos are several megabytes; this brings them to roughly 100-300 KB.
 */
export async function resizeImage(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file, {
    imageOrientation: 'from-image',
  })
  try {
    const { width, height } = fitWithin(
      bitmap.width,
      bitmap.height,
      PHOTO_MAX_SIDE,
    )
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Could not prepare the photo.')
    context.drawImage(bitmap, 0, 0, width, height)

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) =>
          blob
            ? resolve(blob)
            : reject(new Error('Could not prepare the photo.')),
        'image/jpeg',
        0.85,
      )
    })
  } finally {
    bitmap.close()
  }
}
