const fs = require('node:fs/promises')
const { join } = require('node:path')
const { execFile } = require('node:child_process')
const { promisify } = require('node:util')
const { id } = require('./catalog.cjs')
const run = promisify(execFile)
module.exports = async function createDownloads(dir, bin, tracks) {
  await fs.mkdir(dir, { recursive: true })
  const pending = new Map()
  const done = () => [...tracks.values()].map(({ path, ...entry }) => entry)
  const save = (t) => fs.writeFile(join(dir, t.id + '.json'), JSON.stringify(t), { mode: 0o600 })
  for (const f of await fs.readdir(dir)) {
    if (!/^[-\w]{11}\.json$/.test(f)) continue
    try {
      const row = JSON.parse(await fs.readFile(join(dir, f), 'utf8'))
      if (row.id !== f.slice(0, -5) || !['m4a', 'webm'].includes(row.ext)) continue
      row.path = join(dir, row.id + '.' + row.ext)
      if ((await fs.stat(row.path)).size > 0) tracks.set(row.id, row)
    } catch {}
  }
  async function download(t) {
    const key = id(t.id, 11)
    if (!tracks.has(key)) {
      await run(
        bin,
        [
          '--ignore-config',
          '--no-playlist',
          '--no-cache-dir',
          '--no-progress',
          '--no-warnings',
          '--no-simulate',
          '--abort-on-unavailable-fragments',
          '--retries',
          '2',
          '--socket-timeout',
          '18',
          '-f',
          'bestaudio[ext=m4a]/bestaudio[ext=webm]',
          '-o',
          key + '.%(ext)s',
          '--',
          'https://music.youtube.com/watch?v=' + key,
        ],
        { cwd: dir, windowsHide: true, timeout: 240000 },
      )
      const ext = await fs.access(join(dir, key + '.m4a')).then(
        () => 'm4a',
        () => 'webm',
      )
      const path = join(dir, key + '.' + ext)
      if (!(await fs.stat(path)).size) throw Error('Empty download')
      const entry = {
        id: key,
        title: String(t.title).slice(0, 250),
        artist: String(t.artist).slice(0, 200),
        artistId: t.artistId,
        length: Number(t.length) || 0,
        art: t.art,
        ext,
        path,
        offline: true,
        collections: {},
      }
      tracks.set(key, entry)
    }
    const row = tracks.get(key)
    if (t.list && /^[-\w]{2,200}$/.test(t.list.id))
      row.collections[t.list.id] = { name: String(t.list.name).slice(0, 150), order: t.list.order }
    await save(row)
    return { ...row, path: undefined }
  }
  return async (action, t) => {
    if (action === 'index') return done()
    const key = id(t.id, 11)
    if (pending.has(key)) await pending.get(key)
    if (action === 'remove') {
      const item = tracks.get(key)
      if (item) {
        await fs.rm(item.path, { force: true })
        await fs.rm(join(dir, key + '.json'), { force: true })
        tracks.delete(key)
      }
      return done()
    }
    if (action !== 'get') throw Error('Invalid operation')
    const task = download(t)
    pending.set(key, task)
    try {
      return await task
    } finally {
      pending.delete(key)
    }
  }
}
