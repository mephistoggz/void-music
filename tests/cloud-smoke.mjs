import { _electron as electron } from 'playwright'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const dir = await mkdtemp(join(tmpdir(), 'void-cloud-'))
const exe = process.env.VOID_EXE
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
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(20000)
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].hide())
  await page.locator('.hero').waitFor()
  await app.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('account')
    const song = { title: 'Blue hour', artist: 'Mira', id: '01234567890', item: 'set-1', art: null }
    const state = (globalThis.state = {
      calls: [],
      linked: true,
      fail: false,
      lists: ['Gece sürüşü', 'Sessiz saatler', 'Kayıp kasetler', 'Kıyı', 'Gün batımı', 'Yörünge'].map(
        (name, i) => ({
          name,
          id: 'PL' + i,
          art: null,
        }),
      ),
    })
    ipcMain.handle('account', async (_, p, a, v) => {
      state.calls.push([a, v, p])
      if (p === 'spotify') return a === 'public' ? { name: 'Import 01', rows: [song] } : true
      if (a === 'status') return state.linked ? 'web' : false
      if (a === 'switchChannel') {
        state.channel = true
        return true
      }
      if (a === 'direct') return (state.linked = true)
      if (a === 'logout') return (state.linked = false)
      if (a === 'profile') return { name: state.channel ? 'Deniz' : 'Mira', avatar: null }
      if (a === 'lists') return state.lists
      if (['likes', 'history', 'songs'].includes(a)) return [song]
      if (['artists', 'albums'].includes(a))
        return [
          {
            id: 'UC123',
            name: a === 'artists' ? 'Mira' : 'Twilight',
            art: null,
            kind: a === 'artists' ? 'artist' : 'album',
          },
        ]
      if (a === 'items') {
        if (v === 'PL0') await new Promise((r) => setTimeout(r, 400))
        return { rows: [{ ...song, title: v }], removal: v === 'PL1' ? 'unsave' : 'delete' }
      }
      if (a === 'delete' || a === 'unsave') {
        if (state.fail) throw Error('failure')
        state.lists = state.lists.filter((l) => l.id !== v.playlist)
        return true
      }
      if (a === 'create') {
        const l = { id: 'PL' + state.calls.length, name: v.name, added: v.videos?.length }
        state.lists.unshift(l)
        return l
      }
      if (a === 'publicSearch' || a === 'suggest') return { rows: [song], lists: [] }
      if (a === 'releases')
        return [
          { id: 'MPRE1', name: 'First Light', subtitle: 'Single · Mira', art: null },
          { id: 'MPRE2', name: 'After Hours', subtitle: 'EP · Echo', art: null },
        ]
      return true
    })
  })
  const click = (label) => page.getByText(label, { exact: true }).first().click()
  const nav = (label) => page.locator('.rail').getByText(label, { exact: true }).click()
  const shot = async (name) => {
    if (process.env.SHOTS)
      await page.screenshot({ path: join(process.env.SHOTS, name + '.png'), scale: 'css' })
  }
  await page.evaluate(() => {
    localStorage.setItem('recentLists', '["PL0"]')
    localStorage.setItem(
      'listens',
      JSON.stringify(
        Array.from({ length: 12 }, (_, i) => ({
          id: 'yt:01234567890',
          at: Date.now() - i * 3600000,
          title: 'Blue hour',
          artist: 'Mira',
          s: i * 83,
          art: null,
        })),
      ),
    )
  })
  await page.reload()
  await page.locator('.sideList').first().waitFor()
  await shot('home')
  for (const [tab, selector] of [
    ['Listelerim', '.coverGrid.lists'],
    ['Sanatçılar', '.coverGrid.artists'],
    ['Albümler', '.coverGrid.albums'],
    ['Şarkılar', '.cloudSong'],
  ]) {
    await page.locator('.feedTabs').getByText(tab, { exact: true }).click()
    await page.locator(selector).first().waitFor()
  }
  await nav('Arşiv')
  await shot('archive')
  await page.locator('.userMenu button').first().click()
  await click('Profili görüntüle')
  await page.locator('.profileTop h1').getByText('Mira').waitFor()
  await nav('Keşfet')
  await shot('moods')
  await nav('Dinleme özeti')
  await click('Özetini izle')
  await page.waitForTimeout(1200)
  await shot('story')
  await page.keyboard.press('Escape')
  await nav('Gece sürüşü')
  await nav('Sessiz saatler')
  await page.waitForTimeout(650)
  assert.equal(await page.locator('.cloudSong b').innerText(), 'PL1')
  await click('Arşivden kaldır')
  await click('Vazgeç')
  assert.equal(await app.evaluate(() => globalThis.state.calls.some(([a]) => a === 'unsave')), false)
  await click('Arşivden kaldır')
  await page.locator('.erase').click()
  await page.locator('.vault').waitFor()
  await nav('Gece sürüşü')
  await click('Listeyi sil')
  await app.evaluate(() => (globalThis.state.fail = true))
  await click('Kalıcı olarak sil')
  await page
    .locator('.toast')
    .getByText(/tamamlanamadı/)
    .waitFor()
  assert.equal(await page.locator('.sideList').count(), 5)
  await app.evaluate(() => (globalThis.state.fail = false))
  await click('Kalıcı olarak sil')
  await page.locator('.vault').waitFor()
  await nav('Yeni liste')
  await page.locator('.editor .text').fill('Yaz')
  await page.locator('.editor input[type=file]').setInputFiles('assets/icon.png')
  await click('Uygula')
  assert.equal(await page.locator('.publishCover').count(), 0)
  await click('Oluştur')
  await page.locator('.listHead h1').getByText('Yaz').waitFor()
  const saved = await app.evaluate(() => globalThis.state.lists[0].id)
  const local = () => page.evaluate((id) => localStorage.getItem('cover:' + id), saved)
  assert.ok((await local()).startsWith('data:image/jpeg;base64,'))
  await page.locator('.rail .sideList').getByText('Yaz', { exact: true }).click({ button: 'right' })
  await click('Kapağı değiştir')
  await page.locator('.editor input[type=file]').setInputFiles('assets/icon.png')
  await click('Uygula')
  await click('Kaydet')
  assert.ok(await local())
  assert.equal(
    await app.evaluate(() => globalThis.state.calls.some(([a, v]) => a.startsWith('cover') || v?.cover)),
    false,
  )
  assert.equal(await app.evaluate(() => globalThis.state.calls.filter(([a]) => a === 'create').length), 1)
  console.log('PASS local-only cover with synchronized playlist')
  await nav('Arşiv')
  await click('Spotify’dan aktar')
  await page.locator('form input').first().fill('https://open.spotify.com/playlist/TEST')
  await click('Bağlantıyı içe aktar')
  await click('YouTube’da eşleştir')
  await click('YouTube Music’e aktar')
  await page.locator('.sideList').getByText('Import 01').waitFor()
  assert.ok(
    await app.evaluate(() =>
      globalThis.state.calls.some(([a, v]) => a === 'create' && v.videos?.[0] === '01234567890'),
    ),
  )
  await nav('Ayarlar')
  await click('Ekolayzer')
  await page.locator('select[aria-label="EQ"]').selectOption('Vocal')
  await click('Sıfırla')
  assert.equal(await page.locator('select[aria-label="EQ"]').inputValue(), 'Flat')
  await page.keyboard.press('Escape')
  await page.locator('.userMenu button').first().click()
  await click('Kanal seç')
  await page.locator('.userMenu button').first().click()
  await page.getByText('Deniz', { exact: true }).first().waitFor()
  assert.equal(
    await app.evaluate(() => globalThis.state.calls.some(([a, , p]) => a === 'logout' && p === 'youtube')),
    false,
  )
  await click('Oturumu kapat')
  await page.locator('.login').waitFor()
  assert.deepEqual(errors, [])
  console.log('PASS cloud, archive, story, playlist races, deletion, Spotify and logout')
} finally {
  await app.close()
  await rm(dir, { recursive: true, force: true })
}
