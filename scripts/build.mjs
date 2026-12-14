import { build } from 'esbuild'
import { rm, mkdir, copyFile, writeFile } from 'node:fs/promises'

await rm('dist', { recursive: true, force: true })
await mkdir('dist', { recursive: true })
const bundle = async (entry, outfile, platform) => {
  const result = await build({
    entryPoints: ['src/' + entry],
    outfile: 'dist/' + outfile,
    bundle: true,
    platform,
    format: platform === 'node' ? 'cjs' : 'iife',
    target: 'es2023',
    external: ['electron', '*.png'],
    metafile: true,
    minify: platform === 'browser',
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  return Object.keys(result.metafile.inputs)
}
const [main, renderer] = await Promise.all([
  bundle('main.cjs', 'main.cjs', 'node'),
  bundle('App.jsx', 'app.js', 'browser'),
  bundle('preload.cjs', 'preload.cjs', 'node'),
  copyFile('src/index.html', 'dist/index.html'),
])
const licenses = new Set()
for (const file of [...main, ...renderer]) {
  const root = file.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//)?.[1]
  if (root) licenses.add(root)
}
const { readdir, readFile } = await import('node:fs/promises')
const credits = await Promise.all(
  [...licenses].map(async (root) => {
    const pkg = JSON.parse(await readFile(root + '/package.json'))
    const license = (await readdir(root)).find((f) => /^licen[cs]e(\.|$)/i.test(f))
    return [
      pkg.name + ' ' + pkg.version,
      pkg.license,
      license ? await readFile(root + '/' + license, 'utf8') : pkg.author?.name || pkg.author,
    ].join('\n')
  }),
)
await writeFile('dist/third-party.txt', credits.join('\n\n'))
// Optional desktop client registration. User access tokens are never bundled.
const oauth = {}
if (process.env.VOID_SPOTIFY_CLIENT_ID) oauth.spotify = { client_id: process.env.VOID_SPOTIFY_CLIENT_ID }
if (process.env.VOID_GOOGLE_DESKTOP_JSON) {
  const { client_id, client_secret } = JSON.parse(
    await readFile(process.env.VOID_GOOGLE_DESKTOP_JSON, 'utf8'),
  ).installed
  oauth.youtube = { client_id, client_secret }
}
await writeFile('dist/oauth.json', JSON.stringify(oauth))

await import('./translator.mjs')
