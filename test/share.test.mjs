import assert from 'node:assert/strict'
import test from 'node:test'
import { canSharePost, loadShareImage, sharePost } from '../share.mjs'

test('prepares an image and offers it with the post text', async () => {
  const image = await loadShareImage('image.jpg', async () => ({
    ok: true,
    blob: async () => new Blob(['image'], { type: 'image/jpeg' }),
  }))
  let shared
  const shareNavigator = {
    canShare: ({ files, text }) => files[0] === image && text === 'Post text',
    share: async (data) => { shared = data },
  }
  assert.equal(canSharePost(shareNavigator, image, 'Post text'), true)
  await sharePost(shareNavigator, image, 'Post text')
  assert.deepEqual(shared.files, [image])
  assert.equal(shared.text, 'Post text')
  assert.equal(image.type, 'image/jpeg')
})

test('rejects invalid images and detects unavailable file sharing', async () => {
  await assert.rejects(loadShareImage('image.jpg', async () => ({ ok: false, status: 404 })), /HTTP 404/)
  await assert.rejects(loadShareImage('image.jpg', async () => ({
    ok: true,
    blob: async () => new Blob(['error'], { type: 'text/html' }),
  })), /could not be loaded/)
  await assert.rejects(loadShareImage('image.jpg', async () => ({
    ok: true,
    blob: async () => new Blob([], { type: 'image/jpeg' }),
  })), /could not be loaded/)
  assert.equal(canSharePost({}, new File(['image'], 'image.jpg'), 'Post text'), false)
  assert.equal(canSharePost({ share() {}, canShare: () => false }, new File(['image'], 'image.jpg'), 'Post text'), false)
})

test('reports share failures to the caller', async () => {
  const shareNavigator = { share: async () => { throw new Error('Share failed') } }
  await assert.rejects(sharePost(shareNavigator, new File(['image'], 'image.jpg'), 'Post text'), /Share failed/)
})
