export async function loadShareImage(imageUrl, fetchImpl = fetch) {
  const response = await fetchImpl(imageUrl)
  if (!response.ok) throw new Error(`Image download failed (HTTP ${response.status}).`)
  const blob = await response.blob()
  if (!blob.size || !blob.type.startsWith('image/')) throw new Error('The image could not be loaded.')
  return new File([blob], 'ourhistoria.jpg', { type: blob.type })
}

export function canSharePost(shareNavigator, image, text) {
  return typeof shareNavigator.share === 'function' &&
    typeof shareNavigator.canShare === 'function' &&
    shareNavigator.canShare({ files: [image], text })
}

export function sharePost(shareNavigator, image, text) {
  return shareNavigator.share({ files: [image], text })
}
