const { groups, reflow, cleanTarget } = require('./lyric-phrases.cjs')
const { createHash } = require('node:crypto')
const { mkdir, readFile, writeFile, rename } = require('node:fs/promises')
const { join } = require('node:path')
const { pathToFileURL } = require('node:url')
const registry = require('./models.json')
const downloading = new Map()
function modelFile(dir, name, checksum) {
  if (downloading.has(checksum)) return downloading.get(checksum)
  const task = (async () => {
    const valid = (b) => createHash('sha256').update(b).digest('hex') === checksum
    const path = join(dir, checksum + '.bin')
    const file = await readFile(path).catch(() => null)
    if (file && valid(file)) return file.buffer.slice(file.byteOffset, file.byteOffset + file.length)
    const res = await fetch('https://firefox-settings-attachments.cdn.mozilla.net/' + name, {
      signal: AbortSignal.timeout(90000),
    })
    if (!res.ok) throw Error('Language pack HTTP ' + res.status)
    const buf = await res.arrayBuffer()
    if (!valid(Buffer.from(buf))) throw Error('Language pack checksum')
    await mkdir(dir, { recursive: true })
    await writeFile(path + '.tmp', new Uint8Array(buf))
    await rename(path + '.tmp', path)
    return buf
  })().finally(() => downloading.delete(checksum))
  downloading.set(checksum, task)
  return task
}
async function createTranslator(root, dir) {
  const { TranslatorBacking, BatchTranslator } = await import(
    pathToFileURL(join(root, 'translator.mjs')).href
  )
  class Local extends TranslatorBacking {
    async loadTranslationModel(pair, options) {
      const buffers = await super.loadTranslationModel(pair, options)
      Object.assign(buffers.config, { 'beam-size': 3, 'skip-cost': false })
      // A lexical shortlist made the translation of the same phrase depend
      // on unrelated lines in its batch. Search the full target vocabulary.
      buffers.shortlist = new ArrayBuffer(0)
      return buffers
    }
    async loadModelRegistery() {
      return registry
    }
    fetch(name, hash) {
      return modelFile(dir, name, hash)
    }
  }
  const pending = new Set()
  const onerror = (err) => {
    for (const reject of pending) reject(err instanceof Error ? err : Error('Local worker unavailable'))
  }
  const backing = new Local({})
  backing.onerror = onerror
  const engine = new BatchTranslator({ workers: 1, batchSize: 8 }, backing)
  engine.onerror = onerror
  function translatePart(text, from, to) {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => fail(Error('Local translation timed out')), 90000)
      const clear = () => {
        clearTimeout(timeout)
        pending.delete(fail)
      }
      const fail = (e) => {
        clear()
        reject(e)
      }
      pending.add(fail)
      engine.translate({ from, to, text, html: false }).then((r) => {
        clear()
        resolve(r)
      }, fail)
    })
  }
  return {
    dispose: () => engine.delete(),
    async translate(lines, from, to) {
      if (from === to) return lines
      const route =
        from === 'en' || to === 'en'
          ? [[from, to]]
          : [
              [from, 'en'],
              ['en', to],
            ]
      for (const [a, b] of route) {
        const pair = registry.find((p) => p.from === a && p.to === b)
        if (!pair) throw Error('Language unsupported')
        await Promise.all(
          Object.values(pair.files).map((f) => modelFile(dir, f.name, f.expectedSha256Hash)),
        ).catch((err) => {
          throw Error('PACK_FAILED: ' + err.message)
        })
      }
      const chunks = groups(lines, from)
      const memo = new Map()
      function line(text) {
        if (!text || !/\p{L}/u.test(text)) return Promise.resolve(text)
        if (!memo.has(text))
          memo.set(
            text,
            (async () => {
              const parts = text.match(/.{1,230}(?:\s|$)|.{1,230}/gu) || []
              const results = await Promise.all(
                parts.map(async (part) => {
                  const r = await translatePart(part.trim(), from, to)
                  if (!r?.target?.text?.trim()) throw Error('Translation incomplete')
                  return cleanTarget(r.target.text, part, to, from)
                }),
              )
              return results.join(' ')
            })(),
          )
        return memo.get(text)
      }
      const result = []
      // Bound the number of outstanding jobs on long tracks.
      for (let i = 0; i < chunks.length; i += 24) {
        const batch = await Promise.all(
          chunks.slice(i, i + 24).map(async (group) => {
            const target = await line(group.join(' '))
            return reflow(target, group) || Promise.all(group.map(line))
          }),
        )
        result.push(...batch.flat())
      }
      return result
    },
  }
}
module.exports = { createTranslator }
