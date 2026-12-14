import { canSharePost, loadShareImage, sharePost } from './share.mjs'

const status = document.querySelector('#status')
const postElement = document.querySelector('#post')
const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

async function prepareImageShare(imageUrl, text) {
  const button = document.querySelector('#share-image')
  const shareStatus = document.querySelector('#share-status')
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
    shareStatus.textContent = 'Image sharing is unavailable in this browser. Save the image and attach it in X instead.'
    return
  }
  try {
    const image = await loadShareImage(imageUrl)
    if (!canSharePost(navigator, image, text)) {
      shareStatus.textContent = 'Image sharing is unavailable in this browser. Save the image and attach it in X instead.'
      return
    }
    button.disabled = false
    shareStatus.textContent = 'Choose X in the share sheet and check that both the image and text appear. If the text is missing, return here and copy it to paste in X.'
    button.addEventListener('click', async () => {
      try {
        await sharePost(navigator, image, text)
      } catch (error) {
        shareStatus.textContent = error.name === 'AbortError'
          ? 'Share canceled.'
          : `Could not open the share sheet: ${error.message}`
      }
    })
  } catch (error) {
    shareStatus.textContent = `Could not prepare image sharing: ${error.message} Save the image and attach it in X instead.`
  }
}

function prepareCopyText(text) {
  document.querySelector('#copy-text').addEventListener('click', async () => {
    const copyStatus = document.querySelector('#copy-status')
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard access is unavailable.')
      await navigator.clipboard.writeText(text)
      copyStatus.textContent = 'Post text copied. Paste it in X if needed.'
    } catch (error) {
      copyStatus.textContent = `Could not copy the post text: ${error.message}`
    }
  })
}

async function loadJson(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Could not load post (${response.status}).`)
  return response.json()
}

async function showPost() {
  const pathSegments = location.pathname.split('/').filter(Boolean)
  const sharePostsIndex = pathSegments.lastIndexOf('share-posts')
  const isSharePostRoute = sharePostsIndex !== -1 || document.body.hasAttribute('data-post-route')
  const routeId = isSharePostRoute && pathSegments.length === sharePostsIndex + 2
    ? pathSegments[sharePostsIndex + 1]
    : null
  const requestedId = isSharePostRoute
    ? routeId
    : new URLSearchParams(location.search).get('post')
  if (isSharePostRoute && !requestedId) throw new Error('Invalid post link.')
  const id = requestedId || (await loadJson('latest.json')).id
  if (!id) {
    status.textContent = 'No posts have been published yet.'
    return
  }
  if (!idPattern.test(id)) throw new Error('Invalid post link.')

  const post = await loadJson(`posts/${id}.json`)
  if (post.id !== id) throw new Error('Post data does not match the link.')
  const storyUrl = new URL(post.storyUrl)
  const hasImage = post.hasImage !== false
  const sourceUrl = hasImage ? new URL(post.sourceUrl) : null
  if (storyUrl.origin !== 'https://ourhistoria.info' || (sourceUrl && sourceUrl.origin !== 'https://commons.wikimedia.org')) {
    throw new Error('Post contains an invalid link.')
  }

  document.title = `${post.name} | ourHistoria`
  document.querySelector('#name').textContent = post.name
  document.querySelector('#caption').textContent = post.caption
  const image = document.querySelector('#image')
  if (hasImage) {
    image.src = `images/${id}.jpg`
    image.alt = `Illustrated quote about ${post.name}`
    document.querySelector('#image-link').href = image.src
    document.querySelector('#source').href = sourceUrl.href
  } else {
    image.hidden = true
    document.querySelector('#share-image').hidden = true
    document.querySelector('#share-status').hidden = true
    document.querySelector('#image-hint').hidden = true
    document.querySelector('#image-credit').hidden = true
  }
  const storyLink = document.querySelector('#story-link')
  storyLink.href = storyUrl.href
  storyLink.textContent = post.linkText
  const shareUrl = new URL('https://twitter.com/intent/tweet')
  shareUrl.searchParams.set('text', post.shareText)
  document.querySelector('#share').href = shareUrl.href
  document.querySelector('#shortened').hidden = post.shareText === `${post.caption}\n${post.linkText}`
  prepareCopyText(post.shareText)
  status.hidden = true
  postElement.hidden = false
  if (hasImage) await prepareImageShare(image.src, post.shareText)
}

showPost().catch((error) => {
  status.textContent = `Unable to show this post: ${error.message}`
})
