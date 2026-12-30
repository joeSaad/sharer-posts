import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { findPost, loadPosts } from '../posts.mjs'

async function renderPost(post, location = { pathname: '/', search: `?post=${post.id}` }) {
  const source = await readFile(new URL('../app.js', import.meta.url), 'utf8')
  const elements = new Map()
  const document = {
    body: { hasAttribute: () => false },
    querySelector(selector) {
      if (!elements.has(selector)) elements.set(selector, { addEventListener() {} })
      return elements.get(selector)
    },
  }
  const context = {
    document,
    URL,
    URLSearchParams,
    location,
    navigator: {},
    findPost,
    loadPosts: () => loadPosts(async () => ({ ok: true, json: async () => [post] })),
  }
  runInNewContext(
    source.replace(/^import .*\n/gm, '')
      .replace('showPost().catch', 'globalThis.done = showPost().catch'),
    context
  )
  await context.done
  return { document, elements }
}

const post = {
  id: '1ce5abfd-b4cd-4ebd-9c92-8f36b4fe4a2e',
  slug: 'example',
  name: 'Example',
  caption: 'Caption',
  linkText: 'Story',
  shareText: 'Caption\nStory',
  storyUrl: 'https://ourhistoria.info/story',
}

test('renders a text-only post without image controls', async () => {
  const { document, elements } = await renderPost({ ...post, hasImage: false })
  assert.equal(document.title, 'Example | ourHistoria')
  assert.equal(elements.get('#post').hidden, false)
  for (const selector of ['#image', '#share-image', '#share-status', '#image-hint', '#image-credit']) {
    assert.equal(elements.get(selector).hidden, true)
  }
  assert.equal(elements.get('#story-link').href, post.storyUrl)
  assert.equal(new URL(elements.get('#share').href).searchParams.get('text'), post.shareText)
})

test('continues to render existing posts with images', async () => {
  const { elements } = await renderPost({
    ...post,
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Example.jpg',
  })
  assert.equal(elements.get('#post').hidden, false)
  assert.equal(elements.get('#image').src, `images/${post.id}.jpg`)
  assert.equal(elements.get('#source').href, 'https://commons.wikimedia.org/wiki/File:Example.jpg')
  assert.match(elements.get('#share-status').textContent, /unavailable/)
})

test('resolves slugs, old ID routes, and the latest post', async () => {
  for (const location of [
    { pathname: '/', search: '?post=example' },
    { pathname: `/share-posts/${post.id}`, search: '' },
    { pathname: '/share-posts/example', search: '' },
    { pathname: '/', search: '' },
  ]) {
    const { document, elements } = await renderPost({ ...post, hasImage: false }, location)
    assert.equal(document.title, 'Example | ourHistoria')
    assert.equal(elements.get('#post').hidden, false)
  }
})

test('reports an unknown post', async () => {
  const { elements } = await renderPost(post, { pathname: '/', search: '?post=unknown' })
  assert.match(elements.get('#status').textContent, /Post not found/)
})
