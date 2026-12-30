const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export async function loadPosts(fetchImpl = fetch) {
  const response = await fetchImpl('posts.json', { cache: 'no-store' })
  if (!response.ok) throw new Error(`Could not load posts (${response.status}).`)
  const posts = await response.json()
  if (!Array.isArray(posts) || posts.some((post) =>
    !post || typeof post.id !== 'string' || !idPattern.test(post.id) ||
    typeof post.slug !== 'string' || !slugPattern.test(post.slug) ||
    typeof post.name !== 'string' || typeof post.caption !== 'string'
  ) || new Set(posts.map((post) => post.id)).size !== posts.length ||
    new Set(posts.map((post) => post.slug)).size !== posts.length ||
    posts.some((post) => posts.some((other) => post.id === other.slug))) {
    throw new Error('The post archive is invalid.')
  }
  return posts
}

export function findPost(posts, key) {
  return posts.find((post) => post.slug === key || post.id === key)
}
