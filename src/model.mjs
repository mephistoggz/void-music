import Papa from 'papaparse'
export const curves = {
  Flat: [0, 0, 0, 0, 0],
  Bass: [6, 3, 0, 0, 0],
  Treble: [0, 0, 0, 3, 6],
  Vocal: [-2, 0, 4, 3, 0],
  Rock: [5, 2, -1, 2, 4],
  Pop: [-1, 2, 4, 2, -1],
  Electronic: [5, 2, 0, 1, 4],
  Acoustic: [3, 1, 1, 2, 3],
}
export const defaults = {
  volume: 0.7,
  eq: curves.Flat,
  normalize: false,
  smart: false,
  fade: 0,
  repeat: 0,
  shuffle: false,
  appearance: 'dark',
  tone: 'auto',
  autoplay: false,
  lang: 'tr',
}
export const fmt = (s) =>
  Number.isFinite(s) ? Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') : '0:00'
export const normalize = (s) =>
  String(s || '')
    .toLowerCase()
    .replaceAll('ı', 'i')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]/gu, '')
export function matchTracks(rows, tracks) {
  const names = new Map()
  for (const t of tracks) {
    const k = normalize(t.title)
    if (!names.has(k)) names.set(k, [])
    names.get(k).push(t)
  }
  const ids = [],
    missing = []
  for (const row of rows) {
    const options = names.get(normalize(row.title)) || []
    const artist = normalize(row.artist)
    const found =
      options.find(
        (t) => artist && (normalize(t.artist) === artist || artist.startsWith(normalize(t.artist))),
      ) || (!artist && options.length === 1 ? options[0] : null)
    if (found) {
      if (!ids.includes(found.id)) ids.push(found.id)
    } else missing.push(row)
  }
  return { ids, missing }
}
export function readCSV(text) {
  const { data } = Papa.parse(text, { header: true, skipEmptyLines: 'greedy', transformHeader: normalize })
  return data
    .map((r) => ({
      title: r.trackname || r.tracktitle || r.title || r.name || r.sarkiadı || r.sarkiadi || r.sarki,
      artist: r.artists || r.artistnames || r.artistname || r.artist || r.sanatci || '',
    }))
    .filter((r) => r.title)
}
export function lyrics(text) {
  const lines = []
  for (const row of text.split(/\r?\n/)) {
    const body = row.replace(/\[.*?\]/g, '').trim()
    if (!body) continue
    const marks = [...row.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)]
    if (!marks.length) lines.push({ time: null, body })
    for (const m of marks) lines.push({ time: Number(m[1]) * 60 + Number(m[2]), body })
  }
  return lines.sort((a, b) => a.time - b.time)
}
export function reorder(arr, from, to) {
  const copy = [...arr]
  if (from >= 0 && to >= 0 && from < copy.length && to < copy.length)
    copy.splice(to, 0, ...copy.splice(from, 1))
  return copy
}
export function summary(events, period, now = new Date()) {
  const hours = Array(24).fill(0),
    totals = {},
    artists = new Map(),
    months = Array(12).fill(0)
  let seconds = 0,
    first
  for (const e of events) {
    const d = new Date(e.at)
    if (
      (period !== 2 && d.getFullYear() !== now.getFullYear()) ||
      (period === 0 && d.getMonth() !== now.getMonth())
    )
      continue
    seconds += e.s
    hours[d.getHours()] += e.s
    months[d.getMonth()] += e.s
    totals[e.id] = (totals[e.id] || 0) + e.s
    artists.set(e.artist, (artists.get(e.artist) || 0) + e.s)
    first ??= e.title
  }
  const top = Object.keys(totals).sort((a, b) => totals[b] - totals[a])
  return { seconds, hours, months, first, top, artist: [...artists].sort((a, b) => b[1] - a[1])[0]?.[0] }
}

// Keep recommendations deterministic and independent of the order of API responses.
export function personalize({
  tracks,
  log,
  fav,
  lists,
  likes,
  catalog = [],
  remoteLists = [],
  current,
  now = Date.now(),
}) {
  const scores = new Map(),
    plays = new Map(),
    favorites = new Map(),
    pool = new Map(),
    membership = new Map()
  const key = (t) => normalize(t.artist)
  const known = (t) =>
    t.artist && !['bilinmeyensanatci', 'unknownartist', 'video', 'sarki', 'song'].includes(key(t))
  function add(t, weight, reason) {
    if (!known(t)) return
    const k = key(t),
      prev = scores.get(k) || { artist: t.artist, score: 0 }
    scores.set(k, { ...prev, score: prev.score + weight, [reason]: true })
  }
  for (const t of tracks) pool.set(t.id, t)
  for (const t of likes) pool.set('yt:' + t.id, { ...t, id: 'yt:' + t.id, remote: true })
  for (const t of log) {
    if (t.s < 1) continue
    const weight =
      (Math.min(300, t.s) + Math.min(t.s, 20)) * 2 ** (-Math.max(0, now - t.at) / (21 * 86400000))
    plays.set(t.id, (plays.get(t.id) || 0) + weight)
    add(t, weight, 'history')
    if (t.id.startsWith('yt:')) pool.set(t.id, { ...pool.get(t.id), ...t, remote: true })
    if (known(t)) {
      const item = favorites.get(key(t)) || {
        artist: t.artist,
        seconds: 0,
        sessions: new Set(),
        track: pool.get(t.id) || t,
      }
      item.seconds += t.s
      item.sessions.add(t.session || t)
      if (pool.get(t.id)?.artistId || (!item.track.artistId && pool.get(t.id)?.cover))
        item.track = pool.get(t.id)
      favorites.set(key(t), item)
    }
  }
  for (const id of [...new Set([...fav, ...likes.map((t) => 'yt:' + t.id)])]) {
    const t = pool.get(id)
    if (!t) continue
    add(t, 75, 'liked')
  }
  for (const l of lists)
    for (const id of l.ids) {
      const t = pool.get(id)
      if (t) {
        add(t, 30, 'listed')
        membership.set(id, l.name)
      }
    }
  const leaders = [...scores.values()].sort((a, b) => b.score - a.score || a.artist.localeCompare(b.artist))
  const artists = [...favorites.values()]
    .map(({ sessions, ...item }) => ({ ...item, count: sessions.size }))
    .sort((a, b) => b.seconds - a.seconds || b.count - a.count || a.artist.localeCompare(b.artist))
  const onlineArtists = new Set([...pool.values()].filter((t) => t.remote).map(key))
  const remoteSeed = leaders.find((a) => onlineArtists.has(normalize(a.artist)))?.artist
  for (const t of catalog)
    if (!pool.has('yt:' + t.id)) pool.set('yt:' + t.id, { ...t, id: 'yt:' + t.id, remote: true })
  const songs = []
  for (const t of pool.values()) {
    if (t.id === current) continue
    const affinity = scores.get(key(t)),
      name = membership.get(t.id)
    if (!affinity && !name && !plays.has(t.id)) continue
    const score =
      (affinity?.score || plays.get(t.id) || 0) / (1 + Math.log1p(plays.get(t.id) || 0)) + (name ? 10 : 0)
    songs.push({
      track: t,
      score,
      source: name,
      history: affinity?.history || plays.has(t.id),
      liked: affinity?.liked,
    })
  }
  songs.sort((a, b) => b.score - a.score || a.track.title.localeCompare(b.track.title))
  const playlists = []
  for (const l of lists) {
    const rows = l.ids.map((id) => pool.get(id)).filter(Boolean)
    const matches = rows
      .map((t) => ({ artist: t.artist, score: (plays.get(t.id) || 0) + (scores.get(key(t))?.score || 0) }))
      .sort((a, b) => b.score - a.score)
    if (matches[0]?.score > 0)
      playlists.push({
        ...l,
        reason: matches[0].artist,
        score: matches.reduce((s, t) => s + t.score, 0) / Math.sqrt(rows.length),
      })
  }
  const phrase = (text) =>
    ' ' +
    text
      .split(/[^\p{L}\p{N}]+/u)
      .map(normalize)
      .filter(Boolean)
      .join(' ') +
    ' '
  for (const l of remoteLists) {
    const title = phrase(l.name)
    const hit = leaders.find((a) => title.includes(phrase(a.artist)))
    if (hit) playlists.push({ ...l, score: hit.score, reason: hit.artist })
  }
  playlists.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
  const day = Math.floor((now - new Date(now).getTimezoneOffset() * 60000) / 86400000)
  const daily = playlists.length ? playlists[day % Math.min(3, playlists.length)] : null
  return { songs: songs.slice(0, 12), artists, playlists: playlists.slice(0, 8), daily, remoteSeed }
}

// The catalogue only includes the year for some artist discographies. In those
// cases keep the first release per artist for the current calendar year.
export function recommendedReleases(general, artists, details, year = new Date().getFullYear()) {
  const selected = [],
    seen = new Set()
  for (const a of artists) {
    const row = general.find(
      (r) => (a.id && r.artistId === a.id) || (normalize(r.artist) === normalize(a.artist) && !!r.artist),
    )
    const entry = row || details[a.id]?.find((r) => r.year === year)
    if (entry && !seen.has(entry.id)) {
      seen.add(entry.id)
      selected.push({ ...entry, subtitle: row?.subtitle || a.artist + ' · ' + year })
    }
  }
  return selected
}
