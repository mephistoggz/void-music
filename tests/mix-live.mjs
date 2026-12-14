import { _electron as electron } from 'playwright'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const dir = await mkdtemp(join(tmpdir(), 'void-mix-live-'))
const exe = process.env.VOID_EXE
const app = await electron.launch({
  ...(exe ? { executablePath: exe } : {}),
  args: [
    '--mute-audio',
    '--disable-backgrounding-occluded-windows',
    ...(exe ? [] : ['.']),
    '--user-data-dir=' + dir,
  ],
  env: { ...process.env, VOID_TEST_DIR: dir },
})
try {
  const page = await app.firstWindow()
  await page.locator('.hero').waitFor()
  app.on('console', (m) => {
    if (m.text().startsWith('TEST')) console.log(m.text().slice(0, 90))
  })
  await app.evaluate(({ app }) => {
    app.on('render-process-gone', (_, wc, d) => console.log('TEST crash', d.reason))
  })
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].hide())
  await page.evaluate(() =>
    localStorage.setItem(
      'settings',
      JSON.stringify({
        volume: 0.15,
        eq: [0, 0, 0, 0, 0],
        smart: true,
        fade: 6,
        autoLyrics: false,
        lang: 'tr',
      }),
    ),
  )
  await page.reload()
  await page.evaluate(() => {
    window.events = []
    window.desktop.onMusic((a, v) => window.events.push([a, v]))
  })
  const search = page.locator('.search input')
  await search.fill(process.env.MIX_QUERY || 'snowfall Øneheart')
  await search.press('Enter')
  await page.locator('.cloudSong').nth(1).waitFor()
  await page
    .locator('.cloudSong')
    .nth(Number(process.env.MIX_INDEX || 0))
    .click()
  await page.waitForFunction(() => window.events.some(([a, v]) => a === 'progress' && v.time > 1), null, {
    timeout: 35000,
  })
  console.log(
    'Playing',
    await page.evaluate(() => window.events.at(-1)),
    await page.locator('footer b').first().innerText(),
  )
  const monitor = setInterval(async () => {
    try {
      const value = await page.evaluate(() => window.events.at(-1))
      console.log(value[0], value[1]?.time, value[1]?.ready)
    } catch {}
  }, 10000)
  monitor.unref()
  if (process.env.TEST_SEEK)
    await page.evaluate(() =>
      window.desktop.musicPane('seek', window.events.filter(([a]) => a === 'progress').at(-1)[1].length - 14),
    )
  await page.waitForFunction(() => window.events.some(([a]) => a === 'mixed'), null, {
    timeout: process.env.TEST_SEEK ? 35000 : 220000,
  })
  clearInterval(monitor)
  await page.waitForTimeout(7000)
  console.log(
    await page.evaluate(() => window.events.filter(([a]) => a === 'mixed')),
    await page.locator('footer .progress').innerText(),
  )
  assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length), 1)
} catch (e) {
  console.log(
    await (await app.firstWindow()).evaluate(() => window.events?.slice(-4)),
    await (await app.firstWindow()).evaluate(() => window.events?.at(-1)),
  )
  throw e
} finally {
  await app.close()
  await rm(dir, { recursive: true, force: true })
}
