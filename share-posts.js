const status = document.querySelector('#status')
const postList = document.querySelector('#post-list')
const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

async function loadJson(url, allowMissing = false) {
  const response = await fetch(url)
  if (allowMissing && response.status === 404) return null
  if (!response.ok) throw new Error(`Could not load posts (${response.status}).`)
  return response.json()
}

async function showPosts() {
  const ids = await loadJson('posts.json')
  if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string' || !idPattern.test(id))) {
    throw new Error('The post list is invalid.')
  }
  const posts = await Promise.all(ids.map(async (id) => {
    const post = await loadJson(`posts/${id}.json`, true)
    if (post === null) return null
    if (post.id !== id) throw new Error('Post data does not match the post list.')
    return post
  }))

  const availablePosts = posts.filter((post) => post !== null)
  for (const post of availablePosts) {
    const item = document.createElement('li')
    const link = document.createElement('a')
    link.href = new URL(`share-posts/${post.id}`, document.baseURI).href
    const name = document.createElement('strong')
    name.textContent = post.name
    const caption = document.createElement('span')
    caption.textContent = post.caption
    link.append(name, caption)
    item.append(link)
    postList.append(item)
  }

  const missingCount = posts.length - availablePosts.length
  if (missingCount) {
    status.textContent = `${missingCount} ${missingCount === 1 ? 'post is' : 'posts are'} unavailable and not shown.`
  } else if (!availablePosts.length) {
    status.textContent = 'No posts have been published yet.'
  } else {
    status.hidden = true
  }
  postList.hidden = false
}

showPosts().catch((error) => {
  status.textContent = `Unable to show posts: ${error.message}`
})
