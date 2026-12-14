const origin = 'https://music.youtube.com'
const filters = {
  songs: 'EgWKAQIIAWoMEA4QChADEAQQCRAF',
  artists: 'EgWKAQIgAWoMEA4QChADEAQQCRAF',
  lists: 'EgWKAQIoAWoMEA4QChADEAQQCRAF',
}
const id = (v, n) => {
  if (typeof v !== 'string' || !/^[-_A-Za-z0-9]{1,200}$/.test(v) || (n && v.length !== n))
    throw Error('Invalid id')
  return v
}
function* find(tree, key) {
  if (!tree || typeof tree !== 'object') return
  if (tree[key]) yield tree[key]
  for (const child of Object.values(tree)) yield* find(child, key)
}
const first = (o, k) => find(o, k).next().value
const runs = (o) => o?.runs || []
const text = (o) =>
  o?.simpleText ||
  runs(o)
    .map((r) => r.text)
    .join('')
const browse = (r) => r?.navigationEndpoint?.browseEndpoint?.browseId
function art(o) {
  let url = first(o, 'thumbnails')?.at(-1)?.url
  if (!/^https:\/\/(?:[a-z0-9-]+\.)+(?:ggpht\.com|googleusercontent\.com|ytimg\.com)\//i.test(url))
    return null
  return url.replace(/=w\d+-h\d+(?=-|$)/, '=w640-h640')
}
function parse(tree) {
  const rows = [],
    lists = [],
    artists = [],
    albums = []
  const heading = first(tree, 'musicResponsiveHeaderRenderer')
  const albumArtist = runs(heading?.straplineTextOne)[0]
  const albumArt = art(heading?.thumbnail)
  const scope = first(tree, 'musicPlaylistShelfRenderer') || tree
  for (const r of [
    ...find(scope, 'musicResponsiveListItemRenderer'),
    ...find(scope, 'musicTwoRowItemRenderer'),
  ]) {
    const cols = r.flexColumns?.map((c) => c.musicResponsiveListItemFlexColumnRenderer?.text) || [
      r.title,
      r.subtitle,
    ]
    const name = text(cols[0]),
      meta = cols.slice(1).flatMap(runs),
      subtitle = text(cols[1])
    const link = browse(r) || browse(runs(cols[0])[0])
    if (!name) continue
    const artistRun = meta.find((r) => browse(r)?.startsWith('UC')) || (!subtitle ? albumArtist : null),
      artistId = browse(artistRun)
    const artist =
      artistRun?.text ||
      subtitle.split(' • ').filter((t) => !/^(Song|Şarkı|Single|Albüm|Album|EP|Video|\d{4})$/i.test(t))[0] ||
      ''
    const picture = art(r.thumbnail || r.thumbnailRenderer)
    const data = {
      name,
      art: picture,
      subtitle,
      artist,
      artistId,
      year: Number(subtitle.match(/\b20\d{2}\b/)?.[0]),
    }
    if (link?.startsWith('VL')) lists.push({ ...data, id: link.slice(2), kind: 'playlist' })
    else if (link?.startsWith('UC')) artists.push({ ...data, id: link, kind: 'artist' })
    else if (link?.startsWith('MPRE')) albums.push({ ...data, id: link, kind: 'album' })
    else {
      const video =
        r.playlistItemData?.videoId || first(r.overlay || r.navigationEndpoint, 'watchEndpoint')?.videoId
      if (
        !video ||
        !/^[-\w]{11}$/.test(video) ||
        /^(Video|Video klip|Music video|Podcast|Episode|Bölüm)\s*•/i.test(subtitle) ||
        (albumArtist && r.playlistItemData ? /UGC|PODCAST/ : /OMV|UGC|PODCAST/).test(
          first(r.overlay || r.navigationEndpoint, 'musicVideoType') || '',
        )
      )
        continue
      const duration =
        meta.find((t) => /^\d+:\d\d$/.test(t.text))?.text ||
        text(r.fixedColumns?.[0]?.musicResponsiveListItemFixedColumnRenderer?.text)
      rows.push({
        id: video,
        title: name,
        artist,
        artistId,
        art: picture || albumArt,
        album: meta.find((t) => browse(t)?.startsWith('MPRE'))?.text,
        item: r.playlistItemData?.playlistSetVideoId,
        length: /^\d+:\d\d$/.test(duration) ? duration.split(':').reduce((a, v) => a * 60 + Number(v), 0) : 0,
      })
    }
  }
  const header =
    first(tree, 'musicImmersiveHeaderRenderer') || first(tree, 'musicVisualHeaderRenderer') || tree.header
  const unique = (a) => [...new Map(a.map((t) => [t.id, t])).values()]
  return {
    rows,
    lists: unique(lists),
    artists: unique(artists),
    albums: unique(albums),
    portrait: art(header?.thumbnail || header?.foregroundThumbnail),
    subscribers: text(first(header, 'subscriberCountText')).replace(/\s+(subscribers?|abone).*$/i, ''),
    releases: unique(albums),
  }
}
function profile(o) {
  const a =
    first(o, 'activeAccountHeaderRenderer') ||
    first(o, 'accountHeaderRenderer') ||
    [...find(o, 'accountItemRenderer')].find((v) => v.isSelected)
  const name = text(a?.accountName) || text(a?.channelName) || text(a?.title)
  if (!name) throw Error('No profile')
  return {
    name,
    handle: text(a.channelHandle) || text(a.accountHandle),
    avatar: art(a.accountPhoto || a.channelAvatar || a.avatar),
  }
}
function removal(o, key) {
  if (['LM', 'WL', 'LL', 'SE'].includes(key)) return null
  const owner = first(o, 'musicEditablePlaylistDetailHeaderRenderer')
  if (owner) return owner.playlistId === key ? 'delete' : null
  const buttons = first(o, 'musicResponsiveHeaderRenderer')?.buttons
  for (const k of ['watchPlaylistEndpoint', 'watchEndpoint', 'likeEndpoint'])
    for (const r of find(buttons, k)) if ((r.target || r).playlistId === key) return 'unsave'
  return null
}
async function publicRequest(path, data) {
  const res = await fetch(origin + '/youtubei/v1/' + path + '?prettyPrint=false', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin, Referer: origin + '/' },
    body: JSON.stringify({
      context: { client: { clientName: 'WEB_REMIX', clientVersion: '1.20241210.01.00', hl: 'tr', gl: 'TR' } },
      ...data,
    }),
    signal: AbortSignal.timeout(11000),
  })
  if (!res.ok) throw Error('Catalogue ' + res.status)
  return res.json()
}
const memo = new Map()
function cached(key, fn, ttl = 180000) {
  if (memo.get(key)?.until > Date.now()) return memo.get(key).promise
  const promise = fn().catch((e) => {
    if (memo.get(key)?.promise === promise) memo.delete(key)
    throw e
  })
  memo.set(key, { until: Date.now() + ttl, promise })
  if (memo.size > 96) memo.delete(memo.keys().next().value)
  return promise
}
async function search(value) {
  const query = String(value?.query ?? value)
      .trim()
      .slice(0, 220),
    type = value?.type || 'songs'
  if (!query || !Object.hasOwn(filters, type)) throw Error('Invalid query')
  return cached(type + ':' + query, async () =>
    parse(await publicRequest('search', { query, params: filters[type] })),
  )
}
async function page(request, browseId) {
  let data = await request('browse', { browseId })
  const out = parse(data)
  out.removal = browseId.startsWith('VL') ? removal(data, browseId.slice(2)) : null
  const used = new Set()
  while (browseId.startsWith('VL') || /^FEmusic_(liked|library)/.test(browseId)) {
    const source =
      first(data, 'musicPlaylistShelfRenderer') ||
      first(data, 'gridRenderer') ||
      first(data, 'musicShelfRenderer') ||
      data
    const continuation =
      first(source, 'nextContinuationData')?.continuation || first(source, 'continuationCommand')?.token
    if (!continuation || used.has(continuation) || used.size >= 100) break
    used.add(continuation)
    data = await request('browse', { continuation })
    const more = parse(data)
    const keys = ['rows', 'lists', 'albums', 'artists']
    if (!keys.some((k) => more[k].length)) break
    for (const key of keys) out[key].push(...more[key])
  }
  return out
}
function publicPage(browseId) {
  return cached('browse:' + id(browseId), () => page(publicRequest, browseId))
}
async function write(request, action, input) {
  const send = async (path, data) => {
    const res = await request(path, data)
    if (
      !res ||
      res.error ||
      (res.status && res.status !== 'STATUS_SUCCEEDED') ||
      (!res.responseContext && !res.status && !res.playlistId)
    )
      throw Error('Write rejected')
    return res
  }
  if (action === 'rate' || action === 'save') {
    const target = action === 'rate' ? { videoId: id(input.video, 11) } : { playlistId: id(input.playlist) }
    await send(action === 'rate' && !input.like ? 'like/removelike' : 'like/like', { target })
    return true
  }
  const title = String(input.name || '')
    .trim()
    .slice(0, 100)
  if (action === 'create') {
    if (!title) throw Error('Empty title')
    const videos = (input.videos || []).map((v) => id(v, 11))
    const res = await send('playlist/create', {
      title,
      description: '',
      privacyStatus: 'PRIVATE',
      ...(videos.length ? { videoIds: videos.slice(0, 100) } : {}),
    })
    const playlist = id(res.playlistId)
    let added = Math.min(videos.length, 100)
    while (added < videos.length) {
      const part = videos.slice(added, added + 100)
      try {
        await write(request, 'add', { playlist, videos: part })
        added += part.length
      } catch {
        break
      }
    }
    return { name: title, id: playlist, added }
  }
  const playlistId = id(input.playlist)
  if (action === 'delete' || action === 'unsave') {
    if (
      input.confirmed !== true ||
      removal(await request('browse', { browseId: 'VL' + playlistId }), playlistId) !== action
    )
      throw Error('Cannot verify owner')
    if (action === 'delete') await send('playlist/delete', { playlistId })
    else await send('like/removelike', { target: { playlistId } })
    return true
  }
  let actions
  const item = () => {
    if (typeof input.item !== 'string' || !input.item || input.item.length > 350) throw Error('Missing item')
    return input.item
  }
  if (action === 'rename' && title) actions = [{ action: 'ACTION_SET_PLAYLIST_NAME', playlistName: title }]
  if (action === 'add')
    actions = (input.videos || [input.video]).map((v) => ({
      action: 'ACTION_ADD_VIDEO',
      addedVideoId: id(v, 11),
      dedupeOption: 'DEDUPE_OPTION_SKIP',
    }))
  if (action === 'remove')
    actions = [{ action: 'ACTION_REMOVE_VIDEO', setVideoId: item(), removedVideoId: id(input.video, 11) }]
  if (action === 'move')
    actions = [
      {
        action: 'ACTION_MOVE_VIDEO_BEFORE',
        setVideoId: item(),
        movedSetVideoIdSuccessor: input.before || undefined,
      },
    ]
  if (!actions?.length || actions.length > 100) throw Error('Unsupported operation')
  await send('browse/edit_playlist', { playlistId, actions })
  return true
}
module.exports = { parse, profile, removal, publicPage, search, page, id, write }
