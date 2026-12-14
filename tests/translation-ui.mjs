import { _electron as electron } from 'playwright'
import { mkdtemp, rm, cp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const dir = await mkdtemp(join(tmpdir(), 'void-translation-'))
await cp(join(tmpdir(), 'void-languages'), join(dir, 'languages'), { recursive: true })
const exe = process.env.VOID_EXE
const app = await electron.launch({
  ...(exe ? { executablePath: exe } : {}),
  args: ['--disable-gpu', ...(exe ? [] : ['.']), '--user-data-dir=' + dir],
  env: { ...process.env, VOID_TEST_DIR: dir },
})
try {
  app.on('console', (msg) => console.log(msg.text().slice(0, 450)))
  const page = await app.firstWindow()
  await page.locator('.hero').waitFor()
  console.log('starting')
  const value = await page.evaluate(() =>
    Promise.race([
      window.desktop.translate(
        ['The weather is beautiful today.', '', 'The weather is beautiful today.'],
        'tr',
        'en',
      ),
      new Promise((r) => setTimeout(() => r('timeout'), 12000)),
    ]),
  )
  console.log(value)
  assert.match(value[0], /hava/i)
} finally {
  await app.close()
  await rm(dir, { recursive: true, force: true })
}
