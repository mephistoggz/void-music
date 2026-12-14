import test from 'node:test'
import assert from 'node:assert/strict'
import youtube from '../src/youtube.cjs'
const ctx = { playlist: 'PL_1', item: 'city_4', video: '01234567890', position: 3 }
const echo = async (path, { method, body }) => ({ path, method, body: body && JSON.parse(body) })
test('add and move refer to playlist item ID and video ID separately', async () => {
  const add = await youtube('add', ctx, echo)
  assert.equal(add.method, 'POST')
  assert.equal(add.body.snippet.resourceId.videoId, ctx.video)
  const move = await youtube('move', ctx, echo)
  assert.equal(move.method, 'PUT')
  assert.equal(move.body.id, ctx.item)
  assert.equal(move.body.snippet.position, 3)
  assert.equal(move.body.snippet.playlistId, ctx.playlist)
})
test('remove and delete address different API resources', async () => {
  const remove = await youtube('remove', ctx, echo),
    del = await youtube('delete', ctx, echo)
  assert.equal(remove.path, 'playlistItems?id=city_4')
  assert.equal(del.path, 'playlists?id=PL_1')
  assert.equal(del.method, 'DELETE')
})
test('like and undo are personal ratings', async () => {
  const like = await youtube('rate', { ...ctx, like: true }, echo)
  const undo = await youtube('rate', { ...ctx, like: false }, echo)
  assert.match(like.path, /rating=like$/)
  assert.match(undo.path, /rating=none$/)
  assert.equal(undo.body, undefined)
})
test('playlist starts private and existing metadata survives renaming', async () => {
  let sent
  const res = await youtube('create', { name: 'Test' }, async (path, req) => {
    sent = JSON.parse(req.body)
    return { ...sent, id: 'PL_1' }
  })
  assert.equal(sent.status.privacyStatus, 'private')
  assert.equal(res.id, 'PL_1')
  const prev = {
    snippet: { description: 'Note', defaultLanguage: 'tr' },
    localizations: { en: { title: 'Test' } },
  }
  const renamed = await youtube('rename', { ...ctx, name: 'Updated' }, (path, req) =>
    req.method === 'GET' ? { items: [prev] } : echo(path, req),
  )
  assert.deepEqual(renamed.body.snippet, { ...prev.snippet, title: 'Updated' })
  assert.deepEqual(renamed.body.localizations, prev.localizations)
})
test('bad identifiers and failed writes cannot count as success', async () => {
  await assert.rejects(youtube('remove', { item: '?err' }, echo))
  await assert.rejects(youtube('move', { ...ctx, position: -1 }, echo))
  await assert.rejects(
    youtube('rate', ctx, async () => {
      throw Error('HTTP 403')
    }),
    /403/,
  )
})
test('profile prefers the selected channel thumbnail and rejects unrelated image URLs', async () => {
  const read = async (url) =>
    youtube('profile', null, async () => ({
      items: [
        { id: 'ch1', snippet: { title: 'Channel', customUrl: '@example', thumbnails: { high: { url } } } },
      ],
    }))
  const url = 'https://yt3.ggpht.com/example'
  assert.deepEqual(await read(url), { id: 'ch1', name: 'Channel', handle: '@example', avatar: url })
  assert.equal((await read('https://outside.invalid/')).avatar, null)
})
