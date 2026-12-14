import { _electron as electron } from 'playwright'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const dir = await mkdtemp(join(tmpdir(), 'void-test-'))
const errors = []
const packaged = process.env.VOID_EXE
const app = await electron.launch({
  ...(packaged ? { executablePath: packaged } : {}),
  args: [
    '--disable-gpu',
    '--disable-backgrounding-occluded-windows',
    ...(packaged ? [] : ['.']),
    '--user-data-dir=' + dir,
  ],
  env: { ...process.env, VOID_TEST_DIR: dir },
  timeout: 25000,
})
try {
  const page = await app.firstWindow({ timeout: 14000 })
  page.setDefaultTimeout(12500)
  page.on('pageerror', (err) => {
    errors.push(err.message)
    console.warn(err.message)
  })
  await page.locator('.hero').waitFor()
  await app.evaluate(({ app }) => app.on('web-contents-created', (_, wc) => wc.setAudioMuted(true)) && true)
  assert.equal(
    await page.evaluate(() => ['choose', 'drop', 'library', 'exportFiles'].some((k) => k in window.desktop)),
    false,
  )
  assert.equal(await page.locator('.rail').getByText('YouTube Music', { exact: true }).count(), 0)
  const search = page.locator('.search input')
  const a = Date.now()
  await search.fill('Duman Senden Daha Güzel')
  await page.locator('.cloudSong').first().waitFor()
  const t = Date.now()
  console.log('Search ms', t - a)
  await page.locator('.cloudSong').first().click()
  await page.locator('.lyricCard span').nth(1).waitFor({ timeout: 28000 })
  await page.waitForFunction(
    () => Number(document.querySelector('footer .progress input').value) > 0.2,
    null,
    { timeout: 33000 },
  )
  console.log('First track + timed lyrics ms', Date.now() - t)
  await page.locator('.lyricCard').click()
  const lines = page.locator('.lyrics button:not(.chip)')
  const count = await lines.count(),
    original = await lines.allTextContents()
  assert.ok(count > 3)
  await page.locator('select[aria-label="Sözlerin dili"]').selectOption('en')
  const install = page.getByRole('button', { name: /Dil paketini indir/ })
  await install
    .waitFor({ timeout: 3500 })
    .then(() => install.click())
    .catch(() => {})
  await page.waitForFunction(
    (old) =>
      [...document.querySelectorAll('.lyrics button:not(.chip)')].some((b, i) => b.textContent !== old[i]),
    original,
    { timeout: 120000 },
  )
  assert.equal(await lines.count(), count)
  console.log('PASS translated lines', count)
  await page.keyboard.press('Escape')
  const next = page.locator('.cloudSong').nth(1)
  const n = Date.now()
  const currentId = await page.evaluate(() => JSON.parse(localStorage.getItem('listens')).at(-1).id)
  await next.click()
  await page.waitForFunction(
    (old) => JSON.parse(localStorage.getItem('listens')).at(-1).id !== old,
    currentId,
    { timeout: 42000 },
  )
  console.log('Next track ms', Date.now() - n)
  await page.locator('footer .play').click()
  await page.locator('.feedTabs').getByText('Sanatçılar').click()
  await search.fill('Duman')
  await page.locator('.coverGrid.artists button').first().waitFor()
  await page.locator('.feedTabs').getByText('Çalma listeleri').click()
  await page.locator('.coverGrid.lists button').first().click()
  await page.locator('main .cloudSong').first().waitFor()
  console.log('Playlist songs', await page.locator('main .cloudSong').count())
  assert.deepEqual(errors, [])
  console.log('PASS native tabs, search, playback, translated lyrics and playlists')
} finally {
  await app.close()
  await rm(dir, { recursive: true, force: true })
}
