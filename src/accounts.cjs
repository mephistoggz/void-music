const { app, safeStorage, shell, dialog } = require('electron')
const { createServer } = require('node:http')
const { randomBytes, createHash } = require('node:crypto')
const fs = require('node:fs/promises')
const { join } = require('node:path')
const providers = {
  youtube: {
    auth: 'https://accounts.google.com/o/oauth2/v2/auth',
    token: 'https://oauth2.googleapis.com/token',
    scope: 'https://www.googleapis.com/auth/youtube.force-ssl',
    api: 'https://www.googleapis.com/youtube/v3/',
  },
  spotify: {
    auth: 'https://accounts.spotify.com/authorize',
    token: 'https://accounts.spotify.com/api/token',
    scope: 'playlist-read-private user-library-read',
    api: 'https://api.spotify.com/v1/',
  },
}
function authorize(provider, service, params) {
  return new Promise((resolve, reject) => {
    const state = randomBytes(32).toString('base64url')
    const verifier = randomBytes(48).toString('base64url')
    const server = createServer((req, res) => {
      let url
      try {
        url = new URL(req.url, 'http://127.0.0.1')
      } catch {
        res.writeHead(400)
        res.end()
        return
      }
      if (url.pathname !== '/callback' || url.searchParams.get('state') !== state) {
        res.writeHead(400)
        res.end()
        return
      }
      res.setHeader('Content-Type', 'text/plain; charset=utf-8')
      res.end('Void Music penceresine dönebilirsin. You may return to Void Music.')
      const code = url.searchParams.get('code')
      if (!code) finish(new Error('Cancelled'))
      else
        finish(null, {
          code,
          code_verifier: verifier,
          redirect_uri: params.redirect_uri,
          grant_type: 'authorization_code',
        })
    })
    const timeout = setTimeout(() => finish(new Error('Timed out')), 180000)
    function finish(error, data) {
      clearTimeout(timeout)
      server.close()
      error ? reject(error) : resolve(data)
    }
    server.once('error', finish)
    server.listen(provider === 'spotify' ? 43821 : 0, '127.0.0.1', () => {
      params.redirect_uri = 'http://127.0.0.1:' + server.address().port + '/callback'
      const query = new URLSearchParams({
        ...params,
        state,
        response_type: 'code',
        scope: service.scope,
        code_challenge_method: 'S256',
        code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      })
      if (provider === 'youtube') {
        query.set('access_type', 'offline')
        query.set('prompt', 'select_account consent')
      }
      shell.openExternal(service.auth + '?' + query).catch(finish)
    })
  })
}
async function request(url, options) {
  const res = await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(20000) })
  if (!res.ok) throw Error('HTTP ' + res.status)
  return res.status === 204 ? true : res.json()
}
let spotifySession
const pending = new Map()
module.exports = function account(provider, action, id) {
  if (!Object.hasOwn(providers, provider)) return Promise.reject(Error('Invalid provider'))
  const next = (pending.get(provider) || Promise.resolve()).then(() => execute(provider, action, id))
  pending.set(
    provider,
    next.then(
      () => {},
      () => {},
    ),
  )
  return next
}
async function execute(provider, action, id) {
  if (!Object.hasOwn(providers, provider)) throw Error('Invalid provider')
  const service = providers[provider],
    path = join(app.getPath('userData'), provider + '.bin')
  const config = join(app.getPath('userData'), provider + '-client.bin')
  const spotify = provider === 'spotify'
  const read = async (path) => {
    try {
      return JSON.parse(safeStorage.decryptString(await fs.readFile(path)))
    } catch {
      return {}
    }
  }
  const write = async (path, value) => {
    if (!safeStorage.isEncryptionAvailable()) throw Error('Secure storage unavailable')
    await fs.writeFile(path + '.tmp', safeStorage.encryptString(JSON.stringify(value)), { mode: 0o600 })
    await fs.rename(path + '.tmp', path)
  }
  if (action === 'logout') {
    if (spotify) spotifySession = undefined
    await fs.rm(path, { force: true })
    return false
  }

  let client = await read(config)
  if (!client.client_id) {
    try {
      const built = JSON.parse(await fs.readFile(join(__dirname, 'oauth.json'), 'utf8'))
      client = built[provider] || {}
    } catch {}
  }
  let saved = spotify ? spotifySession || {} : await read(path)
  if (action === 'status') return !!saved.token
  if (action === 'configured') return !!client.client_id
  if (action === 'configure') {
    if (provider === 'youtube') {
      const result = await dialog.showOpenDialog({
        properties: ['openFile'],
        filters: [{ name: 'Google Desktop OAuth JSON', extensions: ['json'] }],
      })
      if (result.canceled) return false
      const conf = JSON.parse(await fs.readFile(result.filePaths[0], 'utf8')).installed
      if (!conf?.client_id?.endsWith('.apps.googleusercontent.com')) throw Error('Google Desktop JSON')
      client = { client_id: conf.client_id, client_secret: conf.client_secret }
    } else {
      if (!/^[a-zA-Z0-9]{20,80}$/.test(id)) throw Error('Client ID')
      client = { client_id: id }
    }

    await write(config, client)
    return true
  }
  if (action === 'connect') saved = { ...client }
  else if (!saved.token) throw Error('Connect first')
  if (!saved.client_id) throw Error('No OAuth client configured')
  const save = () => (spotify ? (spotifySession = saved) : write(path, saved))
  if (action === 'connect' || Date.now() > saved.until) {
    const data =
      action === 'connect'
        ? await authorize(provider, service, { client_id: saved.client_id })
        : { grant_type: 'refresh_token', refresh_token: saved.refresh }
    const body = new URLSearchParams({ ...data, client_id: saved.client_id })
    if (saved.client_secret) body.set('client_secret', saved.client_secret)
    const result = await request(service.token, { method: 'POST', body })
    saved.token = result.access_token
    saved.refresh = result.refresh_token || saved.refresh
    saved.until = Date.now() + 1000 * (result.expires_in - 60)
    await save()
  }
  if (action === 'connect') return true
  if (provider === 'youtube' && ['search', 'chart'].includes(action)) {
    const chart = action === 'chart'
    if (chart && !/^[A-Z]{2}$/.test(id)) throw Error('Region')
    const params = new URLSearchParams({
      part: 'snippet',
      maxResults: 50,
      ...(chart
        ? { chart: 'mostPopular', videoCategoryId: 10, regionCode: id }
        : { q: String(id).slice(0, 220), type: 'video', videoCategoryId: 10 }),
    })
    const data = await request(service.api + (chart ? 'videos' : 'search') + '?' + params, {
      headers: { Authorization: 'Bearer ' + saved.token },
    })
    return data.items.map((item) => ({
      id: chart ? item.id : item.id.videoId,
      title: item.snippet.title,
      artist: item.snippet.channelTitle,
    }))
  }
  if (provider === 'youtube' && !['lists', 'items'].includes(action)) {
    return require('./youtube.cjs')(action, id, (route, options) =>
      request(service.api + route, {
        ...options,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + saved.token },
      }),
    )
  }
  if (!['lists', 'items'].includes(action)) throw Error('Invalid request')
  const lists = action === 'lists',
    yt = provider === 'youtube'
  if (!lists && !/^[a-zA-Z0-9_-]{1,160}$/.test(id)) throw Error('Playlist ID')
  const likes = id === 'likes'
  const route = yt
    ? lists
      ? 'playlists'
      : likes
        ? 'videos'
        : 'playlistItems'
    : lists
      ? 'me/playlists'
      : likes
        ? 'me/tracks'
        : 'playlists/' + id + '/items'
  const params = new URLSearchParams(
    yt
      ? {
          part: 'snippet',
          maxResults: 50,
          ...(lists ? { mine: true } : likes ? { myRating: 'like' } : { playlistId: id }),
        }
      : { limit: 50 },
  )
  const rows = []
  let owner
  if (spotify && lists) {
    owner = (await request(service.api + 'me', { headers: { Authorization: 'Bearer ' + saved.token } })).id
  }
  for (let page = 0; page < 500; page++) {
    const data = await request(service.api + route + '?' + params, {
      headers: { Authorization: 'Bearer ' + saved.token },
    })
    for (const entry of data.items || []) {
      if (!entry) continue
      if (lists) {
        if (spotify && entry.owner?.id !== owner) continue
        rows.push({ id: entry.id, name: yt ? entry.snippet.title : entry.name })
        continue
      }
      if (yt) {
        const artist = entry.snippet.videoOwnerChannelTitle || entry.snippet.channelTitle || ''
        rows.push({
          id: likes ? entry.id : entry.snippet.resourceId.videoId,
          item: likes ? null : entry.id,
          title: entry.snippet.title,
          artist: artist.replace(/ - Topic$/, ''),
        })
      } else {
        const track = entry.item || entry.track
        if (track?.name) rows.push({ title: track.name, artist: track.artists?.[0]?.name || '' })
      }
    }
    if (yt && data.nextPageToken) params.set('pageToken', data.nextPageToken)
    else if (!yt && data.next && data.items?.length) params.set('offset', String((page + 1) * 50))
    else break
  }
  return rows
}
