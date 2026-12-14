import { DownloadStatus } from './DownloadStatus.jsx'
import { ListMenu, useListMenu } from './ListMenu.jsx'
import { Explore } from './Explore.jsx'
import { Recap, Story } from './Recap.jsx'
import { Grid, Shelf, Archive, Editor, ListView, Removal } from './Library.jsx'
import { MusicPane } from './MusicPane.jsx'
import { Avatar, Sidebar, RightPanel, Feed, Profile } from './Dashboard.jsx'
import { useCloud, CloudPicker, CloudRows, Spotify } from './Cloud.jsx'
import React, { useState, useEffect, useRef, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import {
  House,
  Compass,
  ChartNoAxesColumn,
  Music2,
  Heart,
  History,
  Plus,
  Settings,
  Search,
  ChevronLeft,
  ChevronRight,
  FolderPlus,
  ArrowUpRight,
  AudioLines,
  Shuffle,
  SkipBack,
  Play,
  Pause,
  SkipForward,
  Repeat,
  Repeat1,
  ListMusic,
  Volume2,
  VolumeX,
  SlidersHorizontal,
  Mic2,
  Moon,
  PictureInPicture2,
  X,
  Trash2,
  ListPlus,
  FileMusic,
  Check,
  Cloud,
  Disc3,
  GripVertical,
  Pencil,
  ArrowDownToLine,
  LibraryBig,
  Ellipsis,
  FileSpreadsheet,
  Maximize2,
  Image as Picture,
  Import,
} from 'lucide-react'
import {
  defaults,
  curves,
  fmt,
  normalize,
  lyrics,
  personalize,
  summary,
  readCSV,
  matchTracks,
  reorder,
} from './model.mjs'
import { Player } from './audio.mjs'
import './style.css'
import './desktop.css'

const api = window.desktop,
  mac = api.platform === 'darwin',
  key = mac ? '⌘' : 'Ctrl + '
const engine = new Player()
const icons = {
  home: House,
  discover: Compass,
  charts: ChartNoAxesColumn,
  library: LibraryBig,
  likes: Heart,
  history: History,
  recap: AudioLines,
  downloads: ArrowDownToLine,
  archive: LibraryBig,
  settings: Settings,
  queue: ListMusic,
  search: Search,
}
function load(k, initial) {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? initial
  } catch {
    return initial
  }
}
function remember(k, initial) {
  const [v, set] = useState(() => load(k, initial))
  useEffect(() => {
    try {
      localStorage.setItem(k, JSON.stringify(v))
    } catch {
      window.dispatchEvent(new Event('storage-full'))
    }
  }, [k, v])
  return [v, set]
}
const uid = () => crypto.randomUUID()

import './fresh.css'
import './collection.css'
import './story.css'
const raw = (t) => ({ ...t, id: t.id.replace(/^yt:/, '') })
const ytTrack = (t) => ({ ...t, id: 'yt:' + raw(t).id, remote: true })
const trackArt = (t) => t.art || 'https://i.ytimg.com/vi/' + raw(t).id + '/hqdefault.jpg'
const unique = (rows) => [...new Map(rows.map((t) => [t.id, t])).values()]
function Mark() {
  return <i className="mark" />
}
function Icon({ icon: Svg, label, active, onClick, size = 18, fill = false, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={'icon ' + (active ? 'on' : '')}
      onClick={onClick}
      {...props}
    >
      <Svg size={size} fill={fill ? 'currentColor' : 'none'} />
    </button>
  )
}
function Range({ label, value, max = 1, min = 0, step = 0.01, change, disabled = false }) {
  return (
    <input
      aria-label={label}
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      style={{ '--amount': (100 * (value - min)) / (max - min || 1) + '%' }}
      onChange={(e) => change(+e.target.value)}
    />
  )
}
function App() {
  const [settings, setPrefs] = remember('settings', { ...defaults, autoLyrics: true })
  const prefs = { ...defaults, autoLyrics: true, ...settings }
  const update = (patch) => setPrefs((v) => ({ ...v, ...patch }))
  const tr = (a, b) => (prefs.lang === 'tr' ? a : b)
  const labels = {
    home: tr('Ana sayfa', 'Home'),
    discover: tr('Keşfet', 'Explore'),
    charts: tr('Listeler', 'Charts'),
    library: tr('Şarkılar', 'Songs'),
    likes: tr('Favoriler', 'Favourites'),
    history: tr('Geçmiş', 'History'),
    recap: tr('Dinleme özeti', 'Listening recap'),
    downloads: tr('İndirilenler', 'Downloads'),
    archive: tr('Arşiv', 'Library'),
    settings: tr('Ayarlar', 'Settings'),
    queue: tr('Çalma sırası', 'Queue'),
    search: tr('Arama', 'Search'),
  }
  const [tracks, setTracks] = useState([])
  const [, setRecent] = remember('history', [])
  const [queue, setQueue] = remember('offline-queue', [])
  const [listens, setLog] = remember('listens', [])
  const [transitions, setTransitions] = remember('transitions', [])
  const [id, setId] = remember('offline-current', null)
  const [playing, setPlaying] = useState(false),
    [time, setTime] = useState(() => load('position', 0))
  const [trail, setTrail] = useState(['home']),
    [pos, setPos] = useState(0)
  const page = trail[pos],
    list = null
  const [pane, setPane] = useState(null),
    [remote, setRemote] = useState(null)
  const [searchMode, setSearchMode] = useState('songs')
  const [recentLists, setRecentLists] = remember('recentLists', [])
  const [collection, setCollection] = useState(null)
  const [webLists, setWebLists] = remember('webLists', [])
  const [catalog, setCatalog] = useState(null)
  const [q, setQ] = useState(''),
    [modal, setModal] = useState(''),
    [message, setMessage] = useState('')
  const [sleep, setSleep] = useState(0),
    [mini, setMini] = useState(false)
  const [period, setPeriod] = useState(1),
    [lines, setLines] = useState([]),
    [hue, setHue] = useState(170)
  const [edit, setEdit] = useState({}),
    [selected, setSelected] = useState(null),
    [online, setOnline] = useState(null)
  const ref = useRef({}),
    search = useRef(),
    scroll = useRef(),
    csv = useRef(),
    drag = useRef(null)
  const index = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks])
  const byId = (ids) => ids.map((i) => index.get(i)).filter(Boolean)
  const current = index.get(id)

  const artist = (t) => (t.artist === 'Bilinmeyen sanatçı' ? tr(t.artist, 'Unknown artist') : t.artist)
  const toast = (text) => {
    clearTimeout(ref.current.toast)
    setMessage(text)
    ref.current.toast = setTimeout(() => setMessage(''), 3400)
  }
  const cloud = useCloud(tr, toast)
  const accountKey = cloud.linked ? cloud.profile?.handle || cloud.profile?.name || 'pending' : 'guest'
  const listMenu = useListMenu(cloud, accountKey)
  ref.current.account = accountKey
  // Freeze the recap snapshot, but continue recording actual listens.
  const snapshot = useRef(listens)
  if (modal !== 'cinema') snapshot.current = listens
  const displayedListens = snapshot.current
  const log = useMemo(
    () =>
      displayedListens.filter(
        (t) => (!t.account || t.account === accountKey) && (t.id.startsWith('yt:') || index.has(t.id)),
      ),
    [displayedListens, accountKey, index],
  )
  const stats = useMemo(() => summary(log, period), [log, period])

  const [accountMenu, setMenu] = useState(false),
    [csvSource, setCSV] = useState(null)
  const [report, setReport] = useState(null)
  const [status, setStatus] = useState(''),
    [filter, setFilter] = useState(null)
  const [original, setOriginal] = useState([]),
    [language, setLanguage] = useState(''),
    [sourceLang, setSourceLang] = useState(''),
    [pack, setPack] = useState(null),
    [approved, setApproved] = useState(''),
    [retry, setRetry] = useState(0),
    [lyricStatus, setLyricStatus] = useState('')
  const fav = cloud.likes.map((t) => t.id)
  const lists = useMemo(
    () =>
      cloud.lists
        .filter((l) => cloud.samples[l.id])
        .map((l) => ({ ...l, ids: cloud.samples[l.id].map((t) => 'yt:' + t.id) })),
    [cloud.lists, cloud.samples],
  )
  useEffect(() => {
    if (page === 'library' && cloud.linked && !cloud.loaded.songs) cloud.read('songs')
  }, [page, cloud.linked])
  const markList = (id) => {
    if (id) setRecentLists((old) => [id, ...old.filter((i) => i !== id)].slice(0, 40))
  }
  const closePane = () => {
    if (!ref.current.web && !ref.current.requested) return
    ref.current.web = false
    ref.current.remoteId = null
    ref.current.requested = null
    setPane(null)
    setRemote(null)
    api.musicPane('close')
  }
  const [streamQueue, setStreamQueue] = useState([])
  const resumeKey = cloud.checked && accountKey !== 'pending' ? 'streamResume:' + accountKey : null
  useEffect(() => {
    if (!resumeKey || ref.current.restored === resumeKey) return
    ref.current.restored = resumeKey
    if (ref.current.requested || ref.current.web || playing) return
    const saved = load(resumeKey, null)
    if (!Array.isArray(saved?.queue)) return
    const t = saved.queue.find((x) => x.id === saved.id)
    if (!t || !/^yt:[\w-]{11}$/.test(t.id)) return
    ref.current.requested = t
    ref.current.sourceList = saved.sourceList
    setStreamQueue(saved.queue)
    const seconds = load(resumeKey + ':time', null)
    setRemote({
      ...t,
      paused: true,
      restored: true,
      time: seconds?.id === t.id ? seconds.value : saved.time || 0,
    })
  }, [resumeKey])
  useEffect(() => {
    if (!resumeKey || !remote || remote.ad || remote.pending || remote.failed || !streamQueue.length) return
    const save = () => {
      try {
        const queue = streamQueue.map(({ id, title, artist, artistId, art, album, length }) => ({
          id,
          title,
          artist,
          artistId,
          art,
          album,
          length: id === remote.id ? remote.length : length,
          remote: true,
        }))
        localStorage.setItem(
          resumeKey,
          JSON.stringify({
            queue,
            sourceList: ref.current.sourceList,
            id: remote.id,
            time: remote.ended ? 0 : remote.time,
          }),
        )
      } catch {
        window.dispatchEvent(new Event('storage-full'))
      }
    }
    save()
  }, [resumeKey, streamQueue, remote?.id, remote?.paused, remote?.ready, remote?.ended])
  useEffect(() => {
    if (!resumeKey || !remote || remote.pending || remote.ad || remote.failed) return
    try {
      localStorage.setItem(
        resumeKey + ':time',
        JSON.stringify({ id: remote.id, value: remote.ended ? 0 : remote.time }),
      )
    } catch {}
  }, [resumeKey, remote?.id, remote?.pending, remote?.ended, remote?.paused, Math.floor(remote?.time)])

  const [releases, setReleases] = useState([])
  const [releasePending, setReleasePending] = useState(false)
  const showReleases = async () => {
    go('releases')
    setReleasePending(true)
    try {
      setReleases(await api.account('youtube', 'releases'))
    } catch {
      setReleases([])
    } finally {
      setReleasePending(false)
    }
  }
  ref.current.refresh = cloud.refresh
  ref.current.location = page === 'cloud' ? cloud.current : list?.id || null
  ref.current.collection = page === 'collection' ? collection : null
  const recordListen = (session, t) => {
    setLog((old) => {
      const last = old.at(-1)
      if (last && last.session === session && new Date(last.at).getHours() === new Date().getHours())
        return [...old.slice(0, -1), { ...last, s: last.s + 1 }]
      return [
        ...old,
        {
          session,
          account: ref.current.account,
          id: t.id,
          at: Date.now(),
          title: t.title,
          art: t.art,
          artist: t.artist,
          ...(t.artistId ? { artistId: t.artistId } : {}),
          s: 1,
        },
      ]
    })
  }
  useEffect(
    () =>
      api.onMusic((action, value) => {
        if (action === 'open') {
          ref.current.web = true
          ref.current.remoteId = null
          ref.current.sourceList = ref.current.location
          ref.current.openCollection = ref.current.collection
          engine.pause()
          setPlaying(false)
          setRemote(null)
          ref.current.requested = null
          setStreamQueue([])
          setModal('')
          setPane({ key: uid(), channel: value === 'channel', login: true, host: 'music.youtube.com' })
        } else if (action === 'loggedOut') {
          ref.current.web = false
          ref.current.remoteId = null
          ref.current.requested = null
          setPane(null)
          setRemote(null)
          setCollection(null)
          setTrail(['home'])
          setPos(0)
          setStreamQueue([])
          setMenu(false)
        } else if (action === 'signedIn') {
          ref.current.web = false
          setPane(null)
        } else if (action === 'refresh') ref.current.refresh()
        else if (action === 'seekFallback' && ref.current.requested?.id === 'yt:' + value)
          ref.current.seekFallback()
        else if (action === 'streamFailed' && ref.current.requested?.id === 'yt:' + value) {
          ref.current.web = false
          setRemote((song) => song && { ...song, failed: true, pending: false, paused: true })
          ref.current.streamError()
        } else if (action === 'mixed' && ref.current.requested?.id === 'yt:' + value.from) {
          const next = ref.current.planned
          if (next?.track.id !== 'yt:' + value.to) return
          const from = ref.current.requested.title
          ref.current.web = true
          ref.current.remoteId = null
          ref.current.requested = next.track
          ref.current.lastStreamRecord = 0
          setStreamQueue(next.rows)
          setRemote({ ...next.track, time: 0, pending: true, paused: false })
          setTransitions((v) =>
            [{ from, to: next.track.title, mode: value.smart ? 'Smart mix' : 'Crossfade' }, ...v].slice(
              0,
              12,
            ),
          )
        } else if (action === 'ended' && ref.current.requested?.id === 'yt:' + value) {
          ref.current.web = false
          ref.current.nextStream()
        } else if (action === 'progress' && ref.current.web && ref.current.requested?.id === value.id) {
          const wanted = ref.current.requested
          value = {
            ...wanted,
            ...value,
            title: value.title || wanted.title,
            artist: value.artist || wanted.artist,
            artistId: value.artistId || wanted.artistId,
          }
          setRemote(value)
          if (value.ad || value.paused || !value.ready) return
          if (ref.current.remoteId !== value.id) {
            ref.current.remoteId = value.id
            ref.current.webSession = uid()
            markList(ref.current.sourceList)
            const l = ref.current.openCollection
            if (l && l.kind !== 'artist') {
              const entry = { id: l.id, name: l.name, kind: l.kind, public: true }
              setWebLists((old) => [entry, ...old.filter((x) => x.id !== l.id)].slice(0, 40))
              markList(l.id)
            }
            setRecent((old) => [value.id, ...old.filter((i) => i !== value.id)].slice(0, 500))
          }
          const now = Date.now()
          if (now - (ref.current.lastStreamRecord || 0) >= 950) {
            recordListen(ref.current.webSession, value)
            ref.current.lastStreamRecord = now
          }
        } else if (action === 'location') setPane((old) => old && { ...old, host: value, failed: false })
        else if (action === 'title') setPane((old) => old && { ...old, title: value })
        else if (action === 'failed') setPane((old) => old && { ...old, failed: true })
      }),
    [],
  )

  const historyRows = useMemo(
    () =>
      unique([
        ...log
          .slice()
          .reverse()
          .filter((t) => t.id.startsWith('yt:') || index.has(t.id))
          .map(raw),
        ...cloud.history,
      ]),
    [log, cloud.history, index],
  )
  const signals = useMemo(
    () => [
      ...cloud.history.map((t, i) => ({
        ...ytTrack(t),
        s: Math.max(5, 45 - i),
        at: Date.now() - i * 3600000,
        session: 'cloud' + i,
      })),
      ...log.filter((t) => t.id.startsWith('yt:') || index.has(t.id)).map(ytTrack),
    ],
    [cloud.history, log, index],
  )
  const savedSongs = useMemo(() => Object.values(cloud.samples).flat().map(ytTrack), [cloud.samples])
  const recommend = (data) =>
    personalize({
      tracks: savedSongs,
      log: signals,
      lists,
      fav: [],
      likes: cloud.likes,
      catalog: data?.rows || [],
      remoteLists: [
        ...cloud.lists.filter((l) => !cloud.samples[l.id]),
        ...(data?.lists || []).map((l) => ({ ...l, public: true })),
      ],
      current: remote?.id || id,
    })
  const base = useMemo(() => recommend(null), [signals, lists, cloud.likes, cloud.lists, remote?.id, id])
  useEffect(() => {
    const artist = base.remoteSeed
    setCatalog(null)
    if (!artist || prefs.suggest === false) return
    let valid = true
    const timer = setTimeout(
      () =>
        api
          .account('youtube', 'suggest', artist)
          .then((data) => {
            if (valid) setCatalog(data)
          })
          .catch(() => {}),
      1800,
    )
    return () => {
      valid = false
      clearTimeout(timer)
    }
  }, [base.remoteSeed, prefs.suggest])

  const picks = useMemo(() => (catalog ? recommend(catalog) : base), [base, catalog])
  const go = (p) => {
    setMenu(false)
    if (p === 'spotify' && page !== 'spotify') setCSV(null)
    if (pane) closePane()
    if (page !== p) {
      setTrail([...trail.slice(0, pos + 1), p])
      setPos(pos + 1)
    }
    if (p !== 'search') setQ('')
    if (p === 'downloads') setFilter(null)
    setModal('')
  }
  cloud.show = (item) => {
    cloud.open(item.id)
    go('cloud')
    scroll.current?.scrollTo(0, 0)
  }
  const create = (track) => {
    if (!cloud.linked) return cloud.directLogin()
    cloud.setTarget(null)
    setEdit({ videos: track?.id ? [raw(track).id] : [] })
    setModal('edit')
  }
  const editList = (item) => {
    setEdit(item)
    setModal('edit')
  }
  const ask = (item) => {
    setSelected(item)
    setModal('removal')
  }
  cloud.create = create
  cloud.hasDownload = (t) => index.has(raw(t).id)
  const downloadAll = async (rows, playlist) => {
    if (ref.current.downloading) return toast(tr('İndirme sürüyor.', 'Already downloading.'))
    ref.current.downloading = true
    const songs = unique(rows.map(raw))
    let cursor = 0,
      count = 0
    const failures = []
    const states = songs.map(() => 'waiting')
    const publish = (finished = false) =>
      ref.current.account === accountKey &&
      setReport({
        name: playlist?.name || songs[0]?.title,
        songs,
        states: states.slice(),
        stopping: ref.current.stop,
        finished,
      })
    const worker = async () => {
      while (cursor < songs.length && !ref.current.stop) {
        const order = cursor++,
          song = songs[order]
        states[order] = 'active'
        publish()
        try {
          const entry = await api.offline('get', {
            ...song,
            list: playlist ? { id: playlist.id, name: playlist.name, order } : null,
          })
          setTracks((prev) => [entry, ...prev.filter((t) => t.id !== entry.id)])
          count++
          states[order] = 'done'
        } catch {
          states[order] = 'failed'
          failures.push(song.title)
        }
        publish()
        setStatus(count + failures.length + ' / ' + songs.length)
      }
    }
    ref.current.stop = false
    setStatus('0 / ' + songs.length)
    await Promise.all([worker(), worker()])
    ref.current.downloading = false
    states.forEach((state, i) => {
      if (state === 'waiting') states[i] = 'stopped'
    })
    publish(true)
    setStatus('')
    toast(
      count +
        ' / ' +
        songs.length +
        tr(' indirildi', ' downloaded') +
        (failures.length ? ' · ' + tr('Başarısız', 'Failed') + ' · ' + failures.slice(0, 3).join(', ') : ''),
    )
  }
  cloud.download = async (t) => {
    if (!cloud.hasDownload(t)) return downloadAll([t])
    if (!window.confirm(tr('Çevrimdışı kopya bu cihazdan kaldırılsın mı?', 'Remove this offline copy?')))
      return
    if (raw(t).id === id) {
      engine.pause()
      setPlaying(false)
      setId(null)
    }
    setTracks(await api.offline('remove', raw(t)))
  }
  const duration =
    current && engine.active?.id === id && Number.isFinite(engine.audio.duration)
      ? engine.audio.duration
      : current?.length || 0
  ref.current.seekFallback = () =>
    toast(
      tr(
        'Bu konum yüklenemedi. Önceki konumdan devam ediliyor.',
        'That position is unavailable. Resuming playback.',
      ),
    )
  ref.current.streamError = () =>
    toast(
      tr('Şarkı oynatılamadı. Yeniden denemek için Çal’a bas.', 'Track unavailable. Press Play to retry.'),
    )
  const startStream = (track, arr, keepSource = false, offset = 0) => {
    if (!keepSource) {
      ref.current.sourceList = ref.current.location
      ref.current.openCollection = ref.current.collection
    }
    engine.pause()
    setPlaying(false)
    if (modal !== 'now') setModal('')
    ref.current.web = true
    ref.current.remoteId = null
    ref.current.requested = track
    ref.current.lastStreamRecord = 0
    setStreamQueue(arr?.length ? arr : [track])
    setRemote({ ...track, time: offset, pending: true, paused: true })
    api.stream(track.id.slice(3), prefs.volume, offset).catch(() => {
      if (ref.current.requested === track) {
        closePane()
        ref.current.streamError()
      }
    })
  }

  cloud.play = (t, rows) => {
    if (page === 'downloads' || (!navigator.onLine && cloud.hasDownload(t)))
      return start(index.get(raw(t).id), rows.map((x) => index.get(raw(x).id)).filter(Boolean))
    startStream(ytTrack(t), rows.map(ytTrack))
  }
  const streamDestination = (dir, auto) => {
    const pos = streamQueue.findIndex((t) => t.id === remote?.id)
    const n = streamQueue.length
    if (!n || pos < 0 || (auto && sleep === -1)) return null
    if (auto && !prefs.repeat && pos === n - 1) {
      if (!prefs.autoplay) return null
      const more = picks.songs
        .map((s) => s.track)
        .filter((t) => t.remote && !streamQueue.some((item) => item.id === t.id))
      return more.length ? { track: more[0], rows: more } : null
    }
    const i =
      auto && prefs.repeat === 2
        ? pos
        : prefs.shuffle && n > 1 && dir === 1
          ? (pos + 1 + Math.floor(Math.random() * (n - 1))) % n
          : (pos + dir + n) % n
    return { track: streamQueue[i], rows: streamQueue }
  }
  const transition = prefs.smart ? prefs.fade || 6 : prefs.fade
  const planned = useMemo(
    () => streamDestination(1, true),
    [
      streamQueue,
      remote?.id,
      sleep,
      prefs.repeat,
      prefs.autoplay,
      prefs.shuffle,
      prefs.autoplay && !prefs.shuffle ? picks.songs[0]?.track.id : null,
    ],
  )
  ref.current.planned = planned
  useEffect(() => {
    if (!remote?.ready || remote.ended || remote.failed) return
    api.musicPane(
      'nextMix',
      planned && transition && !sleep
        ? {
            from: remote.id.slice(3),
            id: planned.track.id.slice(3),
            seconds: transition,
            smart: prefs.smart,
          }
        : null,
    )
  }, [planned, remote?.id, remote?.ready, remote?.ended, remote?.failed, transition, prefs.smart, sleep])
  const advanceStream = (dir, auto = false) => {
    const dest = auto ? planned : streamDestination(dir, false)
    if (dest) return startStream(dest.track, dest.rows, true)
    if (sleep === -1) setSleep(0)
    setRemote((old) => old && { ...old, paused: true, ended: true, time: old.length })
  }
  ref.current.nextStream = () => advanceStream(1, true)
  const start = async (t, items, fade = 0, offset = 0) => {
    if (!t || ref.current.starting) return
    if (t.remote && !navigator.onLine && cloud.hasDownload(t)) return cloud.play(t, items || [t])
    if (t.remote)
      return startStream(
        t,
        items?.filter((s) => s.remote),
      )
    closePane()
    if (items) items = items.filter((t) => !t.remote)
    ref.current.starting = true
    try {
      const mode = await engine.start(t, fade, offset)
      if (resumeKey) {
        localStorage.removeItem(resumeKey)
        localStorage.removeItem(resumeKey + ':time')
      }
      if (fade) setTransitions((v) => [{ from: current?.title, to: t.title, mode }, ...v].slice(0, 12))
      setPlaying(true)
      if (typeof filter === 'string') markList(filter)
      setId(t.id)
      setTime(engine.audio.currentTime)
      localStorage.setItem('position', String(engine.audio.currentTime))
      if (items) setQueue(items.map((x) => x.id))
      setRecent((arr) => [t.id, ...arr.filter((i) => i !== t.id)].slice(0, 500))
      ref.current.session = uid()
      navigator.mediaSession.metadata = new MediaMetadata({
        title: t.title,
        artist: artist(t),
        album: t.album,
      })
    } catch {
      toast(
        tr(
          'Çalınamadı. Dosyanın konumunu ve biçimini kontrol et.',
          'Unable to play. Check the file location and format.',
        ),
      )
      setPlaying(!!engine.audio && !engine.audio.paused)
    } finally {
      ref.current.starting = false
    }
  }
  const pause = () => {
    if (remote) return api.musicPane('pause')
    engine.pause()
    setPlaying(false)
  }
  const toggle = () => {
    if (remote) {
      if (remote.restored) {
        if (!navigator.onLine && cloud.hasDownload(remote))
          return start(
            index.get(raw(remote).id),
            streamQueue.map((t) => index.get(raw(t).id)).filter(Boolean),
            0,
            remote.time,
          )
        return startStream(ref.current.requested, streamQueue, true, remote.time)
      }
      if (remote.failed || remote.ended)
        return startStream(ref.current.requested, streamQueue, true, remote.failed ? remote.time : 0)
      if (remote.pending) return closePane()
      return api.musicPane('toggle')
    }
    closePane()
    if (playing) return pause()
    if (!current) return tracks.length ? start(tracks[0], tracks) : mini ? switchMini() : go('discover')
    if (engine.active?.id !== id || engine.audio.ended)
      return start(current, null, 0, time >= duration ? 0 : time)
    engine
      .resume()
      .then(() => setPlaying(true))
      .catch(() => toast(tr('Çalınamadı', 'Playback failed')))
  }
  const seek = (s) => {
    if (remote) {
      if (!remote.ad && !remote.pending) {
        if (!remote.restored) api.musicPane('seek', s)
        setRemote((old) => ({ ...old, time: s }))
      }
      return
    }
    engine.seek(s)
    setTime(s)
    localStorage.setItem('position', String(s))
  }
  const items = byId(queue)
  const nextTrack = (dir = 1, auto = false) => {
    if (auto && prefs.repeat === 2) return current
    const arr = items.length ? items : tracks
    const n = arr.findIndex((t) => t.id === id)
    if (prefs.shuffle && arr.length > 1 && dir === 1) {
      if (!ref.current.random || ref.current.random === id || !arr.find((t) => t.id === ref.current.random)) {
        const rest = arr.filter((t) => t.id !== id)
        ref.current.random = rest[Math.floor(Math.random() * rest.length)].id
      }
      return index.get(ref.current.random)
    }
    if (auto && n === arr.length - 1 && !prefs.repeat)
      return prefs.autoplay
        ? tracks.find((t) => !queue.includes(t.id) && t.artist === current?.artist) ||
            tracks.find((t) => !queue.includes(t.id))
        : null
    return arr[(n + dir + arr.length) % arr.length]
  }
  const skip = (dir, auto = false, fade = 0) => {
    if (remote) return advanceStream(dir, auto)
    if (!auto && dir < 0 && time > 4) return seek(0)
    const dest = nextTrack(dir, auto)
    if (dest) start(dest, queue.includes(dest.id) ? null : tracks, fade)
    else {
      pause()
      seek(0)
    }
  }
  const setTimer = (value) => {
    engine.configure(prefs)
    setSleep(value)
    setModal('')
    toast(value ? tr('Zamanlayıcı açık', 'Timer on') : tr('Zamanlayıcı kapalı', 'Timer off'))
  }
  const switchMini = async () => {
    if (await api.mini(!mini)) {
      setMini(!mini)
      setModal('')
    } else toast(tr('Önce tam ekrandan çık.', 'Exit full screen first.'))
  }
  const tick = () => {
    if (sleep > 0 && Date.now() >= sleep) {
      closePane()
      pause()
      setSleep(0)
      engine.configure(prefs)
      return
    }
    if (!playing || !current || ref.current.starting) return
    const audio = engine.audio
    setTime(audio.currentTime)
    const remaining = engine.remaining()
    if (sleep === -1 || (sleep > 0 && sleep - Date.now() < 4500)) {
      const secs = sleep === -1 ? audio.duration - audio.currentTime : (sleep - Date.now()) / 1000
      if (secs <= 4.5) engine.fadeOut(Math.max(0.01, secs))
      if (sleep === -1 && audio.ended) {
        pause()
        seek(0)
        setTimer(0)
        return
      }
    }
    if (audio.error) {
      pause()
      toast(tr('Ses dosyası okunamadı.', 'Audio file could not be read.'))
      return
    }
    if (audio.ended) {
      pause()
      skip(1, true)
      return
    }
    const fade = transition
    if (
      fade &&
      sleep !== -1 &&
      audio.currentTime > fade &&
      remaining <= fade &&
      remaining > 0.35 &&
      nextTrack(1, true) &&
      ref.current.attempt !== ref.current.session
    ) {
      ref.current.attempt = ref.current.session
      skip(1, true, remaining)
    }
  }
  const record = () => {
    if (!playing || engine.audio?.paused || !current || engine.audio.readyState < 2) return
    localStorage.setItem('position', String(engine.audio.currentTime))
    recordListen(ref.current.session, current)
  }
  const hotkey = (e) => {
    if (pane && !pane.hidden) {
      if (e.key === 'Escape') closePane()
      return
    }
    const ctrl = e.metaKey || e.ctrlKey
    if (e.key === 'Escape') {
      if (accountMenu) setMenu(false)
      else if (cloud.target) cloud.setTarget(null)
      else if (modal) setModal('')
      else if (mini) switchMini()
      else if (page === 'search') go('home')
      return
    }
    if (modal === 'cinema') return
    if (ctrl && (e.key === 'f' || e.key === 'F') && !mini) {
      e.preventDefault()
      setModal('')
      search.current?.focus()
      return
    }
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return
    if (ctrl && e.key.toLowerCase() === 'n' && !mini) create()
    else if (ctrl && e.key.toLowerCase() === 'm' && e.shiftKey) switchMini()
    else if (ctrl && e.key === 'ArrowRight') skip(1)
    else if (ctrl && e.key === 'ArrowLeft') skip(-1)
    else if (e.code === 'Space') {
      e.preventDefault()
      toggle()
    }
  }
  ref.current.actions = {
    tick,
    record,
    hotkey,
    toggle,
    skip,
    pause,
    seek,
    play: () => (remote ? remote.paused : !playing) && toggle(),
  }
  useEffect(() => {
    api.offline('index').then(setTracks)
    window.addEventListener('storage-full', () => toast('Depolama alanı dolu. / Storage full.'))
    const dispatch =
      (name) =>
      (...args) =>
        ref.current.actions[name](...args)
    const a = setInterval(dispatch('tick'), 170),
      b = setInterval(dispatch('record'), 1000)
    window.addEventListener('keydown', dispatch('hotkey'))
    api.control((action) => {
      if (action === 'play') dispatch('toggle')()
      else dispatch('skip')(action === 'next' ? 1 : -1)
    })
    for (const [name, action] of Object.entries({
      play: dispatch('play'),
      pause: dispatch('pause'),
      nexttrack: () => dispatch('skip')(1),
      previoustrack: () => dispatch('skip')(-1),
      seekto: (e) => dispatch('seek')(e.seekTime),
    }))
      navigator.mediaSession.setActionHandler(name, action)
    return () => {
      clearInterval(a)
      clearInterval(b)
    }
  }, [])
  useEffect(() => {
    engine.configure(prefs)
    if (playing) {
      engine.prepare(current)
      engine.prepare(nextTrack(1, true))
    }
  }, [settings, id, playing, queue])
  useEffect(() => {
    navigator.mediaSession.playbackState = (remote ? !remote.paused : playing) ? 'playing' : 'paused'
  }, [playing, remote?.paused])
  useEffect(() => {
    if (remote) api.musicPane('volume', prefs.volume)
  }, [prefs.volume])
  useEffect(() => {
    if (remote)
      navigator.mediaSession.metadata = new MediaMetadata({ title: remote.title, artist: remote.artist })
  }, [remote?.id])
  useEffect(() => {
    scroll.current?.scrollTo(0, 0)
  }, [page, q])
  const lyricTrack = remote || current

  useEffect(() => {
    if (remote) api.musicPane('eq', prefs.eq)
  }, [remote?.ready, remote?.id, prefs.eq])
  useEffect(() => {
    let live = true
    setOriginal([])
    setLines([])
    setLanguage('')
    setSourceLang('')
    setApproved('')
    setLyricStatus('')
    if (lyricTrack && !lyricTrack.ad && prefs.autoLyrics !== false) {
      setLyricStatus(tr('Sözler aranıyor…', 'Finding lyrics…'))
      api
        .lyrics({ title: lyricTrack.title, artist: lyricTrack.artist || '', length: lyricTrack.length })
        .then((text) => {
          if (!live) return
          setOriginal(lyrics(text))
          setLyricStatus(text ? '' : tr('Bu şarkı için söz bulunamadı.', 'No lyrics found.'))
        })
        .catch(() => {
          if (live) setLyricStatus(tr('Sözlere ulaşılamadı.', 'Lyrics unavailable.'))
        })
    } else if (prefs.autoLyrics === false)
      setLyricStatus(tr('Otomatik arama kapalı', 'Automatic search disabled'))
    return () => {
      live = false
    }
  }, [lyricTrack?.id, lyricTrack?.artist, lyricTrack?.title, lyricTrack?.ad === true, prefs.autoLyrics])
  useEffect(() => {
    let live = true
    setLines(original)
    setPack(null)
    if (language && original.length) {
      setLyricStatus(tr('Dil kontrol ediliyor…', 'Checking language…'))
      const text = original.map((l) => l.body)
      api
        .packs(text, language, sourceLang)
        .then(async (info) => {
          if (!live) return
          const key = info.from + language
          setPack({ ...info, key })
          if (info.from === language) {
            setLyricStatus(
              tr(
                'Kaynak ve hedef dil aynı. Kaynak dili değiştirebilirsin.',
                'Same language. Try changing the source.',
              ),
            )
            return
          }
          if (info.bytes && approved !== key) {
            setLyricStatus('')
            return
          }
          setLyricStatus(
            info.bytes
              ? tr('Dil paketi indiriliyor…', 'Downloading language pack…')
              : tr('Cihazda çevriliyor…', 'Translating locally…'),
          )
          const result = await api.translate(text, language, info.from)
          if (!live) return
          setLines(original.map((l, i) => ({ ...l, body: result[i] })))
          setLyricStatus('')
        })
        .catch((err) => {
          if (!live) return
          setLyricStatus(
            String(err).includes('PACK_FAILED')
              ? tr(
                  'Dil paketi indirilemedi. Bağlantını kontrol et.',
                  'Could not download language pack. Check your connection.',
                )
              : tr(
                  'Cihazda çeviri tamamlanamadı. Kaynak dili kontrol et.',
                  'Local translation failed. Check the source language.',
                ),
          )
          setPack({ error: true })
        })
    } else if (original.length) setLyricStatus('')
    return () => {
      live = false
    }
  }, [language, sourceLang, approved, original, retry])
  const languageNames = {
    tr: 'Türkçe',
    en: 'English',
    fr: 'Français',
    de: 'Deutsch',
    es: 'Español',
    it: 'Italiano',
    pt: 'Português',
    ar: 'العربية',
    ja: '日本語',
    ko: '한국어',
    ru: 'Русский',
  }
  cloud.lyricStatus = lyricStatus
  useEffect(() => {
    let fresh = true
    if (!lyricTrack) setHue(170)
    if (lyricTrack) {
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.onload = () => {
        const c = document.createElement('canvas').getContext('2d')
        c.drawImage(img, 0, 0, 32, 32)
        const pixels = c.getImageData(0, 0, 32, 32).data
        const bins = Array.from({ length: 24 }, () => [0, 0, 0, 0])
        for (let i = 0; i < pixels.length; i += 4) {
          const [r, g, b] = pixels.subarray(i, i + 3)
          const chroma = Math.max(r, g, b) - Math.min(r, g, b)
          if (chroma < 18 || pixels[i + 3] < 100) continue
          const h = ((Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180) / Math.PI + 360) % 360
          const bucket = bins[Math.round(h / 15) % 24]
          const weight = chroma * chroma
          bucket[0] += r * weight
          bucket[1] += g * weight
          bucket[2] += b * weight
          bucket[3] += weight
        }
        const [r, g, b, total] = bins.sort((a, b) => b[3] - a[3])[0]
        if (!total) {
          if (fresh) setHue(170)
          return
        }
        if (fresh) setHue(((Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180) / Math.PI + 360) % 360)
      }
      img.src = trackArt(lyricTrack)
    }
    return () => {
      fresh = false
    }
  }, [lyricTrack?.id])
  const activeLine = lines.findLastIndex((l) => l.time !== null && l.time <= (remote?.time ?? time))
  useEffect(() => {
    if (modal === 'now')
      document.querySelector('.lyrics .active')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [activeLine, modal])
  const theme =
    prefs.appearance === 'system'
      ? matchMedia('(prefers-color-scheme: light)').matches
        ? 'light'
        : 'dark'
      : prefs.appearance
  const art = prefs.tone === 'mono' ? 0 : hue - 170
  const cover = (t) => <img className="art" src={trackArt(t)} alt="" />

  const heart = (t) => {
    const row = raw(t),
      liked = fav.includes(row.id)
    return (
      <Icon
        icon={Heart}
        fill={liked}
        active={liked}
        label={tr('Beğen', 'Like')}
        onClick={() =>
          cloud.linked ? cloud.write('rate', { video: row.id, row, like: !liked }) : cloud.directLogin()
        }
      />
    )
  }
  const nav = (k) => {
    const Svg = icons[k]
    return (
      <button
        key={k}
        className={
          'nav ' +
          (page === k || (k === 'archive' && !!list) || (k === 'discover' && page === 'charts')
            ? 'active'
            : '')
        }
        onClick={() => go(k)}
      >
        <Svg size={19} />
        {labels[k]}
        {k === 'likes' && fav.length > 0 && <small>{fav.length}</small>}
      </button>
    )
  }
  const section = (title, action, cb) => (
    <div className="section">
      <h2>{title}</h2>
      {action && (
        <button className="muted" onClick={cb}>
          {action}
          <ChevronRight size={15} />
        </button>
      )}
    </div>
  )

  const renderRows = (arr, editable = false) => (
    <CloudRows cloud={cloud} items={arr.map(raw)} edit={editable} />
  )
  function searchMusic(value, type = 'songs') {
    go('search')
    setQ(value)
    setSearchMode(type)
  }
  useEffect(() => {
    if (page !== 'search' || !q.trim()) {
      setOnline(null)
      return
    }
    let live = true
    setOnline({ pending: true })
    const timer = setTimeout(
      () =>
        api
          .account('youtube', 'publicSearch', { query: q, type: searchMode })
          .then((data) => {
            if (live) setOnline(data)
          })
          .catch(() => {
            if (live) setOnline({ failed: true })
          }),
      180,
    )
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [q, page, searchMode])
  async function openCollection(item, kind = item.kind || 'playlist') {
    go('collection')
    const request = (ref.current.collectionRequest = uid())
    const target = { kind, id: item.id, name: item.name, art: item.art }
    setCollection({ ...target, pending: true })
    try {
      const data = await api.account('youtube', 'collection', target)
      if (request === ref.current.collectionRequest) setCollection({ ...target, ...data })
    } catch {
      if (request === ref.current.collectionRequest) setCollection({ ...target, failed: true })
    }
  }

  const home = (
    <Feed
      {...{
        webLists,
        openCollection,
        picks,
        history: historyRows,
        recentLists,
        searchMusic,
        tr,
        go,
        tracks,
        lists: [],
        artist,
        cover,
        renderRows,
        create,
        cloud,
        current: lyricTrack,
        playing: remote ? !remote.paused : playing,
        toggle,
        start,
        heart,
        labels,
        setModal,
        artURL: trackArt,
      }}
    />
  )
  const selectOption = (key, title, values) => (
    <label className="setting">
      {title}
      <select value={prefs[key]} onChange={(e) => update({ [key]: e.target.value })}>
        {Object.entries(values).map(([v, s]) => (
          <option key={v} value={v}>
            {s}
          </option>
        ))}
      </select>
    </label>
  )
  const toggleOption = (k, title) => (
    <button className="setting" onClick={() => update({ [k]: !prefs[k] })}>
      {title}
      <i className={'switch ' + (prefs[k] ? 'yes' : '')} />
    </button>
  )
  const more = (Svg, title, action, extra) => (
    <button className="option" onClick={action}>
      <Svg size={19} />
      {title}
      <small>{extra}</small>
      <ChevronRight size={16} />
    </button>
  )
  const sound = tr('Ses ayarları', 'Sound settings'),
    timer = tr('Uyku zamanlayıcısı', 'Sleep timer')
  const openCSV = () => csv.current.click()

  const entries = online?.[searchMode === 'songs' ? 'rows' : searchMode] || []
  const searchPage = (
    <div className="searchResults">
      <div className="feedTabs">
        {[
          ['songs', labels.library],
          ['artists', tr('Sanatçılar', 'Artists')],
          ['lists', tr('Çalma listeleri', 'Playlists')],
        ].map(([k, v]) => (
          <button key={k} aria-pressed={k === searchMode} onClick={() => setSearchMode(k)}>
            {v}
          </button>
        ))}
      </div>
      {!q.trim() ? (
        <p>{tr('Bir arama yaz.', 'Enter a search.')}</p>
      ) : online?.pending ? (
        <p>{tr('Aranıyor…', 'Searching…')}</p>
      ) : online?.failed ? (
        <p>{tr('Arama başarısız.', 'Search unavailable.')}</p>
      ) : !entries.length ? (
        <p>{tr('Sonuç bulunamadı.', 'No results.')}</p>
      ) : searchMode === 'songs' ? (
        renderRows(entries)
      ) : (
        <Grid entries={entries} kind={searchMode} open={(v) => openCollection(v)} />
      )}
    </div>
  )
  const folders = new Map(tracks.flatMap((t) => Object.entries(t.collections || {})))
  cloud.showDownloaded = (item, rows) => {
    go('downloads')
    setFilter({ name: item.name, ids: rows.map((t) => raw(t).id) })
  }
  const downloaded = filter?.ids
    ? byId(filter.ids)
    : filter
      ? tracks
          .filter((t) => t.collections[filter])
          .sort((a, b) => a.collections[filter].order - b.collections[filter].order)
      : tracks
  const visible =
    page === 'downloads'
      ? downloaded
      : page === 'history'
        ? historyRows
        : page === 'queue'
          ? remote
            ? streamQueue
            : items
          : page === 'likes'
            ? cloud.likes
            : []
  const trackPage = (
    <>
      <h1>{labels[page]}</h1>
      {page === 'downloads' && (
        <>
          <DownloadStatus
            {...{ report, tr }}
            stop={() => {
              ref.current.stop = true
              setReport((p) => ({ ...p, stopping: true }))
            }}
            clear={() => setReport(null)}
          />
          {filter?.ids && (
            <p>
              {filter.name} · {downloaded.length} / {filter.ids.length}
            </p>
          )}
          <div className="actions wrap">
            <button className="chip" onClick={() => setFilter(null)}>
              {tr('Tümü', 'All')}
            </button>
            {Array.from(folders, ([id, v]) => (
              <button className="chip" key={id} onClick={() => setFilter(id)}>
                {v.name}
              </button>
            ))}
          </div>
        </>
      )}
      {visible.length ? (
        renderRows(visible)
      ) : page === 'downloads' ? (
        !report && <p>{tr('İndirdiğin şarkılar burada görünür.', 'Your downloaded songs appear here.')}</p>
      ) : (
        <p>{tr('Burada henüz şarkı yok.', 'Nothing here yet.')}</p>
      )}
    </>
  )
  const shared = {
    cloud,
    go,
    create,
    openCollection,
    renderRows,
    tr,
    stats,
    period,
    setPeriod,
    labels,
    history: historyRows,
    tracks,
    recentLists,
  }
  const importRows = (name, rows) => {
    setCSV({ name, rows })
    go('spotify')
  }
  const sections = {
    home,
    archive: <Archive {...shared} />,
    cloud: <ListView {...shared} ask={ask} downloadAll={downloadAll} edit={editList} />,
    library: (
      <>
        <h1>{labels.library}</h1>
        <Shelf tab="songs" {...shared} />
      </>
    ),
    profile: <Profile {...shared} />,
    spotify: cloud.linked ? (
      <Spotify key={csvSource?.name} cloud={cloud} csvSource={csvSource} openCSV={openCSV} />
    ) : null,
    collection: collection && (
      <>
        <h1>{collection.name}</h1>
        {collection.pending ? (
          <p>{tr('Yükleniyor…', 'Loading…')}</p>
        ) : collection.failed ? (
          <button className="chip" onClick={() => openCollection(collection)}>
            {tr('Tekrar dene', 'Retry')}
          </button>
        ) : (
          <>
            <div className="actions wrap">
              {!!collection.rows?.length && (
                <>
                  <button className="primary" onClick={() => cloud.play(collection.rows[0], collection.rows)}>
                    <Play size={16} />
                    {tr('Çal', 'Play')}
                  </button>
                  <button className="chip" onClick={() => downloadAll(collection.rows, collection)}>
                    <ArrowDownToLine size={15} />
                    {tr('Tümünü indir', 'Download all')}
                  </button>
                </>
              )}
              {collection.kind === 'playlist' &&
                (cloud.lists.some((l) => l.id === collection.id) ? (
                  <button className="chip" onClick={() => cloud.show(collection)}>
                    {tr('Arşivde aç', 'View in library')}
                  </button>
                ) : (
                  <button
                    className="chip"
                    disabled={cloud.busy}
                    onClick={() =>
                      cloud.linked
                        ? cloud.write('save', { playlist: collection.id, row: collection })
                        : cloud.directLogin()
                    }
                  >
                    <Plus size={15} />
                    {tr('Arşive ekle', 'Add to library')}
                  </button>
                ))}
            </div>
            {!collection.rows?.length && (
              <button className="chip" onClick={() => searchMusic(collection.name)}>
                {tr('Şarkılarda ara', 'Find songs')}
              </button>
            )}
            {renderRows(collection.rows || [])}
            {!!collection.albums?.length && (
              <Grid entries={collection.albums} open={(v) => openCollection(v)} kind="albums" />
            )}
          </>
        )}
      </>
    ),
    releases: (
      <>
        <h1>{tr('Yeni çıkanlar', 'New releases')}</h1>
        {releasePending ? (
          <p>…</p>
        ) : (
          <Grid entries={releases} open={(v) => openCollection(v, 'album')} kind="albums" />
        )}
      </>
    ),
    discover: <Explore {...{ tr, openCollection, searchMusic, showReleases }} />,
    recap: <Recap {...{ stats, tr, log, period, setPeriod, setModal, renderRows }} />,
    settings: (
      <>
        <h1>{labels.settings}</h1>
        <button className="setting eqLink" onClick={() => setModal('sound')}>
          <SlidersHorizontal size={18} />
          <b>{tr('Ekolayzer', 'Equalizer')}</b>
          <span>{sound}</span>
          <ChevronRight size={16} />
        </button>
        {section(tr('Tema', 'Theme'))}
        <div className="themeCards">
          {[
            [
              'auto',
              tr('Adaptif', 'Adaptive'),
              tr(
                'Renkler çalan şarkının kapağına göre değişir.',
                'Colours follow the cover of the song that is playing.',
              ),
            ],
            [
              'mono',
              'Normal',
              tr('Void simgesi gibi siyah ve beyaz.', 'Black and white, like the Void icon.'),
            ],
          ].map(([tone, title, note]) => (
            <button
              key={tone}
              aria-pressed={(prefs.tone === 'mono' ? 'mono' : 'auto') === tone}
              onClick={() => update({ tone })}
            >
              <div className="singularity" />
              <b>{title}</b>
              <span>{note}</span>
              <Check size={17} />
            </button>
          ))}
        </div>
        {selectOption('appearance', tr('Görünüm', 'Appearance'), {
          dark: tr('Koyu', 'Dark'),
          light: tr('Açık', 'Light'),
          system: tr('Sistem', 'System'),
        })}

        {selectOption('lang', tr('Dil', 'Language'), { tr: 'Türkçe', en: 'English' })}
        {section(tr('Oynatma', 'Playback'))}
        {toggleOption(
          'autoplay',
          tr('Sıra bitince arşivden devam et', 'Continue from library when the queue ends'),
        )}
        {toggleOption(
          'autoLyrics',
          tr('Sözleri LRCLIB’de otomatik ara', 'Look up lyrics on LRCLIB automatically'),
        )}
        <p>{tr('Şarkı ve sanatçı adı LRCLIB’e gönderilir.', 'Song and artist names are sent to LRCLIB.')}</p>
        <button className="setting" onClick={() => update({ suggest: prefs.suggest === false })}>
          {tr('YouTube Music dinlemelerinden öneri al', 'Suggest from YouTube Music plays')}
          <i className={'switch ' + (prefs.suggest !== false ? 'yes' : '')} />
        </button>

        {more(Moon, timer, () => setModal('sleep'))}
        {more(PictureInPicture2, tr('Mini oynatıcı', 'Mini player'), switchMini, key + '⇧M')}

        {more(
          Trash2,
          tr('Cihazdaki dinleme istatistiklerini temizle', 'Clear listening statistics on device'),
          () => {
            if (confirm(tr('Bu cihazdaki dinleme özeti sıfırlansın mı?', 'Reset listening recap?'))) {
              setLog((old) => old.filter((t) => t.account && t.account !== accountKey))
              setRecent([])
              setRecentLists([])
              setWebLists([])
            }
          },
        )}
        <p>Void Music 1.7.0 · GPL-3.0</p>
      </>
    ),
  }
  const modeLabel = [
    tr('Tekrar kapalı', 'Repeat off'),
    tr('Tümünü tekrarla', 'Repeat all'),
    tr('Şarkıyı tekrarla', 'Repeat one'),
  ][prefs.repeat]
  const streamLiked =
    remote &&
    (cloud.loaded.likes !== true && remote.liked != null
      ? remote.liked
      : cloud.likes.some((t) => t.id === remote.id.slice(3)))
  const activePlayback = remote ? !remote.paused : playing
  const position = remote ? remote.time : time
  const total = remote ? remote.length || 0 : duration
  const controls = (
    <div className="controls">
      {!mini && (
        <Icon
          icon={Shuffle}
          label={tr('Karıştır', 'Shuffle')}
          active={prefs.shuffle}
          onClick={() => update({ shuffle: !prefs.shuffle })}
        />
      )}
      <Icon
        icon={SkipBack}
        label={tr('Önceki', 'Previous')}
        size={19}
        fill
        onClick={() => skip(-1)}
        disabled={remote ? !streamQueue.length || remote.ad : !tracks.length}
      />
      <button
        className="play"
        aria-label={
          remote?.pending
            ? tr('İptal', 'Cancel')
            : activePlayback
              ? tr('Duraklat', 'Pause')
              : tr('Çal', 'Play')
        }
        onClick={toggle}
      >
        {remote?.pending ? (
          <X size={18} />
        ) : activePlayback ? (
          <Pause size={19} fill="currentColor" />
        ) : (
          <Play size={19} fill="currentColor" />
        )}
      </button>
      <Icon
        icon={SkipForward}
        label={tr('Sonraki', 'Next')}
        size={19}
        fill
        onClick={() => skip(1)}
        disabled={remote ? !streamQueue.length || remote.ad : !tracks.length}
      />
      {!mini && (
        <Icon
          icon={prefs.repeat === 2 ? Repeat1 : Repeat}
          label={modeLabel}
          active={prefs.repeat !== 0}
          onClick={() => update({ repeat: (prefs.repeat + 1) % 3 })}
        />
      )}
    </div>
  )
  const progress = (
    <div className="progress">
      <span>{fmt(position)}</span>
      <Range
        label={tr('Konum', 'Position')}
        max={total || 1}
        value={Math.min(total, position)}
        change={seek}
        disabled={!lyricTrack || remote?.ad || remote?.pending}
      />
      <span>{fmt(total)}</span>
    </div>
  )
  const player = (
    <footer>
      <div className="info">
        <button
          className="track"
          onClick={() => (mini ? switchMini() : lyricTrack ? setModal('now') : go('discover'))}
        >
          {lyricTrack ? (
            cover(lyricTrack)
          ) : (
            <div className="art">
              <Mark />
            </div>
          )}
          <div>
            <b>{lyricTrack?.title || tr('Çalan şarkı yok', 'Nothing playing')}</b>
            <span>
              {remote?.failed
                ? tr('Oynatılamadı', 'Unavailable')
                : remote?.pending
                  ? tr('Yükleniyor…', 'Loading…')
                  : remote?.ad
                    ? tr('Reklam', 'Ad')
                    : lyricTrack
                      ? artist(lyricTrack)
                      : labels.discover}
            </span>
          </div>
        </button>
        {!remote && current && !mini && heart(current)}
        {remote && cloud.linked && !mini && (
          <Icon
            icon={Heart}
            label={tr('YouTube Music beğenisi', 'YouTube Music like')}
            active={streamLiked}
            fill={streamLiked}
            disabled={cloud.busy || remote.pending || remote.ad || remote.failed || remote.ended}
            onClick={() => {
              const video = remote.id.slice(3)
              cloud.write('rate', {
                video,
                like: !streamLiked,
                row: { id: video, title: remote.title, artist: remote.artist, artistId: remote.artistId },
              })
            }}
          />
        )}
      </div>
      <div className="transport">
        {controls}
        {!mini && progress}
      </div>
      <div className="tools">
        {!mini && (
          <>
            <Icon
              icon={Mic2}
              label={tr('Şarkı sözleri', 'Lyrics')}
              onClick={() => setModal('now')}
              disabled={!lyricTrack}
            />
            <Icon
              icon={ListMusic}
              label={labels.queue}
              active={page === 'queue'}
              onClick={() => go('queue')}
            />

            <Icon
              icon={prefs.volume ? Volume2 : VolumeX}
              label={tr('Ses', 'Volume')}
              onClick={() => {
                if (prefs.volume) ref.current.vol = prefs.volume
                update({ volume: prefs.volume ? 0 : ref.current.vol || 0.7 })
              }}
            />
            <Range
              label={tr('Ses seviyesi', 'Volume level')}
              value={prefs.volume}
              change={(volume) => update({ volume })}
            />
          </>
        )}
        <Icon
          icon={mini ? Maximize2 : PictureInPicture2}
          label={mini ? tr('Büyüt', 'Expand') : tr('Mini oynatıcı', 'Mini player')}
          onClick={switchMini}
        />
      </div>
    </footer>
  )

  const close = () => setModal('')
  const signOut = (switching = false) => {
    setMenu(false)
    setCSV(null)
    setReport(null)
    if (resumeKey && !switching) {
      localStorage.removeItem(resumeKey)
      localStorage.removeItem(resumeKey + ':time')
    }
    ref.current.restored = null
    closePane()
    go('home')
    cloud.logout(switching)
  }
  const dialogs = {
    edit: <Editor cloud={cloud} item={edit} close={close} />,
    removal: <Removal cloud={cloud} item={selected} go={go} close={close} />,
    cinema: <Story {...{ stats, tr, log, close, period }} />,
    sleep: (
      <>
        <h2>{timer}</h2>
        {[0, 15, 30, 45, 60, 90, -1].map((n) => (
          <div key={n}>
            {more(
              Moon,
              n === -1
                ? tr('Şarkı sonunda', 'End of track')
                : n
                  ? n + tr(' dakika', ' minutes')
                  : tr('Kapalı', 'Off'),
              () => setTimer(n <= 0 ? n : Date.now() + n * 60000),
            )}
          </div>
        ))}
      </>
    ),
    sound: (
      <>
        <h2>{sound}</h2>
        <div className="eqTitle">
          <b>{tr('Ekolayzer', 'Equalizer')}</b>
          <button
            className="chip"
            onClick={() => update({ eq: curves.Flat })}
            disabled={!prefs.eq.some(Boolean)}
          >
            {tr('Sıfırla', 'Reset')}
          </button>
        </div>
        <select
          aria-label="EQ"
          value={Object.keys(curves).find((k) => curves[k].join() === prefs.eq.join()) || ''}
          onChange={(e) => update({ eq: curves[e.target.value] })}
        >
          <option disabled value="">
            {tr('Özel', 'Custom')}
          </option>
          {Object.keys(curves).map((k) => (
            <option value={k} key={k}>
              {k === 'Flat' ? tr('Düz · filtre kapalı', 'Flat · bypass') : k}
            </option>
          ))}
        </select>
        <div className="eq">
          {['60 Hz', '230 Hz', '910 Hz', '3.6 kHz', '14 kHz'].map((name, i) => (
            <label key={name}>
              {name}
              <Range
                label={name}
                value={prefs.eq[i]}
                min={-12}
                max={12}
                step={1}
                change={(v) => update({ eq: prefs.eq.map((s, j) => (j === i ? v : s)) })}
              />
              <span>{prefs.eq[i]} dB</span>
            </label>
          ))}
        </div>
        {toggleOption('normalize', tr('Ses düzeyini dengele', 'Normalize volume'))}
        {toggleOption('smart', tr('Akıllı geçiş', 'Smart mix'))}
        <label className="setting">
          Crossfade{' '}
          <Range
            label="Crossfade"
            value={prefs.fade || (prefs.smart ? 6 : 0)}
            max={12}
            step={1}
            change={(fade) => update({ fade, smart: !!fade && prefs.smart })}
          />
          {prefs.fade || (prefs.smart ? 6 : 0)} s
        </label>
        {more(
          Moon,
          timer,
          () => setModal('sleep'),
          sleep > 0 ? new Date(sleep).toLocaleTimeString() : sleep === -1 ? '✓' : '',
        )}
        {transitions.length > 0 && section(tr('Son geçişler', 'Recent transitions'))}
        {transitions.map((x, i) => (
          <p key={i}>
            {x.from} → {x.to} · {x.mode}
          </p>
        ))}
      </>
    ),
    now: lyricTrack && (
      <div className="now">
        <div>
          {cover(lyricTrack)}
          <h2>{lyricTrack.title}</h2>
          <p>{artist(lyricTrack)}</p>
          {progress}
          {controls}

          <div className="translationBox">
            <select
              aria-label={tr('Kaynak dil', 'Source language')}
              disabled={!original.length}
              value={sourceLang}
              onChange={(e) => setSourceLang(e.target.value)}
            >
              <option value="">
                {tr('Algıla', 'Detect')}
                {pack?.from ? ' · ' + languageNames[pack.from] : ''}
              </option>
              {Object.entries(languageNames).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>{' '}
            →
            <select
              aria-label={tr('Sözlerin dili', 'Lyrics language')}
              value={language}
              disabled={!original.length}
              onChange={(e) => setLanguage(e.target.value)}
            >
              <option value="">{tr('Orijinal', 'Original')}</option>
              {Object.entries(languageNames).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          {pack?.bytes > 0 && approved !== pack.key ? (
            <button className="chip" onClick={() => setApproved(pack.key)}>
              {tr('Dil paketini indir', 'Download language pack')} · {(pack.bytes / 1e6).toFixed(1)} MB
            </button>
          ) : null}
          {pack?.error && (
            <button className="chip" onClick={() => setRetry((n) => n + 1)}>
              {tr('Tekrar dene', 'Retry')}
            </button>
          )}
          <p>{tr('Çeviri bu cihazda yapılır.', 'Translation runs on this device.')}</p>
          {lyricStatus && <p>{lyricStatus}</p>}
        </div>
        <div className="lyrics">
          {lines.length ? (
            lines.map((l, i) => (
              <button
                key={i}
                className={i === activeLine ? 'active' : ''}
                onClick={() => l.time !== null && seek(l.time)}
              >
                {l.body}
              </button>
            ))
          ) : (
            <button
              className="chip"
              onClick={() =>
                api.lyrics(lyricTrack).then((t) => {
                  setOriginal(lyrics(t))
                  setLyricStatus(t ? '' : tr('Söz bulunamadı', 'Lyrics unavailable'))
                })
              }
            >
              {tr('Sözleri ara', 'Find lyrics')}
            </button>
          )}
        </div>
      </div>
    ),
  }
  return (
    <div
      className={
        'app ' +
        api.platform +
        ' ' +
        theme +
        (prefs.tone === 'mono' ? ' monochrome' : ' adaptive') +
        (mini ? ' mini' : '')
      }
      style={{ '--hue': 170 + art, '--sat': prefs.tone === 'mono' ? '0%' : '68%' }}
    >
      {!mini && (
        <>
          <div
            className={modal === 'cinema' ? 'main behindStory' : 'main'}
            inert={modal === 'cinema' || (!!pane && !pane.hidden)}
          >
            <header>
              <button className="wordmark" onClick={() => go('home')}>
                <Mark />
                <span>
                  VOID <small>MUSIC</small>
                </span>
              </button>
              <div className="search">
                <Search size={17} />
                <input
                  ref={search}
                  value={q}
                  placeholder={tr('Şarkı, sanatçı veya liste ara', 'Search songs, artists or playlists')}
                  onChange={(e) => {
                    setQ(e.target.value)
                    if (e.target.value && page !== 'search') go('search')
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') go('search')
                  }}
                />
                {q ? (
                  <Icon label={tr('Temizle', 'Clear')} icon={X} size={14} onClick={() => go('home')} />
                ) : (
                  <kbd>{key}F</kbd>
                )}
              </div>
              <div className="accountTools">
                {status && (
                  <button className="chip" onClick={() => go('downloads')}>
                    <ArrowDownToLine size={14} />
                    {status}
                  </button>
                )}
                {!cloud.linked && (
                  <button className="login" onClick={cloud.directLogin} disabled={cloud.busy}>
                    {tr('YouTube Music girişi', 'YouTube Music sign in')}
                    <ChevronRight size={14} />
                  </button>
                )}
                <Icon icon={Moon} label={timer} active={!!sleep} onClick={() => setModal('sleep')} />
                <div className="userMenu">
                  <button
                    aria-label={tr('Profil', 'Profile')}
                    aria-expanded={accountMenu}
                    onClick={() => setMenu(!accountMenu)}
                  >
                    <Avatar profile={cloud.profile} />
                  </button>
                  {accountMenu && (
                    <>
                      <div className="dismiss" onClick={() => setMenu(false)} />
                      <div className="popover">
                        <strong>{cloud.profile?.name || 'Void'}</strong>
                        <button onClick={() => go('profile')}>
                          {tr('Profili görüntüle', 'View profile')}
                        </button>
                        {cloud.linked ? (
                          <>
                            <button
                              onClick={() => {
                                setMenu(false)
                                cloud.refresh()
                              }}
                            >
                              {tr('Eşitle', 'Sync')}
                            </button>
                            <button disabled={cloud.busy} onClick={() => signOut(true)}>
                              {tr('Kanal seç', 'Choose channel')}
                            </button>
                            <button disabled={cloud.busy} onClick={() => signOut()}>
                              {tr('Oturumu kapat', 'Sign out')}
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => {
                              setMenu(false)
                              cloud.directLogin()
                            }}
                          >
                            YouTube Music {tr('girişi', 'sign in')}
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </header>
            <Sidebar {...{ tr, nav, cloud, lists, go, page, setModal, labels }} create={create} />
            <main ref={scroll} key={page}>
              {!['home', 'archive', 'discover', 'cloud'].includes(page) && (
                <div className="actions subnav">
                  <Icon
                    icon={ChevronLeft}
                    label={tr('Geri', 'Back')}
                    disabled={!pos}
                    onClick={() => {
                      setPos(pos - 1)
                      setQ('')
                    }}
                  />
                  <Icon
                    icon={ChevronRight}
                    label={tr('İleri', 'Forward')}
                    disabled={pos === trail.length - 1}
                    onClick={() => {
                      setPos(pos + 1)
                      setQ('')
                    }}
                  />
                </div>
              )}
              {page === 'search' ? searchPage : sections[page] || trackPage}
            </main>
            <RightPanel
              showReleases={showReleases}
              cloud={cloud}
              openCollection={openCollection}
              picks={picks}
              searchMusic={searchMusic}
              stream={remote}
              {...{
                tr,
                go,
                current,
                items,
                tracks,
                playing,
                start,
                toggle,
                cover,
                heart,
                artist,
                labels,
                lines,
                activeLine,
                seek,
                setModal,
                prefs,
                update,
              }}
            />
          </div>
        </>
      )}
      {pane ? <MusicPane {...{ pane, tr, close: closePane }} /> : player}
      <CloudPicker cloud={cloud} />
      <input
        type="file"
        hidden
        ref={csv}
        accept=".csv"
        onChange={async (e) => {
          const file = e.target.files[0]
          if (file) importRows(file.name.replace(/\.csv$/i, ''), readCSV(await file.text()))
          e.target.value = ''
        }}
      />
      {modal && !mini && (
        <div
          className={modal === 'cinema' ? 'shade cinemaShade' : 'shade'}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModal('')
          }}
        >
          <div role="dialog" className={'dialog ' + modal} key={modal}>
            <div className="close">
              <Icon icon={X} label={tr('Kapat', 'Close')} onClick={() => setModal('')} />
            </div>
            {dialogs[modal]}
          </div>
        </div>
      )}

      {listMenu.menu && <ListMenu state={listMenu} cloud={cloud} ask={ask} edit={editList} />}
      {message && (
        <div role="status" className="toast">
          {message}
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')).render(<App />)
