import test from 'node:test'
import assert from 'node:assert/strict'
import { write, profile, removal, page, parse } from '../src/catalog.cjs'
import { lookup, translate, plan } from '../src/lyrics.cjs'
const own = { musicEditablePlaylistDetailHeaderRenderer: { playlistId: 'PL1' } }
const saved = {
  musicResponsiveHeaderRenderer: { buttons: [{ likeEndpoint: { target: { playlistId: 'PL1' } } }] },
}
test('only matching playlist headers allow deletion and built-ins are protected', () => {
  assert.equal(removal(own, 'PL1'), 'delete')
  assert.equal(removal(saved, 'PL1'), 'unsave')
  assert.equal(removal(own, 'PL2'), null)
  for (const k of ['LL', 'WL', 'LM', 'SE'])
    assert.equal(removal({ musicEditablePlaylistDetailHeaderRenderer: { playlistId: k } }, k), null)
})
test('a deletion checks confirmation and current ownership again before writing', async () => {
  for (const [header, action, endpoint] of [
    [own, 'delete', 'playlist/delete'],
    [saved, 'unsave', 'like/removelike'],
  ]) {
    const calls = []
    const api = async (path, payload) => {
      calls.push([path, payload])
      return path === 'browse' ? header : { responseContext: {} }
    }
    await assert.rejects(write(api, action, { playlist: 'PL1' }))
    assert.equal(calls.length, 0)
    await assert.rejects(
      write(api, action === 'delete' ? 'unsave' : 'delete', { playlist: 'PL1', confirmed: true }),
    )
    assert.equal(calls.length, 1)
    await write(api, action, { playlist: 'PL1', confirmed: true })
    assert.equal(calls[2][0], endpoint)
    assert.equal((calls[2][1].target || calls[2][1]).playlistId, 'PL1')
  }
})
test('account cover and name come from the active channel, with a restricted image origin', () => {
  const account = {
    accountName: { runs: [{ text: 'Mira' }] },
    accountPhoto: { thumbnails: [{ url: 'https://yt3.ggpht.com/example' }] },
    channelHandle: { simpleText: '@mira' },
  }
  assert.deepEqual(profile({ activeAccountHeaderRenderer: account }), {
    name: 'Mira',
    handle: '@mira',
    avatar: 'https://yt3.ggpht.com/example',
  })
  account.accountPhoto.thumbnails[0].url = 'https://example.org/'
  assert.equal(profile({ activeAccountHeaderRenderer: account }).avatar, null)
})
test('private playlist transfer is batched with partial failure visible', async () => {
  const videos = Array.from({ length: 210 }, (_, i) => String(i).padStart(11, '0'))
  const calls = []
  const r = await write(
    async (path, body) => {
      calls.push(body)
      if (path === 'playlist/create') return { playlistId: 'PL1' }
      return { status: calls.length === 2 ? 'STATUS_SUCCEEDED' : 'STATUS_FAILED' }
    },
    'create',
    { name: 'Mix', videos },
  )
  assert.equal(calls[0].privacyStatus, 'PRIVATE')
  assert.equal(calls[0].videoIds.length, 100)
  assert.equal(calls[1].actions.length, 100)
  assert.equal(calls[2].actions.length, 10)
  assert.equal(r.added, 200)
})
test('playlist entries retain set IDs and pagination order', async () => {
  const row = (i) => ({
    musicResponsiveListItemRenderer: {
      playlistItemData: { videoId: '01234567890', playlistSetVideoId: i },
      flexColumns: [{ musicResponsiveListItemFlexColumnRenderer: { text: { runs: [{ text: 'Example' }] } } }],
    },
  })
  const result = await page(
    async (_, v) =>
      v.continuation ? row('two') : { items: [row('one')], nextContinuationData: { continuation: 'p2' } },
    'VLPL1',
  )
  assert.deepEqual(
    result.rows.map((x) => x.item),
    ['one', 'two'],
  )
  const payloads = []
  const request = async (p, d) => {
    payloads.push(d)
    return { status: 'STATUS_SUCCEEDED' }
  }
  await write(request, 'remove', { playlist: 'PL1', item: 'two', video: '01234567890' })
  await write(request, 'move', { playlist: 'PL1', item: 'two', before: 'one' })
  assert.equal(payloads[0].actions[0].setVideoId, 'two')
  assert.equal(payloads[1].actions[0].movedSetVideoIdSuccessor, 'one')
  await assert.rejects(write(request, 'remove', { playlist: 'PL1', video: '01234567890' }))
})
test('LRCLIB normalizes video suffixes and keeps a timed match despite duration drift', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(new URL(url).searchParams.get('q'), 'Mira Day')
    return Response.json([
      { artistName: 'Mira', trackName: 'Day', duration: 198, syncedLyrics: '[00:03.1]Hello' },
    ])
  })
  assert.equal(
    await lookup({ artist: 'Mira - Topic', title: 'Day (Official Audio)', length: 210 }),
    '[00:03.1]Hello',
  )
})
test('device translation detects English, supports a pivot and rejects invalid targets', async () => {
  assert.equal(plan(['I would like to know the time and the date of the next train.'], 'tr').from, 'en')
  assert.equal(plan(['test'], 'tr', 'de').files.length, 4)
  assert.deepEqual(await translate(['a', '', 'a'], 'tr', 'tr'), ['a', '', 'a'])
  await assert.rejects(translate(['foo'], 'invalid'))
})
