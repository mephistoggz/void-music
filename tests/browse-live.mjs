import { _electron as electron } from 'playwright'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const dir = await mkdtemp(join(tmpdir(), 'void-browse-'))
const app = await electron.launch({ args: ['--disable-gpu', '.', '--user-data-dir=' + dir] })
try {
  const page = await app.firstWindow()
  page.setDefaultTimeout(35000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.locator('.features').waitFor()
  await app.evaluate(({ app, shell }) => {
    globalThis.extra = 0
    app.on('browser-window-created', () => globalThis.extra++)
    shell.openExternal = async () => {
      globalThis.extra++
      throw Error('Unexpected browser')
    }
  })
  const check = async () => {
    assert.deepEqual(
      await app.evaluate(({ BrowserWindow }) => [
        BrowserWindow.getAllWindows().length,
        globalThis.extra,
        BrowserWindow.getAllWindows()[0].contentView.children.length,
      ]),
      [1, 0, 0],
    )
  }
  await page.locator('.railRight h4 button').first().click()
  await page.locator('main .coverGrid button img').first().waitFor()
  await check()
  console.log('Native releases', await page.locator('main .coverGrid button').count())
  await page.locator('main .coverGrid button').first().click()
  await page.locator('main .cloudSong').first().waitFor()
  await check()
  console.log('Album tracks', await page.locator('.cloudSong').count())
  assert.deepEqual(errors, [])
} finally {
  await app.close()
  await rm(dir, { recursive: true, force: true })
}
