import { realpath } from 'node:fs/promises'
import { _electron as electron } from 'playwright'
import { mkdtemp, rm, mkdir, cp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import catalog from '../src/catalog.cjs'
const dir = await mkdtemp(join(tmpdir(), 'void-ui-'))
const exe = process.env.VOID_EXE,
  shots = process.env.SHOTS
if (shots) await mkdir(shots, { recursive: true })
await cp(join(tmpdir(), 'void-languages'), join(dir, 'languages'), { recursive: true }).catch(() => {})
const songs = (
  await Promise.all(
    [
      'Tame Impala Let It Happen',
      'M83 Midnight City',
      'Daft Punk Instant Crush',
      'Duman Senden Daha Güzel',
      'The Weeknd After Hours',
      'Radiohead Weird Fishes',
      'Beach House Space Song',
      'Gorillaz Feel Good Inc',
      'Massive Attack Teardrop',
    ].map((q) =>
      catalog
        .search(q)
        .then((r) => r.rows[0])
        .catch(() => null),
    ),
  )
).filter(Boolean)
assert.ok(songs.length >= 5)
const app = await electron.launch({
  ...(exe ? { executablePath: exe } : {}),
  args: [
    '--disable-gpu',
    '--disable-backgrounding-occluded-windows',
    ...(exe ? [] : ['.']),
    '--user-data-dir=' + dir,
  ],
  env: { ...process.env, VOID_TEST_DIR: dir },
})
try {
  const page = await app.firstWindow()
  assert.equal(await realpath(await app.evaluate(({ app }) => app.getPath('userData'))), await realpath(dir))
  page.setDefaultTimeout(20000)
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].hide())
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  const shot = async (n) => {
    if (shots) {
      await page.waitForTimeout(900)
      const target = ['first', 'artist', 'songs', 'quiz', 'hours'].includes(n)
        ? page.locator('.dialog.cinema')
        : page
      await target.screenshot({ path: join(shots, n + '.png'), scale: 'css' })
    }
  }
  await page.locator('.hero').waitFor()
  await app.evaluate(({ ipcMain }, songs) => {
    const account = ipcMain._invokeHandlers.get('account')
    ipcMain.removeHandler('account')
    const lists = [
      'Gece sürüşü',
      'Yol boyunca',
      'Elektronik',
      'Türkçe rock',
      'Gün batımı',
      'Tekrar tekrar',
      'Düşler',
      'Sabah kahvesi',
      'Loş ışık',
    ]
      .slice(0, songs.length)
      .map((name, i) => ({ id: 'PL' + i, name, art: songs[i].art }))
    ipcMain.handle('account', (event, p, a, v) => {
      if (a === 'status') return 'web'
      if (a === 'profile') return { name: 'Deniz', handle: '@deniz' }
      if (a === 'lists') return lists
      if (['history', 'likes', 'songs'].includes(a)) return songs
      if (a === 'items') return { rows: songs, removal: v === 'PL1' ? 'unsave' : 'delete' }
      if (a === 'suggest') return { rows: songs, lists: [] }
      return account(event, p, a, v)
    })
    // Metadata-only simulation. No download or media playback in this test.
    ipcMain.removeHandler('offline')
    ipcMain.handle('offline', async (event, action, song) => {
      if (action !== 'get') return []
      await new Promise((r) => setTimeout(r, 850))
      if (song.id === songs[1].id) throw Error('Simulated failure')
      return { ...song, collections: { [song.list.id]: song.list } }
    })
    ipcMain.removeHandler('stream')
    ipcMain.handle('stream', (event, id, volume, offset) => {
      globalThis.played = { id, offset }
      event.sender.send('music-event', 'progress', {
        id: 'yt:' + id,
        ready: true,
        paused: true,
        time: offset || 83,
        length: 300,
        remote: true,
      })
      return true
    })
    ipcMain.removeHandler('lyrics')
    ipcMain.handle(
      'lyrics',
      () =>
        '[00:00]The weather is beautiful today.\n[00:10]Where is the bus stop?\n[00:30]The weather is beautiful today.',
    )
  }, songs)
  await page.evaluate((songs) => {
    const year = new Date().getFullYear()
    localStorage.setItem('recentLists', '["PL0"]')
    localStorage.setItem(
      'listens',
      JSON.stringify(
        Array.from({ length: 225 }, (_, i) => ({
          ...songs[i % songs.length],
          session: i,
          id: 'yt:' + songs[i % songs.length].id,
          at: +new Date(year, i % 11, (i % 25) + 1, i % 4 === 0 ? 21 : i % 24, 23),
          s: 260 - (i % songs.length) * 23,
        })),
      ),
    )
  }, songs)
  const nav = (label) => page.locator('.rail').getByText(label, { exact: true }).click()
  const click = (label) => page.getByText(label, { exact: true }).first().click()
  await page.reload()
  await page.locator('.sideList').first().waitFor()
  await page.locator('.heroFrame img').waitFor()
  const frame = await page.locator('.heroFrame').boundingBox()
  const image = await page.locator('.heroFrame img').boundingBox()
  assert.ok(Math.abs(frame.width - frame.height) < 1)
  assert.deepEqual(image, frame)
  await shot('home')
  await nav('Arşiv')
  await page.locator('.vault .jacket img').first().waitFor()
  await shot('archive')
  await page.locator('.rail .createList').scrollIntoViewIfNeeded()
  await shot('new-list')
  await page.locator('.rail').evaluate((e) => {
    e.scrollTop = 0
  })
  const side = page.locator('.sideList')
  await side.nth(0).dragTo(side.nth(2))
  await page.waitForFunction(() => document.querySelector('.sideList b')?.textContent === 'Yol boyunca')
  await side.first().click({ button: 'right' })
  await page.locator('.listMenu .danger:enabled').waitFor()
  assert.equal(await page.locator('.listMenu .danger').innerText(), 'Arşivden kaldır')
  assert.equal(
    await page
      .locator('.listMenu')
      .getByText('İndirilenler 0 / ' + songs.length)
      .count(),
    1,
  )
  await shot('menu')
  await click('Kapağı değiştir')
  await page
    .locator('.editor input[type=file]')
    .setInputFiles({ name: 'test.png', mimeType: 'image/png', buffer: await page.screenshot() })
  await page.locator('.cropBox canvas').waitFor()
  await page.locator('.cropBox input').press('ArrowRight')
  await shot('crop')
  await click('Uygula')
  await click('Kaydet')
  assert.ok(await page.evaluate(() => localStorage.getItem('cover:PL1')?.startsWith('data:image/jpeg')))
  await page.locator('button[aria-label=Liste]').click()
  await page.locator('.libraryRows button').first().waitFor()
  await nav('Keşfet')
  await page.locator('.albumStrip img').first().waitFor()
  await page.waitForTimeout(1100)
  await shot('explore')
  await click('Odak')
  await page.locator('.exploreStrip').first().locator('img').first().waitFor()
  await nav('Dinleme özeti')
  await shot('recap')
  await click('Özetini izle')
  await shot('first')
  const next = () => page.keyboard.press('ArrowRight')
  await next()
  await next()
  await page.locator('.choices button').first().click()
  await next()
  await shot('songs')
  await next()
  await page.locator('.trade').click()
  await shot('artist')
  await next()
  await page.locator('.choices').waitFor()
  await shot('quiz')
  await next()
  await shot('hours')
  await next()
  await page.locator('.end').waitFor()
  await page.keyboard.press('Escape')
  await nav('Ayarlar')
  await click('Ekolayzer')
  await shot('equalizer')
  await page.keyboard.press('Escape')
  await nav('Gece sürüşü')
  await page.locator('.cloudSong').first().click()
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('streamResume:@deniz'))?.time === 83)
  await page.reload()
  await page.waitForFunction(() => Number(document.querySelector('footer .progress input')?.value) === 83)
  assert.equal(await side.first().innerText(), 'Yol boyunca')
  assert.equal(await app.evaluate(() => globalThis.played.offset), 0)
  await page.locator('footer button.play').click()
  await page.waitForTimeout(350)
  assert.equal(await app.evaluate(() => globalThis.played.offset), 83)
  console.log('PASS playlist order, menu, crop, recap, explore, EQ, stream restore')
  const packs = await page.evaluate(() =>
    window.desktop.packs(['The weather is beautiful today.'], 'tr', 'en'),
  )
  console.log('Pack', packs)
  const text = await page.evaluate(() =>
    window.desktop.translate(
      ['The weather is beautiful today.', '', 'The weather is beautiful today.'],
      'tr',
      'en',
    ),
  )
  assert.equal(text[0], text[2])
  assert.match(text[0], /hava/i)
  await page.locator('button.lyricCard').click()
  await page.locator('select[aria-label="Kaynak dil"]').selectOption('en')
  await page.locator('select[aria-label="Sözlerin dili"]').selectOption('tr')
  await page.locator('.lyrics').getByText(/hava/i).first().waitFor()
  assert.equal(await page.locator('.lyrics').getByText('LRC', { exact: true }).count(), 0)
  await shot('translation')
  await page.keyboard.press('Escape')
  await nav('Gece sürüşü')
  await click('Tümünü indir')
  await nav('Arşiv')
  await page.locator('.vault .quickLink').last().click()
  await page.locator('.jobRow.failed').first().waitFor()
  await shot('downloads')
  await page.locator('.downloadStatus').getByText('Kapat', { exact: true }).waitFor()
  assert.equal(await page.locator('.jobRow.failed').count(), 1)
  assert.equal(await page.locator('.jobRow.done').count(), songs.length - 1)
  await page
    .locator('.jobTabs')
    .getByText(/İndirilemedi/)
    .click()
  assert.equal(await page.locator('.jobRow').count(), 1)
  console.log('PASS simulated download status, successful and failed rows')
  assert.deepEqual(errors, [])
  console.log('PASS device translation', text[0])
} finally {
  await app.close()
  await rm(dir, { recursive: true, force: true })
}
