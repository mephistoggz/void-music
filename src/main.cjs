const { app, BrowserWindow, protocol, ipcMain, session, Menu } = require('electron')
const { join } = require('node:path')
const fs = require('node:fs/promises')
const { createReadStream } = require('node:fs')
const { Readable } = require('node:stream')
const { pathToFileURL } = require('node:url')
const { types, extension, byteRange } = require('./library.mjs')
const catalog = require('./catalog.cjs')
const lyrics = require('./lyrics.cjs')
app.setName('Void Music')
// Reuse an existing Electron profile, but respect explicitly isolated runs.
const previousProfile = join(app.getPath('appData'), 'Void Desktop')
if (
  !app.commandLine.hasSwitch('user-data-dir') &&
  !process.env.VOID_TEST_DIR &&
  require('node:fs').existsSync(previousProfile)
) {
  app.setPath('userData', previousProfile)
  app.setPath('sessionData', previousProfile)
}
if (!app.isPackaged && process.env.VOID_TEST_DIR) app.setPath('userData', process.env.VOID_TEST_DIR)
const root = app.getPath('userData')
const html = join(__dirname, 'index.html')
const tracks = new Map()
let music
let window,
  busy = false
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'voidmedia',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      corsEnabled: true,
    },
  },
])

async function media(req) {
  const url = new URL(req.url)
  const id = url.pathname.slice(1)
  const track = tracks.get(id)
  if (!track) return new Response(null, { status: 404 })
  try {
    if (url.hostname !== 'audio') return new Response(null, { status: 404 })
    const { size } = await fs.stat(track.path)
    const header = req.headers.get('range')
    const range = byteRange(header, size)
    if (!range || !size)
      return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } })
    const { start, end } = range
    const headers = {
      'Content-Type': types[extension(track.path)],
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
      'Access-Control-Allow-Origin': '*',
    }
    if (header) headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + size
    const stream = req.method === 'HEAD' ? null : Readable.toWeb(createReadStream(track.path, range))
    return new Response(stream, { status: header ? 206 : 200, headers })
  } catch {
    return new Response(null, { status: 404 })
  }
}

function handle(name, fn, exclusive = false) {
  ipcMain.handle(name, async (event, ...args) => {
    if (event.senderFrame?.url !== pathToFileURL(html).href || event.sender !== window.webContents)
      throw Error('Access denied')
    if (!exclusive) return fn(...args)
    if (busy) throw Error('Busy')
    busy = true
    try {
      return await fn(...args)
    } finally {
      busy = false
    }
  })
}
function openWindow() {
  window = new BrowserWindow({
    width: 1280,
    height: 824,
    minWidth: 900,
    minHeight: 620,
    backgroundColor: '#090b0d',
    titleBarStyle: 'hidden',
    trafficLightPosition: { x: 16, y: 11 },
    titleBarOverlay:
      process.platform === 'win32' ? { color: '#0c1013', symbolColor: '#cccdd2', height: 34 } : false,
    webPreferences: {
      backgroundThrottling: false,
      preload: join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  })
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event) => event.preventDefault())
  window.on('close', () => music.close(false))
  window.webContents.on('did-start-loading', () => music.close(false))
  window.loadFile(html)
}
app.whenReady().then(async () => {
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false))
  protocol.handle('voidmedia', media)
  const bin = join(
    app.isPackaged ? process.resourcesPath : join(__dirname, '..', 'tools'),
    process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp_macos',
  )
  handle('offline', await require('./offline.cjs')(join(root, 'downloads'), bin, tracks))
  music = require('./music-window.cjs').makeSession(
    () => window,
    (event, value) => {
      if (window && !window.isDestroyed()) window.webContents.send('music-event', event, value)
    },
  )
  handle('music-pane', (action, box) => music.command(action, box))

  const account = require('./accounts.cjs')
  handle('account', async (provider, action, value) => {
    if (provider === 'spotify' && action === 'public')
      return require('./spotify-public.cjs').loadSpotify(value)
    if (provider !== 'youtube') return account(provider, action, value)
    if (action === 'direct') return music.connect()
    if (action === 'switchChannel') return music.connect(true)
    if (action === 'logout') {
      await music.logout()
      return account('youtube', 'logout')
    }
    if (action === 'status') return (await music.ready()) ? 'web' : false
    if (action === 'publicSearch') {
      music.warm()
      return catalog.search(value)
    }
    if (action === 'suggest') {
      const [songs, lists] = await Promise.all([
        catalog.search(value),
        catalog.search({ query: value, type: 'lists' }).catch(() => ({ lists: [] })),
      ])
      return { ...songs, lists: lists.lists }
    }
    if (action === 'releases') return (await catalog.publicPage('FEmusic_new_releases_albums')).albums
    if (action === 'artistInfo') {
      const { portrait, subscribers, releases } = await catalog.publicPage(catalog.id(value))
      return { portrait, subscribers, releases }
    }
    if (action === 'items' || action === 'collection') music.warm()
    if (action === 'collection')
      return catalog.publicPage((value.kind === 'playlist' ? 'VL' : '') + catalog.id(value.id))
    if (!(await music.ready())) throw Error('Music session expired')
    if (action === 'profile') return music.profile()
    if (action === 'items') return catalog.page(music.request, 'VL' + catalog.id(value))
    if (action === 'sample')
      return catalog
        .parse(await music.request('browse', { browseId: 'VL' + catalog.id(value) }))
        .rows.slice(0, 45)
    const library = {
      lists: ['FEmusic_liked_playlists', 'lists'],
      history: ['FEmusic_history', 'rows'],
      likes: ['VLLM', 'rows'],
      artists: ['FEmusic_library_corpus_track_artists', 'artists'],
      albums: ['FEmusic_liked_albums', 'albums'],
      songs: ['FEmusic_liked_videos', 'rows'],
    }
    if (Object.hasOwn(library, action)) {
      const [browseId, key] = library[action]
      try {
        const entries = (await catalog.page(music.request, browseId))[key]
        return action === 'lists' ? entries.filter((v) => !['LM', 'SE', 'LL', 'WL'].includes(v.id)) : entries
      } catch (err) {
        if (['likes', 'history', 'lists'].includes(action))
          return (await music.scan(action === 'lists' ? 'library' : action)).rows
        throw err
      }
    }
    return catalog.write(music.request, action, value)
  })
  let previous
  handle('mini', (mini) => {
    if (window.isFullScreen()) return false
    if (mini) {
      previous = window.getBounds()
      if (window.isMaximized()) window.unmaximize()
      window.setMinimumSize(460, 120)
      window.setSize(510, 120)
      window.setAlwaysOnTop(true)
    } else {
      window.setAlwaysOnTop(false)
      window.setMinimumSize(900, 620)
      if (previous) window.setBounds(previous)
    }
    return true
  })
  handle('stream', (id, volume, offset) => music.play(id, volume, offset))
  handle('lyrics', lyrics.lookup)
  handle('packs', lyrics.packs)
  handle('translate', lyrics.translate)
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null)
  openWindow()
  if (app.dock)
    app.dock.setMenu(
      Menu.buildFromTemplate([
        { label: 'Önceki / Previous', click: () => control('back') },
        { label: 'Çal • Duraklat / Play • Pause', click: () => control('play') },
        { label: 'Sonraki / Next', click: () => control('next') },
      ]),
    )
  function control(action) {
    if (window && !window.isDestroyed()) window.webContents.send('transport', action)
  }
  app.on('activate', () => {
    if (!BrowserWindow.getAllWindows().length) openWindow()
  })
})
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
