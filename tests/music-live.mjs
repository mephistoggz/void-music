import { _electron as electron } from 'playwright'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const dir = await mkdtemp(join(tmpdir(), 'void-music-'))
const exe = process.env.VOID_EXE
const app = await electron.launch({
  ...(exe ? { executablePath: exe } : {}),
  args: ['--disable-gpu', ...(exe ? [] : ['.']), '--user-data-dir=' + dir],
})
try {
  const page = await app.firstWindow()
  page.setDefaultTimeout(32000)
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  await page.locator('.hero').waitFor()
  await app.evaluate(({ app, shell }) => {
    globalThis.extra = 0
    app.on('web-contents-created', (_, wc) => wc.setAudioMuted(true))
    app.on('browser-window-created', () => globalThis.extra++)
    shell.openExternal = async () => {
      globalThis.extra++
      throw Error('external navigation')
    }
  })
  const check = async (n) => {
    assert.deepEqual(
      await app.evaluate(({ BrowserWindow }) => [
        BrowserWindow.getAllWindows().length,
        globalThis.extra,
        BrowserWindow.getAllWindows()[0].contentView.children.length,
      ]),
      [1, 0, n],
    )
  }
  const input = page.locator('.search input')
  await input.fill('snowfall Øneheart')
  await input.press('Enter')
  await page.locator('.cloudSong').first().waitFor()
  console.log(
    'public search',
    await page.locator('.cloudSong').count(),
    await page.locator('.searchResults h2').allTextContents(),
  )
  if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'search.png') })
  await check(0)
  await page.locator('.cloudSong').first().click()
  await page.waitForFunction(() =>
    document.querySelector('footer b').textContent.toLowerCase().includes('snowfall'),
  )
  await check(0)
  assert.equal(await page.locator('.musicPane').count(), 0)
  await page.waitForFunction(
    () =>
      Number(document.querySelector('footer .progress input').value) > 1 &&
      JSON.parse(localStorage.getItem('listens') || '[]').length > 0,
    null,
    { timeout: 55000 },
  )
  console.log(
    'Playing',
    await page.locator('footer .info').innerText(),
    await page.locator('footer .progress').innerText(),
  )
  await page.locator('footer .play').click()
  await page.locator('footer .play[aria-label="Çal"]').waitFor()
  await check(0)
  assert.ok((await page.locator('.cloudSong').count()) > 0)
  if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'integrated.png') })
  await page.locator('footer .progress input').press('ArrowRight')
  await page.locator('.wordmark').click()
  await page.getByText('Son dinlenenler', { exact: true }).click()
  await page.locator('.recentPane .track').first().waitFor()
  await check(0)
  await page.locator('.login').click()
  await page.locator('.musicBar').waitFor()
  await page.locator('.musicBar').getByText('accounts.google.com').waitFor()
  console.log('sign-in host reached')
  await check(1)
  await page.getByText('Void’e dön').click()
  await check(0)
  assert.deepEqual(errors, [])
  console.log('PASS single window')
} finally {
  await app.close()
  await rm(dir, { recursive: true, force: true })
}
