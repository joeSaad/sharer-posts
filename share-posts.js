import { loadPosts } from './posts.mjs'

const status = document.querySelector('#status')
const postList = document.querySelector('#post-list')

async function showPosts() {
  const posts = await loadPosts()
  for (const post of posts) {
    const item = document.createElement('li')
    const link = document.createElement('a')
    const url = new URL('./', document.baseURI)
    url.searchParams.set('post', post.slug)
    link.href = url.href
    const name = document.createElement('strong')
    name.textContent = post.name
    const caption = document.createElement('span')
    caption.textContent = post.caption
    link.append(name, caption)
    item.append(link)
    postList.append(item)
  }

  if (!posts.length) {
    status.textContent = 'No posts have been published yet.'
  } else {
    status.hidden = true
  }
  postList.hidden = false
}

showPosts().catch((error) => {
  status.textContent = `Unable to show posts: ${error.message}`
})
