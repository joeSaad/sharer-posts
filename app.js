const status = document.querySelector('#status')
const postElement = document.querySelector('#post')
const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

async function loadJson(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Could not load post (${response.status}).`)
  return response.json()
}

async function showPost() {
  const requestedId = new URLSearchParams(location.search).get('post')
  const id = requestedId || (await loadJson('latest.json')).id
  if (!id) {
    status.textContent = 'No posts have been published yet.'
    return
  }
  if (!idPattern.test(id)) throw new Error('Invalid post link.')

  const post = await loadJson(`posts/${id}.json`)
  if (post.id !== id) throw new Error('Post data does not match the link.')
  const storyUrl = new URL(post.storyUrl)
  const sourceUrl = new URL(post.sourceUrl)
  if (storyUrl.origin !== 'https://ourhistoria.info' || sourceUrl.origin !== 'https://commons.wikimedia.org') {
    throw new Error('Post contains an invalid link.')
  }

  document.title = `${post.name} | ourHistoria`
  document.querySelector('#name').textContent = post.name
  document.querySelector('#caption').textContent = post.caption
  const image = document.querySelector('#image')
  image.src = `images/${id}.jpg`
  image.alt = `Illustrated quote about ${post.name}`
  const storyLink = document.querySelector('#story-link')
  storyLink.href = storyUrl.href
  storyLink.textContent = post.linkText
  document.querySelector('#source').href = sourceUrl.href
  const shareUrl = new URL('https://twitter.com/intent/tweet')
  shareUrl.searchParams.set('text', post.shareText)
  document.querySelector('#share').href = shareUrl.href
  document.querySelector('#shortened').hidden = post.shareText === `${post.caption}\n${post.linkText}`
  status.hidden = true
  postElement.hidden = false
}

showPost().catch((error) => {
  status.textContent = `Unable to show this post: ${error.message}`
})
