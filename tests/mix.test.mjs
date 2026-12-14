import test from 'node:test'
import assert from 'node:assert/strict'
import { mixPlan, createOutput } from '../src/stream-mix.cjs'
import { groups, cleanTarget, reflow } from '../src/lyric-phrases.cjs'
import { analyze } from '../src/audio.mjs'
test('stage the next track only in the final seconds of playing music', () => {
  const data = { ready: true, time: 190, length: 200 }
  assert.equal(mixPlan(data, 6).begin, false)
  assert.equal(mixPlan({ ...data, time: 195 }, 6).begin, true)
  for (const state of [
    { paused: true },
    { ad: true },
    { time: 0 },
    { ended: true },
    { ready: false },
    { time: 200 },
    { length: 0 },
    { time: NaN },
  ]) {
    assert.equal(mixPlan({ ...data, ...state }, 6), null)
  }
  assert.equal(mixPlan(data, 0), null)
  assert.equal(mixPlan({ ready: true, length: 9, time: 6 }, 12).fade, 3)
})
test('site changes cannot reset native volume or undo mute', () => {
  const el = new EventTarget()
  el.volume = 1
  const output = createOutput(el, null, { volume: 0.17 })
  assert.equal(el.volume, 0.17)
  el.volume = 1
  el.dispatchEvent(new Event('volumechange'))
  assert.equal(el.volume, 0.17)
  output.setVolume(0)
  el.volume = 1
  el.dispatchEvent(new Event('playing'))
  assert.equal(el.volume, 0)
  assert.equal(analyze(new Float32Array(8000).fill(0.03), 8000).gain, 1)
})
test('linked lyric lines keep their number and blank lines stay separate', () => {
  assert.deepEqual(groups(['I hope', 'you’ll come back', '', 'I wanna dance', 'I wanna dance'], 'en'), [
    ['I hope', "you\'ll come back"],
    [''],
    ['I want to dance'],
    ['I want to dance'],
  ])
  assert.deepEqual(reflow('Umarım geri dönersin', ['I hope', 'you come back']), ['Umarım', 'geri dönersin'])
  assert.equal(reflow('Biliyorum', ['I know', 'that']), null)
  assert.equal(cleanTarget('- içimde', 'Within', 'tr'), 'İçimde')
})
