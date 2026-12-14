// Release helpers are pinned and verified before use. No executables in git.
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises'
import { join } from 'node:path'
const hashes = {
  'yt-dlp.exe': '4ecf269cf8d492df9a1e5c8b52658a2b531bb18cb7739045229707fa3d8c76b6',
  'yt-dlp_macos': '1f5896e8d8f6a29c97ce1b9831923284cbe852d086a52b9d7286065e5bbed619',
}
await mkdir('tools', { recursive: true })
for (const [name, hash] of Object.entries(hashes)) {
  const file = join('tools', name)
  const valid = (buf) => createHash('sha256').update(buf).digest('hex') === hash
  if (await readFile(file).then(valid, () => false)) continue
  const res = await fetch('https://github.com/yt-dlp/yt-dlp/releases/download/2026.12.12/' + name)
  if (!res.ok) throw Error('Failed to fetch ' + name + ' (' + res.status + ')')
  const buf = Buffer.from(await res.arrayBuffer())
  if (!valid(buf)) throw Error('SHA-256 mismatch for ' + name)
  await writeFile(file + '.tmp', buf, { mode: 0o755 })
  await rename(file + '.tmp', file)
}
