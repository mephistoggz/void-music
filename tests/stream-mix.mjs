import { _electron as electron } from 'playwright'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const dir = await mkdtemp(join(tmpdir(), 'void-mix-'))
const exe = process.env.VOID_EXE
const app = await electron.launch({
  ...(exe ? { executablePath: exe } : {}),
  args: [
    '--mute-audio',
    '--disable-gpu',
    '--disable-backgrounding-occluded-windows',
    ...(exe ? [] : ['.']),
    '--user-data-dir=' + dir,
  ],
  env: { ...process.env, VOID_TEST_DIR: dir },
})
try {
  const page = await app.firstWindow()
  page.setDefaultTimeout(18000)
  await page.locator('.hero').waitFor()
  const errors = []
  page.on('pageerror', (e) => {
    console.log(e.stack)
    errors.push(e.message)
  })
  await app.evaluate(({ BrowserWindow, session, ipcMain }) => {
    BrowserWindow.getAllWindows()[0].hide()
    // Offline, synthetic audio fixture. Exercise real WebContentsViews and the isolated media world.
    const fixture = `<audio autoplay></audio><script>
    const buf=new ArrayBuffer(44+16000*10), data=new DataView(buf)
    const str=(o,s)=>[...s].forEach((v,i)=>data.setUint8(o+i,v.charCodeAt(0)))
    const num=(o,v)=>data.setUint32(o,v,true)
    str(0,'RIFF');num(4,buf.byteLength-8);str(8,'WAVEfmt ');num(16,16);num(20,65537)
    num(24,8000);num(28,16000);num(32,1048578);str(36,'data');num(40,buf.byteLength-44)
    for(let i=44;i<buf.byteLength;i+=2)data.setInt16(i,Math.sin(i*.19)*2500,true)
    const player=document.querySelector('audio')
    player.src=URL.createObjectURL(new Blob([buf],{type:'audio/wav'}))
    </script>`
    session
      .fromPartition('persist:void-music')
      .protocol.handle('https', () => new Response(fixture, { headers: { 'content-type': 'text/html' } }))
    ipcMain.removeHandler('account')
    ipcMain.handle('account', (_e, _p, a) =>
      a === 'publicSearch'
        ? {
            rows: ['01234567890', '11234567890'].map((id, i) => ({
              id,
              artist: 'Test',
              title: 'Track ' + i,
            })),
            lists: [],
          }
        : a === 'status'
          ? false
          : [],
    )
  })
  await page.evaluate(() =>
    localStorage.setItem(
      'settings',
      JSON.stringify({
        volume: 0.18,
        lang: 'tr',
        eq: [0, 0, 0, 0, 0],
        smart: true,
        fade: 3,
        autoLyrics: false,
      }),
    ),
  )
  await page.reload()
  await page.evaluate(() => {
    window.events = []
    window.desktop.onMusic((a, v) => window.events.push([a, v]))
  })
  const input = page.locator('.search input')
  await input.fill('Track')
  await input.press('Enter')
  await page.locator('.cloudSong').first().click()
  await page.waitForFunction(() => window.events.some(([a, v]) => a === 'progress' && v.time > 1))
  const decks = () =>
    app.evaluate(({ webContents }) =>
      webContents
        .getAllWebContents()
        .filter((w) => w.getURL().includes('/watch?v='))
        .map((w) => [w.getURL(), w.isAudioMuted()]),
    )
  if (process.env.TEST_STALL) {
    // Only replace the playback clock on the synthetic document above.
    await app.evaluate(async ({ webContents }) => {
      const w = webContents.getAllWebContents().find((w) => w.getURL().includes('/watch?v=01234567890'))
      await w.executeJavaScriptInIsolatedWorld(109, [
        {
          code: `(()=>{
        const player=document.querySelector('audio')
        player.loop=true
        Object.defineProperty(player,'currentTime',{value:1.5})
      })()`,
        },
      ])
    })
    await page.waitForTimeout(6500)
    const seconds = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('listens') || '[]').reduce((s, v) => s + v.s, 0),
    )
    assert.ok(seconds < 4, 'buffering is not a listen')
    await page.waitForFunction(() => window.events.some(([a, v]) => a === 'progress' && v.time > 2))
    assert.ok((await decks()).some(([url]) => url.includes('&t=1s')))
    console.log('PASS stalled clock, resume timestamp and listen accounting')
  }
  await page.waitForFunction(() => window.events.some(([a, v]) => a === 'progress' && v.time > 3))
  assert.equal((await decks()).filter((d) => d[1]).length, 1)
  await page.waitForFunction(() => window.events.some(([a]) => a === 'mixed'))
  assert.equal((await decks()).filter((d) => !d[1]).length, 2)
  await page.waitForFunction(() =>
    window.events.some(([a, v]) => a === 'progress' && v.id === 'yt:11234567890' && v.time > 3.4),
  )
  assert.equal((await decks()).length, 1)
  assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length), 1)
  assert.equal(await page.evaluate(() => window.events.filter(([a]) => a === 'mixed').length), 1)
  assert.deepEqual(errors, [])
  console.log('PASS silent cue, two overlapping streams, automatic handoff, old deck disposal, one window')
} catch (e) {
  console.log(await (await app.firstWindow()).evaluate(() => window.events?.slice(-3)))
  throw e
} finally {
  await app.close()
  await rm(dir, { recursive: true, force: true })
}
