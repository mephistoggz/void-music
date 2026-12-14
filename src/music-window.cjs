const { createOutput, mixPlan } = require('./stream-mix.cjs')
const { createEqualizer } = require('./equalizer.cjs')
// Only the Music site runs in this partition. Google sign-in pages have no
// preload, renderer bridge, or page inspection. Authentication stays in Chromium.
const { WebContentsView, session, app } = require('electron')
const fs = require('node:fs/promises')
const { join } = require('node:path')
const origin = 'https://music.youtube.com'
const library = origin + '/library/playlists'
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const allowed = (href) => {
  try {
    return [
      origin,
      'https://accounts.google.com',
      'https://accounts.youtube.com',
      'https://consent.youtube.com',
      'https://consent.google.com',
      'https://www.google.com',
      'https://myaccount.google.com',
    ].includes(new URL(href).origin)
  } catch {
    return false
  }
}
const valid = (v) => typeof v === 'string' && /^[A-Za-z0-9_-]{1,200}$/.test(v)
function destination(kind, value) {
  if (kind === 'artist' && valid(value)) return origin + '/channel/' + value
  if (kind === 'album' && valid(value)) return origin + '/browse/' + value
  if (kind === 'home') return origin + '/'
  if (kind === 'charts') return origin + '/charts'
  if (kind === 'library') return library
  if (kind === 'history') return origin + '/history'
  if (kind === 'likes') return origin + '/playlist?list=LM'
  if (kind === 'playlist' && valid(value)) return origin + '/playlist?list=' + value
  if (kind === 'track' && valid(value) && value.length === 11) return origin + '/watch?v=' + value
  if (kind === 'search' && typeof value === 'string')
    return origin + '/search?' + new URLSearchParams({ q: value.trim().slice(0, 220) })
  if (kind === 'releases') return origin + '/new_releases/albums'
  if (kind === 'switch') return origin + '/account'
  throw Error('Invalid Music destination')
}
// Runs in a separate JS world on music.youtube.com. Read visible catalog
// fields only. Do not inspect account inputs, site state or network messages.
function musicPage() {
  if (location.origin !== 'https://music.youtube.com') return null
  const $ = (s, root = document) => root.querySelector(s)
  const all = (s, root = document) => Array.from(root.querySelectorAll(s))
  const text = (n) => (n?.innerText || n?.textContent || '').trim().slice(0, 250)
  const nav = $('ytmusic-nav-bar')
  const sign = $('a.sign-in-link', nav || document)
  const avatar = $(
    'ytmusic-settings-button img, #avatar-btn img, button[aria-haspopup] #avatar img, #avatar-container img',
    nav || document,
  )
  const src = avatar?.currentSrc || avatar?.src || ''
  const profile =
    avatar && src && !sign
      ? {
          name:
            text(
              $('yt-multi-page-menu-renderer #account-name, ytmusic-account-header-renderer #account-name'),
            ) ||
            avatar.alt ||
            'YouTube Music',
          avatar: /^https:\/\/(?:[a-z0-9-]+\.)+(?:ggpht\.com|googleusercontent\.com|ytimg\.com)\//i.test(src)
            ? src
            : null,
        }
      : null
  const image = (el) => {
    const url = el?.currentSrc || el?.src || ''
    return /^https:\/\/(?:[a-z0-9-]+\.)+(?:ggpht\.com|googleusercontent\.com|ytimg\.com)\//i.test(url)
      ? url
      : null
  }
  const portrait = image($('ytmusic-immersive-header-renderer img,ytmusic-visual-header-renderer img'))
  const subscribers = text($('ytmusic-subscribe-button-renderer'))
    .match(/[0-9][0-9.,\s]*[a-zA-Z]*/)?.[0]
    ?.trim()
  const lists = [],
    songs = [],
    albums = [],
    artists = [],
    releases = []
  const scope =
    $('ytmusic-browse-response:not([hidden]),ytmusic-search-page:not([hidden])') ||
    $('ytmusic-app-layout') ||
    document
  for (const link of all('a[href*="list="]', scope)) {
    const url = new URL(link.href, location.href)
    if (url.origin !== location.origin || url.pathname !== '/playlist') continue
    const id = url.searchParams.get('list')
    const name = text(link)
    if (!name || id === 'LM' || !id || !/^[-\w]+$/.test(id)) continue
    lists.push({ id, name })
  }
  for (const link of all('a[href*="channel/UC"],a[href*="browse/UC"],a[href*="browse/MPRE"]', scope)) {
    const url = new URL(link.href, location.href),
      id = url.pathname.split('/').at(-1)
    const name = text(link)
    if (name && url.origin === location.origin && /^[-\w]+$/.test(id))
      (id.startsWith('UC') ? artists : albums).push({ id, name })
  }
  for (const row of all('ytmusic-responsive-list-item-renderer, ytmusic-two-row-item-renderer', scope)) {
    if (
      location.pathname.startsWith('/new_releases') ||
      location.pathname.startsWith('/channel/') ||
      location.pathname.startsWith('/browse/UC')
    ) {
      const album = $('a[href*="browse/MPRE"]', row)
      const id = album?.pathname.split('/').at(-1)
      const name = text($('.title', row))
      const channel = $('a[href*="channel/UC"],a[href*="browse/UC"]', row)
      const subtitle = text($('.subtitle', row))
      const year = Number(subtitle.match(/\b20\d{2}\b/)?.[0])
      if (id && name)
        releases.push({
          id,
          name,
          art: image($('img', row)),
          subtitle,
          year,
          artist: text(channel),
          artistId: channel?.pathname.split('/').at(-1),
        })
    }
    const trackMeta = text($('.secondary-flex-columns yt-formatted-string,.subtitle', row))
    if (/^(Video|Video klip|Music video|Podcast|Bölüm|Episode)\s*•/i.test(trackMeta)) continue
    if (
      location.pathname === '/search' &&
      !$('a[href*="browse/MPRE"]', row) &&
      !/^((Ş|S)arkı|Song)\s*•/i.test(trackMeta)
    )
      continue
    const link = $('a[href*="watch?"]', row)
    if (!link) continue
    const id = new URL(link.href, location.href).searchParams.get('v')
    const title = text($('.title', row)) || text(link)
    if (!title || !/^[-\w]{11}$/.test(id || '')) continue
    const artist =
      text($('a[href*="channel/"],a[href*="browse/UC"]', row)) ||
      text($('.secondary-flex-columns yt-formatted-string,.subtitle', row))
        .split(' • ')
        .filter((t) => !['Video', 'Song', 'Şarkı'].includes(t))[0] ||
      ''
    const artistId = $('a[href*="channel/UC"],a[href*="browse/UC"]', row)?.pathname.split('/').at(-1)
    songs.push({ id, title, artist, artistId })
  }
  return {
    out: !!sign,
    profile,
    portrait,
    subscribers,
    releases,
    lists,
    songs,
    albums,
    artists,
    loaded: !!$(
      'ytmusic-grid-renderer,ytmusic-playlist-shelf-renderer,ytmusic-shelf-renderer,ytmusic-message-renderer,ytmusic-description-shelf-renderer',
    ),
    signin:
      sign?.origin === 'https://accounts.google.com' && sign.pathname === '/ServiceLogin' ? sign.href : null,
  }
}
const code = '(' + musicPage.toString() + ')()'
async function snapshot(wc) {
  if (wc.isDestroyed() || !wc.getURL().startsWith(origin + '/')) return null
  return wc.executeJavaScriptInIsolatedWorld(109, [{ code }]).catch(() => null)
}
const channelPicker = 'https://www.youtube.com/channel_switcher'
function loginRoute(href) {
  try {
    const u = new URL(href)
    return (
      u.origin === 'https://www.youtube.com' &&
      [
        '/channel_switcher',
        '/signin',
        '/signin_passive',
        '/account',
        '/select_site',
        '/logout_redirect',
        '/oops',
        '/',
      ].includes(u.pathname)
    )
  } catch {
    return false
  }
}
function setup(wc, auth = false) {
  wc.setWindowOpenHandler(() => ({ action: 'deny' }))
  for (const event of ['will-navigate', 'will-redirect'])
    wc.on(event, (e, url) => {
      if (!allowed(url) && !(auth && loginRoute(url))) {
        e.preventDefault()
        if (auth) wc.emit('void-navigation-blocked')
      }
    })
}
// Only act on the Music player's existing media element. Do not transfer
// media URLs, credentials or service-specific player state to the renderer.
function transport(action, value, makeEQ, output) {
  if (location.origin !== 'https://music.youtube.com') return null
  const bar = document.querySelector('ytmusic-player-bar')
  const media = document.querySelector('video,audio')
  if (!media) return null
  const title = bar?.querySelector('.title')?.textContent.trim()
  const ad = !!document.querySelector('.ad-showing')
  if (ad) {
    media.muted = true
    media.dataset.voidSilent = '1'
    const skip = [
      ...document.querySelectorAll('.ytp-skip-ad-button,.ytp-ad-skip-button,.ytp-ad-skip-button-modern'),
    ].find(
      (b) =>
        !b.disabled &&
        b.getAttribute('aria-disabled') !== 'true' &&
        b.checkVisibility({ visibilityProperty: true, opacityProperty: true }),
    )
    if (skip) skip.click()
    else if (
      media.readyState >= 2 &&
      Number.isFinite(media.duration) &&
      media.duration > 0 &&
      media.currentTime < media.duration - 0.1
    ) {
      try {
        if (!media.seeking) media.currentTime = media.duration
        if (media.dataset.voidSilent === '1' && media.playbackRate === 1) {
          media.playbackRate = 8
          media.dataset.voidFast = '1'
        }
      } catch {}
    }
  } else if (media.dataset.voidSilent) {
    if (media.dataset.voidFast) {
      media.playbackRate = 1
      delete media.dataset.voidFast
    }
    delete media.dataset.voidSilent
    media.muted = false
  }
  const graphs = (globalThis.voidOutputs ??= new WeakMap())
  let graph = graphs.get(media)
  if (action === 'output' && !ad && media.readyState >= 2 && !graph) {
    graph = output(media, makeEQ, value)
    graphs.set(media, graph)
  }
  if (action === 'volume') graph?.setVolume(value)
  if (action === 'eq') graph?.equalize(value)
  if (action === 'mix') graph?.mix(value)
  if (action === 'cue' && !ad && media.readyState >= 2) {
    media.pause()
    if (media.currentTime > 0.025) media.currentTime = 0
  }
  if (action === 'pause') media.pause()
  if (action === 'play') media.play().catch(() => {})
  if (action === 'seek' && !ad && Number.isFinite(media.duration))
    media.currentTime = Math.min(media.duration, value)
  if (action === 'toggle') {
    if (media.paused) media.play().catch(() => {})
    else media.pause()
  }
  const artistLink = bar?.querySelector('a[href*="channel/UC"],a[href*="browse/UC"]')
  const currentId = new URL(location.href).searchParams.get('v')
  const button = bar?.querySelector('ytmusic-like-button-renderer #button-shape-like button')
  const liked = button?.getAttribute('aria-pressed')
  if (
    action === 'rate' &&
    currentId === value.id &&
    !ad &&
    button &&
    ['true', 'false'].includes(liked) &&
    value.like !== (liked === 'true')
  )
    button.click()
  const artist =
    artistLink?.textContent.trim() || bar?.querySelector('.byline a,.subtitle a')?.textContent.trim()
  const artistId = artistLink?.pathname.split('/').at(-1)
  return {
    configured: !!graph,
    liked: liked == null ? null : liked === 'true',
    title: title?.slice(0, 250),
    artist: artist?.slice(0, 200),
    artistId,
    currentId,
    ad,
    paused: media.paused,
    time: media.currentTime,
    length: Number.isFinite(media.duration) ? media.duration : 0,
    ready: media.readyState >= 2,
    ended: media.ended,
    error:
      !!media.error ||
      !!document.querySelector('.ytp-error-content-wrap,ytmusic-player-error-message-renderer'),
  }
}
function makeSession(parent, notify) {
  const ses = session.fromPartition('persist:void-music')
  ses.webRequest.onBeforeRequest(
    {
      urls: [
        '*://*.doubleclick.net/*',
        '*://*.googlesyndication.com/*',
        '*://*.googleadservices.com/*',
        '*://*.youtube.com/pagead/*',
        '*://*.youtube.com/api/stats/ads*',
        '*://*.youtube.com/ptracking*',
        '*://*.youtube.com/get_midroll_info*',
      ],
    },
    (_, done) => done({ cancel: true }),
  )
  ses.setPermissionRequestHandler((_w, _p, cb) => cb(false))
  ses.setPermissionCheckHandler(() => false)
  ses.on('will-download', (e) => e.preventDefault())
  const prefs = {
    session: ses,
    sandbox: true,
    nodeIntegration: false,
    contextIsolation: true,
    webSecurity: true,
    backgroundThrottling: false,
    autoplayPolicy: 'document-user-activation-required',
  }
  const marker = join(app.getPath('userData'), 'music-linked')
  const readers = new Set()
  let streaming = false,
    monitor,
    active = null,
    login = null,
    connected = false,
    epoch = 0,
    searchView
  const init = fs.access(marker).then(
    () => {
      connected = true
    },
    () => {},
  )
  const ready = async () => {
    await init
    return connected
  }
  async function remember(value) {
    if (value) await fs.writeFile(marker, '1', { mode: 0o600 })
    else await fs.rm(marker, { force: true })
    connected = value
  }
  function close(refresh = true) {
    resetMix()
    if (!active) return
    const view = active
    clearInterval(monitor)
    active = null
    const win = parent()
    if (!streaming && win && !win.isDestroyed()) win.contentView.removeChildView(view)
    streaming = false
    if (!view.webContents.isDestroyed()) view.webContents.close()
    if (refresh && connected && !login) notify('refresh')
  }
  function bounds(box) {
    const win = parent()
    if (streaming || !active || !win || win.isDestroyed()) return
    if (!box) {
      active.setVisible(false)
      return
    }
    const [w, h] = win.getContentSize()
    const x = Math.max(0, Math.round(box.x)),
      y = Math.max(50, Math.round(box.y))
    const width = Math.min(w - x, Math.round(box.width)),
      height = Math.min(h - y, Math.round(box.height))
    if ([x, y, width, height].every(Number.isFinite) && width > 10 && height > 10) {
      active.setBounds({ x, y, width, height })
      active.setVisible(isLoginOrigin(active.webContents.getURL()))
    }
  }
  function isLoginOrigin(href) {
    return (
      (allowed(href) && new URL(href).origin !== origin) ||
      (loginRoute(href) && new URL(href).pathname !== '/')
    )
  }
  let restartLogin
  function loginView(switching) {
    close(false)
    const view = (active = new WebContentsView({ webPreferences: prefs }))
    const wc = view.webContents
    setup(wc, true)
    view.setVisible(false)
    parent().contentView.addChildView(view)
    notify('open', switching ? 'channel' : 'login')
    const changed = () => {
      if (active !== view || wc.isDestroyed()) return
      const href = wc.getURL()
      view.setVisible(isLoginOrigin(href))
      if (allowed(href) || loginRoute(href)) notify('location', new URL(href).hostname)
      if (loginRoute(href) && new URL(href).pathname === '/') wc.loadURL(library).catch(() => {})
    }
    wc.on('void-navigation-blocked', () => {
      if (active === view) notify('failed')
    })
    wc.on('did-navigate', changed)
    wc.on('did-navigate-in-page', changed)
    wc.on('render-process-gone', () => {
      if (active === view) notify('failed')
    })
    wc.on('did-finish-load', changed)
    wc.on('did-fail-load', (_, code, _desc, _url, frame) => {
      if (frame && code !== -3 && view === active) notify('failed')
    })
    wc.loadURL(switching ? channelPicker : library).catch(() => {})
  }
  async function control(wc, action, value = 0) {
    if (wc.isDestroyed() || !wc.getURL().startsWith(origin + '/')) return null
    const args =
      JSON.stringify([action, value]) +
      (action === 'output' ? ',' + createEqualizer.toString() + ',' + createOutput.toString() : '')
    return wc
      .executeJavaScriptInIsolatedWorld(109, [{ code: '(' + transport.toString() + ')(...' + args + ')' }])
      .catch(() => null)
  }
  let volume = 0.7,
    playEpoch = 0,
    latestId
  let bands = [0, 0, 0, 0, 0],
    queued,
    standby,
    outgoing
  const initialMute = new WeakMap()
  const silence = (wc) => {
    if (!initialMute.has(wc)) initialMute.set(wc, wc.isAudioMuted())
    wc.setAudioMuted(true)
  }
  function discard(deck) {
    if (!deck) return
    clearTimeout(deck.timer)
    const wc = deck.view.webContents
    if (!wc.isDestroyed()) {
      wc.setAudioMuted(true)
      wc.close()
    }
  }
  function resetMix() {
    queued = null
    discard(standby)
    discard(outgoing)
    standby = outgoing = null
  }
  function prepareNext(data) {
    const plan = queued && mixPlan(data, queued.seconds)
    if (!plan || outgoing || !active || data.currentId !== latestId) return
    if (!standby) {
      const view = new WebContentsView({
        webPreferences: { ...prefs, autoplayPolicy: 'no-user-gesture-required' },
      })
      const wc = view.webContents
      silence(wc)
      setup(wc)
      view.setBounds({ x: 0, y: 0, width: 1200, height: 800 })
      attachPlayer(view)
      const deck = (standby = { view, id: queued.id })
      wc.loadURL(destination('track', deck.id)).catch(() => {
        if (standby === deck) resetMix()
      })
      return
    }
    const deck = standby
    if (deck.busy || deck.view.webContents.isDestroyed()) return
    deck.busy = true
    const wc = deck.view.webContents
    const previous = active
    ;(async () => {
      const state = await control(wc, deck.starting ? 'status' : 'cue')
      if (standby !== deck || active !== previous || !state?.ready || state.ad || state.currentId !== deck.id)
        return
      if (!state.configured) {
        const output = await control(wc, 'output', { volume, eq: bands, cue: true })
        if (standby !== deck || !output?.configured) return
      }
      if (!plan.begin) return
      if (!deck.starting || state.paused) {
        deck.starting = true
        await control(wc, 'play')
        return
      }
      if (state.time <= 0) return
      const live = await control(previous.webContents, 'status')
      if (standby !== deck || active !== previous || !live || live.currentId !== latestId) return
      const remaining = mixPlan(live, queued.seconds)
      if (!remaining?.begin) return
      const options = queued
      standby = queued = null
      const duration = Math.min(remaining.left, state.length ? state.length / 3 : remaining.left)
      const mix = { seconds: duration, smart: options.smart }
      outgoing = { view: previous }
      outgoing.timer = setTimeout(
        () => {
          discard(outgoing)
          outgoing = null
        },
        duration * 1000 + 40,
      )
      const from = latestId
      play(deck.id, volume, 0, deck.view)
      control(previous.webContents, 'mix', { ...mix, target: 0 })
      control(wc, 'mix', { ...mix, target: 1 })
      wc.setAudioMuted(initialMute.get(wc))
      notify('mixed', { from, to: deck.id, smart: mix.smart })
    })()
      .catch(() => {
        if (standby === deck) resetMix()
      })
      .finally(() => {
        deck.busy = false
      })
  }
  // Prepare only the Music homepage, never enqueue a song or create history.
  function warm() {
    if (active || login || !parent() || parent().isDestroyed()) return
    const view = (active = new WebContentsView({
      webPreferences: { ...prefs, autoplayPolicy: 'no-user-gesture-required' },
    }))
    streaming = true
    setup(view.webContents)
    view.setBounds({ x: 0, y: 0, width: 1200, height: 800 })
    attachPlayer(view)
    const wc = view.webContents
    wc.loadURL(origin + '/').catch(() => {
      if (active === view && !latestId) close(false)
    })
  }
  function attachPlayer(view) {
    const wc = view.webContents
    silence(wc)
    wc.on('did-start-navigation', (_e, _url, inPlace, main) => {
      if (main && !inPlace && !wc.isDestroyed()) silence(wc)
    })
    wc.once('render-process-gone', () => {
      if (active === view) {
        close(false)
        if (latestId) notify('streamFailed', latestId)
      }
    })
    wc.on('dom-ready', () => {
      if (wc.isDestroyed() || !wc.getURL().startsWith(origin + '/')) return
      wc.executeJavaScript(
        `(()=>{
        if(location.origin!=='https://music.youtube.com')return
        const original=window.fetch
        window.fetch=async function(...args){
          const response=await original.apply(this,args)
          if(!response.ok||!response.url.startsWith('https://music.youtube.com/youtubei/v1/player?'))return response
          try{
            const data=await response.clone().json()
            if(!data.adPlacements&&!data.playerAds&&!data.adSlots)return response
            delete data.adPlacements
            delete data.playerAds
            delete data.adSlots
            return new Response(JSON.stringify(data),{status:response.status,headers:response.headers})
          }catch{return response}
        }
      })()`,
      ).catch(() => {})
      wc.executeJavaScriptInIsolatedWorld(109, [
        {
          code: `(()=>{
        if(location.origin!=='https://music.youtube.com')return
        const silence=()=>{
            const el=document.querySelector('video')
            if(!el)return
            if(el.closest('.ad-showing')){el.muted=true;el.dataset.voidSilent='1'}
            else if(el.dataset.voidFast){el.playbackRate=1;delete el.dataset.voidFast}
          }
        document.addEventListener('play',silence,true)
        new MutationObserver(silence).observe(document,{subtree:true,attributes:true,attributeFilter:['class']})
      })()`,
        },
      ]).catch(() => {})
    })
  }
  function play(id, requestedVolume, offset, prepared, recovering = false) {
    if (!prepared) resetMix()
    let resumeAt = Number.isFinite(offset) && offset > 0 ? offset : 0
    const url = destination('track', id) + (resumeAt ? '&t=' + Math.floor(resumeAt) + 's' : '')
    const reuse =
      streaming &&
      active &&
      !active.webContents.isDestroyed() &&
      active.webContents.getURL().startsWith(origin + '/')
    if (!reuse) close(false)
    clearInterval(monitor)
    const token = ++playEpoch
    streaming = true
    volume = Math.min(1, Math.max(0, Number(requestedVolume) || 0))
    const view = (active =
      prepared ||
      (reuse
        ? active
        : new WebContentsView({ webPreferences: { ...prefs, autoplayPolicy: 'no-user-gesture-required' } })))
    const wc = view.webContents
    if (!prepared) silence(wc)
    if (!reuse && !prepared) {
      setup(wc)
      view.setBounds({ x: 0, y: 0, width: 1200, height: 800 })
      attachPlayer(view)
    }
    latestId = id
    let navigating = !prepared && !!reuse,
      retries = 0
    const started = Date.now()
    let retried = false,
      unavailableSince = 0,
      stalled = 0,
      lastGood = 0
    let ready = !!prepared,
      loading = false,
      attempted = false
    const reconnect = () => {
      // Re-arm only after substantial forward progress. Never loop on the
      // same unavailable timestamp or replay from the beginning.
      if (
        !ready ||
        !lastGood ||
        (recovering && lastGood < offset + 20) ||
        token !== playEpoch ||
        active !== view
      )
        return fail()
      const pendingMix = queued
      close(false)
      play(id, volume, lastGood, null, true)
      queued = pendingMix
    }
    const fail = () => {
      if (token !== playEpoch || active !== view) return
      close(false)
      notify('streamFailed', id)
    }
    const load = () => {
      if (token !== playEpoch || active !== view) return
      navigating = false
      wc.loadURL(url).catch((err) => {
        if (err.code !== 'ERR_ABORTED') fail()
      })
    }
    if (!prepared && reuse && new URL(wc.getURL()).searchParams.get('v') !== id) {
      wc.executeJavaScript(
        `(()=>{
        if(location.origin!=='https://music.youtube.com')return false
        const endpoint={watchEndpoint:{videoId:${JSON.stringify(id)}},commandMetadata:{webCommandMetadata:{url:'/watch?v=${id}',webPageType:'WEB_PAGE_TYPE_WATCH',rootVe:3832}}}
        document.querySelector('video')?.pause()
        document.querySelector('ytmusic-app').dispatchEvent(new CustomEvent('yt-navigate',{bubbles:true,composed:true,detail:{endpoint}}))
        return true
      })()`,
      )
        .then((ok) => {
          if (!ok) load()
        })
        .catch(load)
    } else if (!prepared) load()
    monitor = setInterval(async () => {
      if (token !== playEpoch || active !== view || wc.isDestroyed() || loading) return
      loading = true
      const data = await control(wc, 'status')
      loading = false
      if (token !== playEpoch || active !== view) return
      if (!ready && Date.now() - started > 25000) return fail()
      if (!ready && !retried && Date.now() - started > 9000 && !data?.ad) {
        retried = true
        load()
        return
      }
      if (navigating && !ready && Date.now() - started > 3500 && (!data || data.currentId !== id)) {
        load()
        return
      }
      if (!data) return
      if (!ready && (data.currentId !== id || (navigating && (Date.now() - started < 550 || data.time > 4))))
        return

      if (!ready && data.paused && ++retries % 8 === 0) attempted = false
      // A paused track is not buffering. A stalled MediaSource may still
      // report HAVE_CURRENT_DATA indefinitely, with no progress in its clock.
      if (data.ad || data.ended || !ready || data.currentId !== id) {
        stalled = unavailableSince = 0
      } else if (data.error && !data.ready) {
        unavailableSince ||= Date.now()
        if (Date.now() - unavailableSince > 1500) return reconnect()
      } else if (data.paused) {
        stalled = unavailableSince = 0
      } else if (!data.ready || (lastGood > 0 && Math.abs(data.time - lastGood) < 0.001)) {
        stalled ||= Date.now()
        if (lastGood && Math.abs(data.time - lastGood) > 3 && Date.now() - stalled > 6500) {
          const fallback = lastGood
          await control(wc, 'seek', fallback)
          if (active === view && token === playEpoch) notify('seekFallback', id)
          stalled = Date.now()
          lastGood = 0
          return
        }
        if (Date.now() - stalled > 10000) return reconnect()
        return
      } else {
        stalled = unavailableSince = 0
        lastGood = data.time
      }
      if ((!data.ad && data.ended) || (ready && !data.ad && data.currentId && data.currentId !== id)) {
        clearInterval(monitor)
        resetMix()
        silence(wc)
        control(wc, 'pause')
        notify('ended', id)
        return
      }
      if (!data.ready) return
      if (!ready && data.paused && !attempted) {
        attempted = true
        await control(wc, 'play')
        return
      }
      if (data.ad) return
      if (resumeAt > 0) {
        if (data.length && resumeAt < data.length - 0.5 && Math.abs(data.time - resumeAt) > 0.8)
          await control(wc, 'seek', resumeAt)
        if (token !== playEpoch || active !== view || wc.isDestroyed()) return
        resumeAt = 0
        return
      }
      if (!data.configured) {
        silence(wc)
        const state = await control(wc, 'output', { volume, eq: bands, cue: false })
        if (token !== playEpoch || active !== view || !state?.configured || state.currentId !== id) return
      }
      if (!data.paused) {
        if (!ready) await control(wc, 'mix', { target: 1, seconds: 0.05, smart: false })
        if (token !== playEpoch || active !== view || wc.isDestroyed()) return
        ready = true
        lastGood = data.time
        if (wc.isAudioMuted() && !initialMute.get(wc)) wc.setAudioMuted(false)
        prepareNext(data)
      }
      notify('progress', { ...data, id: 'yt:' + id, remote: true })
    }, 260)
    return true
  }
  async function rate(id, like) {
    if (!streaming || !active || !connected || !valid(id) || typeof like !== 'boolean')
      throw Error('No active Music session')
    const wc = active.webContents
    const before = await control(wc, 'rate', { id, like })
    if (!before || before.currentId !== id || before.ad) throw Error('Track changed')
    await delay(1200)
    const status = await control(wc, 'status')
    if (!status || status.currentId !== id || status.liked !== like) throw Error('Music like not confirmed')
    return true
  }
  function command(action, box) {
    if (action === 'close') {
      close(false)
      return
    }
    if (!active) return
    if (streaming) {
      if (action === 'nextMix') {
        if (
          !box ||
          box.from !== latestId ||
          !/^[a-zA-Z0-9_-]{11}$/.test(box.id) ||
          box.id === latestId ||
          !Number.isFinite(box.seconds) ||
          box.seconds <= 0
        ) {
          discard(standby)
          standby = queued = null
          return
        }
        if (standby?.id !== box.id) {
          discard(standby)
          standby = null
        }
        queued = { id: box.id, seconds: Math.min(12, box.seconds), smart: !!box.smart }
        return
      }
      if (['pause', 'seek', 'toggle'].includes(action)) {
        discard(standby)
        standby = null
        if (outgoing) {
          discard(outgoing)
          outgoing = null
          control(active.webContents, 'mix', { target: 1, seconds: 0.15, smart: false })
        }
      }
      if (
        action === 'eq' &&
        Array.isArray(box) &&
        box.length === 5 &&
        box.every((v) => Number.isFinite(v) && Math.abs(v) <= 12)
      ) {
        bands = box
        for (const deck of [standby, outgoing]) if (deck) control(deck.view.webContents, 'eq', box)
        return control(active.webContents, 'eq', box)
      }
      if (!['play', 'pause', 'toggle', 'volume', 'seek'].includes(action)) return
      if (action === 'volume') volume = Math.max(0, Math.min(1, Number(box) || 0))
      if (action === 'volume')
        for (const deck of [standby, outgoing]) if (deck) control(deck.view.webContents, 'volume', volume)
      return control(active.webContents, action, action === 'volume' ? volume : Math.max(0, Number(box) || 0))
    }
    if (action === 'bounds') {
      bounds(box)
      return
    }
    const wc = active.webContents
    if (action === 'back' && wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack()
    if (action === 'continue' && login) restartLogin?.(true)
    if (action === 'reload') {
      if (restartLogin) restartLogin()
      else wc.reload()
    }
  }
  async function connect(switching = false) {
    await init
    if (login) return login
    loginView(switching)
    const view = active,
      wc = view.webContents
    let jumped = switching,
      started = Date.now(),
      lastCheck = 0,
      failed = false
    const bounded = (task, ms) => Promise.race([task.catch(() => null), delay(ms).then(() => null)])
    restartLogin = (verify = false) => {
      started = Date.now()
      jumped = switching && !verify
      failed = false
      wc.loadURL(switching && !verify ? channelPicker : library).catch(() => notify('failed'))
    }
    login = (async () => {
      while (active === view && !wc.isDestroyed()) {
        const href = wc.getURL()
        const external = isLoginOrigin(href)
        if (external) {
          jumped = true
          started = Date.now()
        } else if (Date.now() - started > 25000) {
          if (!failed) {
            notify('failed')
            failed = true
          }
        } else if (href.startsWith(origin + '/')) {
          const state = await bounded(snapshot(wc), 1800)
          if (active !== view || wc.isDestroyed()) break
          let verified = !!state?.profile
          if (
            !verified &&
            !state?.signin &&
            Date.now() - lastCheck > 3200 &&
            wc.getURL().startsWith(origin + '/')
          ) {
            lastCheck = Date.now()
            const result = await bounded(
              wc.executeJavaScript(`(async()=>{
             if(location.origin!=='https://music.youtube.com')return null
             const manager=document.querySelector('ytmusic-app')?.networkManager
             if(!manager)return null
             return manager.fetch('account/account_menu',{})
            })()`),
              3000,
            )
            if (result)
              try {
                verified = !!require('./catalog.cjs').profile(result).name
              } catch {}
          }
          if (active !== view || wc.isDestroyed()) break
          if (verified && wc.getURL().startsWith(origin + '/')) {
            epoch++
            for (const reader of readers) dispose(reader)
            client = null
            await remember(true)
            if (active !== view) break
            close(false)
            notify('signedIn')
            return true
          }
          if (!jumped && state?.signin) {
            jumped = true
            wc.loadURL(state.signin).catch(() => {})
          }
        }
        await delay(500)
      }
      return false
    })()
    try {
      return await login
    } finally {
      login = null
      restartLogin = null
    }
  }
  function dispose(view) {
    if (!view) return
    readers.delete(view)
    if (!view.webContents.isDestroyed()) view.webContents.close()
  }
  async function scan(kind, value, browse = false) {
    const url = destination(kind === 'suggest' ? 'search' : kind, value),
      generation = epoch
    if (kind === 'search') dispose(searchView)
    const view = new WebContentsView({ webPreferences: prefs })
    if (kind === 'search') searchView = view
    readers.add(view)
    const wc = view.webContents
    setup(wc)
    wc.setAudioMuted(true)
    view.setBounds({ x: 0, y: 0, width: 1280, height: 1400 })
    const end = Date.now() + 24000
    const isQuery = kind === 'search' || kind === 'suggest'
    const key = kind === 'library' ? 'lists' : 'songs'
    let page,
      unchanged = 0,
      initial,
      filterTime
    const rows = new Map()
    try {
      wc.loadURL(url).catch(() => {})
      while (Date.now() < end && !wc.isDestroyed() && epoch === generation) {
        await delay(400)
        page = await snapshot(wc)
        if (!page) continue
        if (!isQuery && !browse && page.out && Date.now() > end - 21000) {
          await remember(false)
          throw Error('Music session expired')
        }
        if (kind === 'releases' && page.releases.length && page.releases[0].art)
          return { rows: page.releases }
        if (
          kind === 'artist' &&
          browse === 'info' &&
          page.portrait &&
          page.subscribers &&
          page.releases.length
        )
          return { portrait: page.portrait, subscribers: page.subscribers, releases: page.releases }
        if (isQuery && page.loaded && !initial) {
          initial = page
          const selected = await wc
            .executeJavaScriptInIsolatedWorld(109, [
              {
                code: `(()=>{
           if(location.origin!=='https://music.youtube.com'||location.pathname!=='/search')return false
           const chip=Array.from(document.querySelectorAll('ytmusic-chip-cloud-chip-renderer')).find(el=>['Şarkılar','Songs'].includes(el.innerText.trim()))
           if(!chip)return false
           chip.click()
           return true
         })()`,
              },
            ])
            .catch(() => false)
          if (selected) {
            filterTime = Date.now()
            continue
          }
        }
        if (filterTime && Date.now() - filterTime < 900) continue
        const before = rows.size
        for (const item of page[key]) rows.set(item.id, item)
        if ((isQuery || (browse && kind === 'artist')) && rows.size && before === rows.size) break
        if (page.loaded || rows.size) {
          unchanged = before === rows.size ? unchanged + 1 : 0
          if ((unchanged >= 4 && (isQuery || browse || page.profile)) || rows.size >= 2000) break
          if (!isQuery)
            await wc
              .executeJavaScriptInIsolatedWorld(109, [
                {
                  code: "if(location.origin==='https://music.youtube.com') window.scrollTo(0,document.body.scrollHeight)",
                },
              ])
              .catch(() => {})
        }
      }
      if (epoch !== generation || wc.isDestroyed() || !page) throw Error('Music page unavailable')
      if (!isQuery && !browse && !page.profile) throw Error('Music profile unavailable')
      if (!rows.size && !page.loaded && kind !== 'library') throw Error('Music content unavailable')
      const unique = (arr) => [...new Map(arr.map((t) => [t.id, t])).values()]
      return {
        releases: page.releases,
        profile: page.profile,
        portrait: page.portrait,
        subscribers: page.subscribers,
        rows: [...rows.values()],
        lists: unique(initial?.lists || page.lists),
        albums: unique([...(initial?.albums || []), ...page.albums]),
        artists: unique([...(initial?.artists || []), ...page.artists]),
      }
    } finally {
      if (searchView === view) searchView = null
      dispose(view)
    }
  }
  let client
  async function service() {
    if (!client || client.webContents.isDestroyed()) {
      client = new WebContentsView({ webPreferences: prefs })
      setup(client.webContents)
      readers.add(client)
      client.webContents.setAudioMuted(true)
      client.webContents.loadURL(origin + '/').catch(() => {})
    }
    const wc = client.webContents
    for (let n = 0; n < 80 && !wc.isDestroyed(); n++) {
      if (
        wc.getURL().startsWith(origin + '/') &&
        (await wc
          .executeJavaScript(
            "location.origin==='https://music.youtube.com'&&!!document.querySelector('ytmusic-app')?.networkManager",
          )
          .catch(() => false))
      )
        return wc
      await delay(125)
    }
    if (!wc.isDestroyed()) wc.close()
    throw Error('Music unavailable')
  }
  async function request(path, body = {}) {
    if (!(await ready())) throw Error('Music session expired')
    const wc = await service()
    // Call the site's client only on Music. Nothing from the account session is copied to Void.
    const args = JSON.stringify([path, body])
    const result = await wc.executeJavaScript(`(async()=>{
       if(location.origin!=='https://music.youtube.com')return null
       const manager=document.querySelector('ytmusic-app').networkManager
       manager.cache?.clear?.()
       try{return await Promise.race([manager.fetch(...${args}),new Promise(r=>setTimeout(()=>r(null),18000))])}catch{return null}
    })()`)
    if (!result || result.error) throw Error('Music request failed')
    return result
  }
  async function profile() {
    try {
      return require('./catalog.cjs').profile(await request('account/account_menu'))
    } catch {}
    const wc = await service()
    const data = await wc.executeJavaScriptInIsolatedWorld(109, [
      {
        code: `(async()=>{
       if(location.origin!=='https://music.youtube.com')return null
       document.querySelector('ytmusic-settings-button button,#avatar-btn')?.click()
       for(let i=0;i<18;i++){
         await new Promise(r=>setTimeout(r,130))
         const name=document.querySelector('#account-name,ytmusic-account-header-renderer .account-name,yt-active-account-header-renderer #account-name')?.textContent?.trim()
         const img=document.querySelector('#account-photo img,#avatar img,ytmusic-settings-button img,#avatar-btn img')
         if(name&&img)return {name,avatar:img.currentSrc||img.src}
       }
    })()`,
      },
    ])
    if (
      data?.name &&
      /^https:\/\/(?:[a-z0-9-]+\.)+(?:ggpht\.com|googleusercontent\.com|ytimg\.com)\//i.test(data.avatar)
    )
      return data
    return (await scan('library')).profile
  }
  async function logout() {
    await init
    epoch++
    close(false)
    notify('loggedOut')
    for (const v of readers) dispose(v)
    await ses.clearData()
    await ses.clearAuthCache()
    await remember(false)
  }
  return { warm, request, profile, ready, connect, logout, scan, play, rate, command, close }
}
module.exports = { makeSession, destination, allowed, musicPage, loginRoute }
