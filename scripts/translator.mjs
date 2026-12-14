import { readFile, cp, mkdir, copyFile, writeFile } from 'node:fs/promises'
const pkg = 'node_modules/@browsermt/bergamot-translator'
await mkdir('dist/translate', { recursive: true })
await copyFile(pkg + '/translator.js', 'dist/translate/translator.mjs')
await cp(pkg + '/worker', 'dist/translate/worker', { recursive: true })
await writeFile('dist/translate/worker/package.json', '{"type":"commonjs"}')
// Convert Windows drive letters, spaces, Unicode and # signs as file URLs.
const path = 'dist/translate/worker/translator-worker.js'
const worker = await readFile(path, 'utf8')
await writeFile(
  path,
  worker
    .replace('readFile(url.pathname)', 'readFile(url)')
    .replace('new URL(`file://${__filename}`)', "require('node:url').pathToFileURL(__filename)"),
)
