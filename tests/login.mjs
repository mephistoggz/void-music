import { _electron as electron } from 'playwright'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const dir = await mkdtemp(join(tmpdir(), 'void-login-test-'))
const app = await electron.launch({
  args: ['--disable-gpu', '.', '--user-data-dir=' + dir],
  env: { ...process.env, VOID_TEST_DIR: dir },
})
try {
  const page = await app.firstWindow()
  page.setDefaultTimeout(32000)
  await page.locator('.login').click()
  await page.locator('.musicBar').getByText('accounts.google.com').waitFor()
  assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length), 1)
  await page.getByText('Void’e dön').click()
  await page.locator('.login:enabled').waitFor()
  console.log('PASS embedded Google login and cancel')
} finally {
  await app.close()
  await rm(dir, { recursive: true, force: true })
}
