const { app, BrowserWindow } = require('electron')
const { createOutput } = require('../src/stream-mix.cjs')
const { createEqualizer } = require('../src/equalizer.cjs')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const dir = fs.mkdtempSync(require('node:path').join(app.getPath('temp'), 'void-eq-'))
app.setPath('userData', dir)
async function peakTest(make, output) {
  const rate = 48000
  const ctx = new OfflineAudioContext(1, rate, rate)
  const amplitude = ctx.createConstantSource()
  amplitude.offset.value = 1
  amplitude.start()
  ctx.createMediaElementSource = () => amplitude
  const media = new EventTarget()
  media.currentSrc = 'blob:' + location.origin + '/test'
  media.volume = 1
  const prev = window.AudioContext
  window.AudioContext = class {
    constructor() {
      return ctx
    }
  }
  const controls = output(media, make, { eq: [0, 0, 0, 0, 0], volume: 0.16 })
  window.AudioContext = prev
  ctx.suspend(0.25).then(() => {
    media.volume = 0.32
    media.dispatchEvent(new Event('volumechange'))
    controls.setVolume(0.08)
    return ctx.resume()
  })
  ctx.suspend(0.65).then(() => {
    controls.setVolume(0)
    media.volume = 1
    media.dispatchEvent(new Event('volumechange'))
    return ctx.resume()
  })
  const out = (await ctx.startRendering()).getChannelData(0)
  return [Math.max(...out), out[Math.round(rate * 0.55)], Math.max(...out.slice(rate * 0.7))]
}
async function measure(make) {
  const result = []
  for (const hz of [60, 230, 910, 3600, 8000, 14000]) {
    const rate = 48000,
      ctx = new OfflineAudioContext(1, rate, rate)
    const src = ctx.createOscillator()
    src.frequency.value = hz
    const apply = make(ctx, src, ctx.destination)
    src.start()
    const change = ctx.suspend(0.3).then(() => {
      apply([0, 0, 4, 0, 0])
      return ctx.resume()
    })
    const reset = ctx.suspend(0.65).then(() => {
      apply([0, 0, 0, 0, 0])
      return ctx.resume()
    })
    const buffer = await ctx.startRendering()
    await Promise.all([change, reset])
    const db = (offset) =>
      10 *
      Math.log10(
        (2 *
          buffer
            .getChannelData(0)
            .slice(rate * offset, rate * offset + 9600)
            .reduce((sum, x) => sum + x * x, 0)) /
          9600,
      )
    result.push({ hz, bypass: db(0.05), boost: db(0.4), reset: db(0.75) })
  }
  return result
}
app
  .whenReady()
  .then(async () => {
    const win = new BrowserWindow({ show: false })
    await win.loadURL('about:blank')
    const rows = await win.webContents.executeJavaScriptInIsolatedWorld(109, [
      { code: '(' + measure.toString() + ')(' + createEqualizer.toString() + ')' },
    ])
    const levels = await win.webContents.executeJavaScriptInIsolatedWorld(109, [
      {
        code:
          '(' + peakTest.toString() + ')(' + createEqualizer.toString() + ',' + createOutput.toString() + ')',
      },
    ])
    console.log('Peak, reduced volume, mute', levels)
    assert.ok(Math.abs(levels[0] - 0.16) < 0.001 && Math.abs(levels[1] - 0.08) < 0.001 && levels[2] === 0)
    console.table(rows)
    for (const { bypass, boost, reset } of rows) {
      assert.ok(Math.abs(bypass) < 0.01 && Math.abs(reset) < 0.01)
      assert.ok(boost > -4.01 && boost < 0.01)
    }
    assert.ok(rows[2].boost - rows[5].boost > 3.9)
    win.destroy()
    app.exit(0)
  })
  .catch((e) => {
    console.error(e)
    app.exit(1)
  })
app.on('will-quit', () => fs.rmSync(dir, { recursive: true, force: true }))
