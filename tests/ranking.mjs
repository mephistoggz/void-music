import { _electron as electron } from 'playwright'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const dir = await mkdtemp(join(tmpdir(), 'void-ranking-'))
const app = await electron.launch({ args: ['--disable-gpu', '.', '--user-data-dir=' + dir] })
try {
  const page = await app.firstWindow()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.locator('.features').waitFor()
  const artists = ['Ice Nine Kills', 'Bloodywood', 'Bad Omens', 'Lorna Shore', 'Annisokay']
  const likes = []
  for (const name of artists) {
    const data = await page.evaluate((name) => window.desktop.account('youtube', 'publicSearch', name), name)
    const row = data.rows.find((x) => x.artist.toLowerCase() === name.toLowerCase() && x.artistId)
    console.log(name, !!row, data.rows.length)
    if (row) likes.push(row)
  }
  assert.equal(likes.length, 5)
  await page.evaluate((songs) => {
    const history = songs.map((song, i) => ({
      ...song,
      id: 'yt:' + song.id,
      session: 'test-' + i,
      at: Date.now() - i * 86400000,
      s: 240 - 25 * i,
    }))
    localStorage.setItem('listens', JSON.stringify(history))
    localStorage.setItem('history', JSON.stringify(history.map((t) => t.id)))
  }, likes)
  await page.reload()
  await page.locator('.artistRank').first().waitFor()
  await page
    .waitForFunction(
      () =>
        Array.from(document.querySelectorAll('.artistRank small')).every((e) =>
          e.innerText.includes('abone'),
        ),
      null,
      { timeout: 21000 },
    )
    .catch(() => {})
  console.log(
    await page.locator('.artistRank small').allTextContents(),
    await page.locator('.newReleases').innerText(),
  )
  await page.evaluate(() => document.querySelector('.railRight').scrollTo(0, 0))
  await page.waitForTimeout(650)
  if (process.env.SHOTS) {
    await page.screenshot({ path: join(process.env.SHOTS, 'ranking.png') })
    await page.locator('.rankedArtists').screenshot({ path: join(process.env.SHOTS, 'artists.png') })
  }
  assert.equal(await page.locator('.artistRank').count(), 5)
  assert.equal(await page.locator('.eqBlock').count(), 0)
  assert.deepEqual(errors, [])
  console.log('PASS ranked artists')
} finally {
  await app.close()
  await rm(dir, { recursive: true, force: true })
}
