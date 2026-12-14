import { createHash } from 'node:crypto'
import { readdir, lstat } from 'node:fs/promises'
import { extname, join, basename } from 'node:path'

export const types = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  flac: 'audio/flac',
  ogg: 'audio/ogg',
  opus: 'audio/ogg',
  m4a: 'audio/mp4',
  webm: 'audio/webm',
  aac: 'audio/aac',
}
export const extension = (file) => extname(file).slice(1).toLowerCase()
export const keyFor = (file) => createHash('sha256').update(file).digest('hex')
export const labelFor = (file) => basename(file, extname(file))
export async function* filesIn(paths) {
  for (const file of paths) {
    const info = await lstat(file).catch(() => null)
    if (!info || info.isSymbolicLink()) continue
    if (info.isDirectory()) {
      const names = await readdir(file).catch(() => [])
      yield* filesIn(names.filter((n) => !n.startsWith('.')).map((n) => join(file, n)))
    } else if (info.isFile() && Object.hasOwn(types, extension(file))) yield file
  }
}

export function byteRange(header, size) {
  if (!header) return { start: 0, end: size - 1 }
  const m = /^bytes=(\d*)-(\d*)$/.exec(header)
  if (!m || (!m[1] && !m[2])) return null
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]))
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1
  return start <= end && start < size ? { start, end } : null
}

export function musicURL(query) {
  const url = new URL('https://music.youtube.com/')
  if (typeof query === 'string' && query.trim()) {
    url.pathname = '/search'
    url.searchParams.set('q', query.trim().slice(0, 250))
  }
  return url.href
}
