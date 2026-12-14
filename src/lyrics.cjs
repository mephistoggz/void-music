const cache = new Map()
async function memo(key, fn) {
  if (cache.has(key)) return cache.get(key)
  const task = fn()
  cache.set(key, task)
  if (cache.size > 80) cache.delete(cache.keys().next().value)
  try {
    const value = await task
    if (!value) cache.delete(key)
    return value
  } catch (e) {
    cache.delete(key)
    throw e
  }
}
const clean = (s) =>
  s
    .replace(/\s*[(\[][^)\]]*[)\]]/g, '')
    .replace(/\s*[-–]\s*(Topic|Official.*|Lyrics.*|Audio|Remaster.*)$/i, '')
    .trim()
const norm = (s) =>
  clean(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}|[^\p{L}\p{N}]/gu, '')
    .replaceAll('ı', 'i')
async function lookup(t) {
  const title = clean(t.title.slice(0, 250)),
    artist = clean(t.artist.slice(0, 200)).split(/,| & | feat\./i)[0]
  if (!title) return ''
  return memo(JSON.stringify([title, artist, Math.round(t.length || 0)]), async () => {
    const q = title.includes(' - ') ? title.replace(' - ', ' ') : [artist, title].join(' ')
    let plain = ''
    for (const params of [{ q }, { track_name: title.split(' - ').at(-1), artist_name: artist }]) {
      try {
        const res = await fetch('https://lrclib.net/api/search?' + new URLSearchParams(params), {
          headers: { 'User-Agent': 'Void Music/1.7.0' },
          signal: AbortSignal.timeout(7000),
        })
        if (!res.ok) continue
        const rows = (await res.json()).filter(
          (x) =>
            x.trackName &&
            x.artistName &&
            norm(title).includes(norm(x.trackName)) &&
            (!artist || norm(x.artistName).includes(norm(artist)) || norm(q).includes(norm(x.artistName))),
        )
        const score = (x) =>
          (norm(x.trackName) === norm(title) ? 0 : 35) +
          (t.length ? Math.abs(x.duration - t.length) : 0) +
          (x.syncedLyrics ? 0 : 18)
        rows.sort((a, b) => score(a) - score(b))
        if (rows[0]?.syncedLyrics) return rows[0].syncedLyrics
        plain ||= rows[0]?.plainLyrics || ''
      } catch {}
    }
    return plain
  })
}
const { franc } = require('franc-min')
const { join } = require('node:path')
const { stat } = require('node:fs/promises')
const registry = require('./models.json')
const { createTranslator } = require('./local-translation.cjs')
const languages = {
  eng: 'en',
  tur: 'tr',
  deu: 'de',
  fra: 'fr',
  spa: 'es',
  ita: 'it',
  por: 'pt',
  rus: 'ru',
  jpn: 'ja',
  kor: 'ko',
  arb: 'ar',
}
function plan(lines, lang, source = '') {
  if (
    !Object.values(languages).includes(lang) ||
    !Array.isArray(lines) ||
    !lines.length ||
    lines.length > 600 ||
    lines.some((l) => typeof l !== 'string' || l.length > 900) ||
    lines.join('').length > 30000
  )
    throw Error('Invalid lyrics')
  const from =
    source ||
    languages[
      franc([...new Set(lines.map((l) => l.trim()))].join(' ').slice(0, 4000), {
        only: Object.keys(languages),
        minLength: 3,
      })
    ] ||
    'en'
  if (!Object.values(languages).includes(from)) throw Error('Unsupported language')
  const route =
    from === lang
      ? []
      : from === 'en' || lang === 'en'
        ? [[from, lang]]
        : [
            [from, 'en'],
            ['en', lang],
          ]
  return {
    from,
    files: route.flatMap(([a, b]) => Object.values(registry.find((p) => p.from === a && p.to === b).files)),
  }
}
const dir = () => join(require('electron').app.getPath('userData'), 'languages')
async function packs(lines, lang, source) {
  const { from, files } = plan(lines, lang, source)
  let bytes = 0
  for (const f of files)
    if ((await stat(join(dir(), f.expectedSha256Hash + '.bin')).catch(() => null))?.size !== f.size)
      bytes += f.size
  return { from, bytes }
}
let engine
async function translate(lines, lang, source) {
  const { from } = plan(lines, lang, source)
  if (from === lang) return lines
  return memo(JSON.stringify([from, lang, lines]), async () => {
    engine ??= createTranslator(
      join(__dirname.replace(/app\.asar([\\/])/, 'app.asar.unpacked$1'), 'translate'),
      dir(),
    )
    const worker = await engine
    try {
      return await worker.translate(lines, from, lang)
    } catch (error) {
      engine = null
      try {
        worker.dispose()
      } catch {}
      throw error
    }
  })
}
module.exports = { lookup, translate, packs, plan }
