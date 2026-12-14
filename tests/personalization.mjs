import { _electron as electron } from 'playwright'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const dir = await mkdtemp(join(tmpdir(), 'void-personal-'))
const app = await electron.launch({ args: ['--disable-gpu', '.', '--user-data-dir=' + dir] })
try {
  const page = await app.firstWindow()
  page.setDefaultTimeout(12000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.locator('.features').waitFor()
  await app.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('stream')
    ipcMain.handle('stream', (e, id) => {
      const track = {
        remote: true,
        id: 'yt:' + id,
        title: 'Test',
        artist: 'Example',
        artistId: 'UC1',
        length: 60,
        ready: true,
        paused: false,
      }
      e.sender.send('music-event', 'progress', { ...track, time: 1 })
    })
    ipcMain.removeHandler('account')
    let connected = false
    ipcMain.handle('account', (_, provider, action) => {
      if (action === 'direct') return (connected = true)
      if (action === 'logout') return (connected = false)
      if (action === 'status') return connected ? 'web' : false
      if (action === 'profile') return { name: 'Test' }
      if (['lists', 'history', 'likes'].includes(action)) return []
      if (action === 'releases')
        return [
          { id: 'X', name: 'General', artist: 'Other' },
          { id: 'Y', name: 'Personal', artist: 'Example' },
        ]
      if (action === 'artistInfo') return { subscribers: '45K', releases: [] }
      if (action === 'publicSearch')
        return { rows: [{ id: 'abcdefghijk', title: 'Test', artist: 'Example' }] }
      if (action === 'suggest') return { rows: [], lists: [] }
      return false
    })
  })
  await page.reload()
  await page.locator('.newReleases button').first().getByText('General').waitFor()
  await page.locator('.login').click()
  await page.locator('.login').waitFor({ state: 'hidden' })
  await page.locator('.search input').fill('Example')
  await page.locator('.search input').press('Enter')
  await page.locator('.cloudSong').click()
  assert.equal(await page.locator('.musicPane').count(), 0)
  await page.locator('.artistRank').first().getByText('Example').waitFor()
  await page.locator('.newReleases button').first().getByText('Personal').waitFor()
  assert.equal(await page.locator('.newReleases button').count(), 1)
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('listens'))[0].s), 1)
  await page.locator('.wordmark').click()
  await page.getByText('Son dinlenenler', { exact: true }).click()
  await page.locator('.recentPane .track').getByText('Test', { exact: true }).waitFor()

  await page.locator('.userMenu button').first().click()
  await page.getByText('Oturumu kapat', { exact: true }).click()
  await page.locator('.newReleases button').first().getByText('General').waitFor()
  assert.deepEqual(errors, [])
  console.log('PASS signed-out, signed-in and playback simulation')
} finally {
  await app.close()
  await rm(dir, { recursive: true, force: true })
}
