import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

test('post list contains every existing post and matching data', async () => {
  const ids = JSON.parse(await readFile(new URL('../posts.json', import.meta.url), 'utf8'))
  assert.equal(new Set(ids).size, ids.length)
  const filenames = (await readdir(new URL('../posts/', import.meta.url)))
    .filter((filename) => filename.endsWith('.json'))
    .map((filename) => filename.slice(0, -5))
  assert.ok(filenames.every((id) => ids.includes(id)))

  for (const id of filenames) {
    const post = JSON.parse(await readFile(new URL(`../posts/${id}.json`, import.meta.url), 'utf8'))
    assert.equal(post.id, id)
  }
})

async function renderPosts(responses) {
  const source = await readFile(new URL('../share-posts.js', import.meta.url), 'utf8')
  const element = () => ({
    children: [],
    append(...children) { this.children.push(...children) },
  })
  const status = element()
  const list = element()
  const context = {
    URL,
    document: {
      baseURI: 'http://localhost:8765/',
      querySelector: (selector) => selector === '#status' ? status : list,
      createElement: element,
    },
    fetch: async (url) => {
      const response = responses[url]
      if (!response) throw new Error(`Unexpected request: ${url}`)
      return {
        ok: response.status === 200,
        status: response.status,
        json: async () => response.body,
      }
    },
  }
  runInNewContext(source.replace('showPosts().catch', 'globalThis.done = showPosts().catch'), context)
  await context.done
  return { status, list }
}

test('omits deleted posts and still links to available posts', async () => {
  const missingId = '3b3e2d61-a99f-4436-9362-f70c9d84cfee'
  const availableId = '1ce5abfd-b4cd-4ebd-9c92-8f36b4fe4a2e'
  const { status, list } = await renderPosts({
    'posts.json': { status: 200, body: [missingId, availableId] },
    [`posts/${missingId}.json`]: { status: 404 },
    [`posts/${availableId}.json`]: { status: 200, body: { id: availableId, name: 'Available', caption: 'Story' } },
  })
  assert.equal(list.children.length, 1)
  assert.equal(list.children[0].children[0].href, `http://localhost:8765/share-posts/${availableId}`)
  assert.match(status.textContent, /1 post is unavailable/)
})

test('reports server errors instead of treating them as deleted posts', async () => {
  const id = '1ce5abfd-b4cd-4ebd-9c92-8f36b4fe4a2e'
  const { status, list } = await renderPosts({
    'posts.json': { status: 200, body: [id] },
    [`posts/${id}.json`]: { status: 500 },
  })
  assert.match(status.textContent, /Unable to show posts:.*500/)
  assert.equal(list.children.length, 0)
})

test('shows an empty state when no posts are listed', async () => {
  const { status, list } = await renderPosts({
    'posts.json': { status: 200, body: [] },
  })
  assert.equal(status.textContent, 'No posts have been published yet.')
  assert.equal(list.children.length, 0)
})
