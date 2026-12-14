import test from 'node:test'
import assert from 'node:assert/strict'
import { personalize } from '../src/model.mjs'
import { spotifyEmbed, readSpotify } from '../src/spotify-public.cjs'
import { destination, allowed } from '../src/music-window.cjs'

test('catalogue destinations stay in Music and validate inputs', () => {
  for (const [kind, id] of [
    ['track', 'AbcdEfG-123'],
    ['album', 'MPRE_1'],
    ['artist', 'UC123'],
    ['search', 'rock & pop'],
    ['playlist', 'PL_123'],
    ['library'],
    ['charts'],
    ['releases'],
  ]) {
    assert.equal(new URL(destination(kind, id)).origin, 'https://music.youtube.com')
  }
  assert.throws(() => destination('playlist', '../../example'))
  assert.equal(allowed('https://www.youtube.com/watch?v=123'), false)
  assert.equal(allowed('https://music.youtube.com.example.org'), false)
  assert.equal(allowed('https://accounts.google.com/ServiceLogin'), true)
})
test('public Spotify embeds only use validated URLs and never expose page data', () => {
  const url = 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M'
  assert.equal(spotifyEmbed(url + '?si=some-id'), url.replace('playlist', 'embed/playlist'))
  assert.throws(() => spotifyEmbed('https://example.org/' + url))
  const data = {
    props: {
      pageProps: {
        state: { data: { entity: { name: 'Mix', trackList: [{ title: 'Song', subtitle: 'Artist' }] } } },
      },
    },
  }
  assert.deepEqual(readSpotify('<script id="__NEXT_DATA__">' + JSON.stringify(data) + '</script>'), {
    name: 'Mix',
    rows: [{ title: 'Song', artist: 'Artist' }],
  })
})
test('song suggestions reflect recency and listening time and exclude unrelated music', () => {
  const now = Date.now()
  const tracks = ['A', 'A', 'B', 'B', 'C'].map((artist, i) => ({ id: String(i), title: 'Song ' + i, artist }))
  const args = { tracks, lists: [], fav: [], likes: [], now, log: [], current: '0' }
  assert.equal(personalize(args).songs.length, 0)
  args.log = [
    { ...tracks[0], at: now, s: 120 },
    { ...tracks[2], s: 240, at: now - 100 * 86400000 },
  ]
  const result = personalize(args)
  assert.equal(result.songs[0].track.id, '1')
  assert.ok(result.songs.every((r) => !['0', '4'].includes(r.track.id)))
  assert.deepEqual(result, personalize(args))
})
test('rankings ignore likes and sort by listening time, then frequency', () => {
  const tracks = ['A', 'B', 'B'].map((artist, i) => ({ id: String(i), title: 'Song ' + i, artist }))
  const args = {
    tracks,
    log: [],
    lists: [{ id: 'new', name: 'New', ids: ['2'] }],
    fav: ['0', '1', '2'],
    likes: [],
    remoteLists: [
      { name: 'B mix', id: 'p2' },
      { name: 'Jazz', id: 'other' },
    ],
  }
  assert.equal(personalize(args).artists.length, 0)
  args.fav = []
  args.log = [
    { ...tracks[0], s: 40, at: Date.now() },
    { ...tracks[1], s: 20, at: Date.now() },
    { ...tracks[2], s: 20, at: Date.now() },
  ]
  const data = personalize(args)
  assert.equal(data.artists[0].artist, 'B')
  assert.equal(data.artists[0].count, 2)
  assert.equal(
    personalize({ ...args, log: [...args.log, { ...tracks[0], s: 1, at: Date.now() }] }).artists[0].artist,
    'A',
  )
  assert.equal(data.remoteSeed, undefined)
  assert.deepEqual(new Set(data.playlists.map((p) => p.id)), new Set(['new', 'p2']))
  assert.ok(data.daily)
})

import { recommendedReleases } from '../src/model.mjs'
test('new releases are personalized only for matched artists, without stale albums or duplicates', () => {
  const rows = [
    { id: 'a', artistId: 'UC1', artist: 'A' },
    { id: 'other', artist: 'Other' },
  ]
  const details = {
    UC2: [
      { id: 'old', year: 2025 },
      { id: 'b', year: 2026 },
    ],
  }
  assert.deepEqual(recommendedReleases(rows, [], details, 2026), [])
  assert.deepEqual(
    recommendedReleases(
      rows,
      [{ id: 'UC2', artist: 'B' }, { id: 'UC1', artist: 'A' }, { artist: 'A' }],
      details,
      2026,
    ).map((t) => t.id),
    ['b', 'a'],
  )
})

test('channel picker is scoped to the sign-in view', async () => {
  const { loginRoute } = await import('../src/music-window.cjs')
  assert.equal(loginRoute('https://www.youtube.com/channel_switcher'), true)
  assert.equal(loginRoute('https://www.youtube.com/watch?v=01234567890'), false)
  assert.equal(loginRoute('https://www.youtube.com.invalid/channel_switcher'), false)
  assert.equal(allowed('https://www.youtube.com/channel_switcher'), false)
})
