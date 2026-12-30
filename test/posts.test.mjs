import assert from 'node:assert/strict'
import { access, readFile } from 'node:fs/promises'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { loadPosts } from '../posts.mjs'

const example = {
  id: '1ce5abfd-b4cd-4ebd-9c92-8f36b4fe4a2e',
  slug: 'edict-of-milan',
  name: 'Edict of Milan',
  caption: 'Story',
}

test('archive contains valid posts and their images', async () => {
  const posts = await loadPosts(async () => ({
    ok: true,
    json: async () => JSON.parse(await readFile(new URL('../posts.json', import.meta.url), 'utf8')),
  }))
  assert.ok(posts.length > 0)
  for (const post of posts) {
    if (post.hasImage !== false) await access(new URL(`../images/${post.id}.jpg`, import.meta.url))
  }
})

async function renderPosts(response) {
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
    loadPosts: () => loadPosts(async () => ({
      ok: response.status === 200,
      status: response.status,
      json: async () => response.body,
    })),
  }
  runInNewContext(source.replace(/^import .*\n/gm, '').replace('showPosts().catch', 'globalThis.done = showPosts().catch'), context)
  await context.done
  return { status, list }
}

test('lists all posts with slug links', async () => {
  const other = { ...example, id: '9038303c-cc79-46a9-87a1-83e3f7fd1b03', slug: 'third-crusade' }
  const { status, list } = await renderPosts({ status: 200, body: [other, example] })
  assert.equal(list.children.length, 2)
  assert.equal(list.children[0].children[0].href, 'http://localhost:8765/?post=third-crusade')
  assert.equal(list.children[1].children[0].href, 'http://localhost:8765/?post=edict-of-milan')
  assert.equal(status.hidden, true)
})

test('reports server errors and invalid archives', async () => {
  for (const response of [{ status: 500 }, { status: 200, body: [example, example] }]) {
    const { status, list } = await renderPosts(response)
    assert.match(status.textContent, /Unable to show posts/)
    assert.equal(list.children.length, 0)
  }
})

test('shows an empty state when no posts are listed', async () => {
  const { status, list } = await renderPosts({ status: 200, body: [] })
  assert.equal(status.textContent, 'No posts have been published yet.')
  assert.equal(list.children.length, 0)
})
