import { _electron as electron } from 'playwright'
import { mkdtemp, rm, cp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const dir = await mkdtemp(join(tmpdir(), 'offline-void-'))
if (process.env.VOID_FIXTURE) await cp(process.env.VOID_FIXTURE, join(dir, 'downloads'), { recursive: true })
const exe = process.env.VOID_EXE
const app = await electron.launch({
  ...(exe ? { executablePath: exe } : {}),
  args: ['--disable-gpu', '--mute-audio', ...(exe ? [] : ['.']), '--user-data-dir=' + dir],
  env: { ...process.env, VOID_TEST_DIR: dir },
})
try {
  const page = await app.firstWindow()
  await page.locator('.hero').waitFor()
  if (!process.env.VOID_FIXTURE) {
    await page.evaluate(() =>
      window.desktop.offline('get', {
        id: 'aqz-KE-bpKQ',
        title: 'Big Buck Bunny',
        artist: 'Blender Foundation',
      }),
    )
    await page.reload()
  }
  await page.context().setOffline(true)
  await page.locator('.rail').getByText('İndirilenler').click()
  await page.locator('.cloudSong').first().click()
  await page.waitForFunction(() => +document.querySelector('footer .progress input').value > 1, null, {
    timeout: 12000,
  })
  assert.ok((await page.locator('footer').innerText()).includes('Big Buck Bunny'))
  console.log('PASS offline playback', await page.locator('footer').innerText())
} finally {
  await app.close()
  await rm(dir, { recursive: true, force: true })
}
