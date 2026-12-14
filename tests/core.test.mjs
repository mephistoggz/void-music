import test from 'node:test'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mkdtemp, writeFile, mkdir, rm } from 'node:fs/promises'
import { musicURL, byteRange, filesIn, keyFor } from '../src/library.mjs'
import { summary, lyrics, matchTracks, readCSV, reorder, normalize, fmt } from '../src/model.mjs'
import { analyze } from '../src/audio.mjs'

test('range requests for scrubbing and resuming', () => {
  assert.deepEqual(byteRange('bytes=1-99', 9), { start: 1, end: 8 })
  assert.deepEqual(byteRange('bytes=-3', 9), { start: 6, end: 8 })
  assert.deepEqual(byteRange('bytes=2-', 9), { start: 2, end: 8 })
  assert.equal(byteRange('bytes=9-', 9), null)
  assert.equal(byteRange('bytes=3-2', 8), null)
  assert.equal(byteRange('bytes=-', 2), null)
})
test('search string cannot replace the service URL', () => {
  const q = 'https://example.com/?x=1&İ'
  const url = new URL(musicURL(q))
  assert.equal(url.origin, 'https://music.youtube.com')
  assert.equal(url.searchParams.get('q'), q)
})
test('folder import filters unrelated and hidden files', async () => {
  const d = await mkdtemp(join(tmpdir(), 'void-test-'))
  try {
    await mkdir(join(d, 'nested'))
    const f = join(d, 'nested', 'sample.WAV')
    await Promise.all([
      writeFile(f, ''),
      writeFile(join(d, 'f.txt'), ''),
      writeFile(join(d, '.sample.wav'), ''),
    ])
    assert.deepEqual(await Array.fromAsync(filesIn([d])), [f])
    assert.equal(keyFor(f).length, 64)
  } finally {
    await rm(d, { recursive: true })
  }
})
test('Turkish search, CSV punctuation and artist disambiguation', () => {
  assert.equal(normalize('Işık İÇİN'), 'isikicin')
  const data = readCSV('Track Name,Artist Name(s)\n"Başlık, bir",İpek\nBaşka,Test')
  const result = matchTracks(data, [
    { title: 'Baslik Bir', id: '1', artist: 'İpek' },
    { title: 'Başka', id: '2', artist: 'Başka' },
  ])
  assert.deepEqual(result.ids, ['1'])
  assert.equal(result.missing.length, 1)
})
test('LRC multiple timestamps, fractions and ordering', () => {
  const r = lyrics('[ar:test]\n[00:08.5][00:03]test')
  assert.deepEqual(
    r.map((l) => l.time),
    [3, 8.5],
  )
  assert.equal(fmt(75), '1:15')
})
test('list order and missing indices', () => {
  assert.deepEqual(reorder([1, 2, 3], 0, 2), [2, 3, 1])
  assert.deepEqual(reorder([1, 2, 3], -1, 1), [1, 2, 3])
})
test('listening statistics use current month, year and local hour', () => {
  const events = [2024, 2025, 2025].map((year, i) => ({
    id: String(i),
    at: new Date(year, i, 2, 13).valueOf(),
    s: 20,
    artist: 'Test',
  }))
  const d = new Date(2025, 2, 3)
  assert.equal(summary(events, 0, d).seconds, 20)
  assert.equal(summary(events, 1, d).hours[13], 40)
  assert.equal(summary(events, 2, d).seconds, 60)
})
test('silence does not trigger gain boost or beat alignment', () => {
  const data = analyze(new Float32Array(44100), 44100)
  assert.equal(data.gain, 1)
  assert.equal(data.head.beat, 0)
  assert.equal(data.end, 0)
})
test('onset detector measures periodic test impulses and leading gap', () => {
  const samples = new Float32Array(80000)
  for (let i = 4000; i < samples.length; i += 4000) samples[i] = 1
  const data = analyze(samples, 8000)
  assert.equal(data.head.beat, 0.5)
  assert.ok(data.intro > 0.4)
})
