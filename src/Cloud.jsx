import React, { useEffect, useRef, useState } from 'react'
import {
  Play,
  Download,
  CircleCheck,
  Plus,
  Trash2,
  Heart,
  RefreshCw,
  Pencil,
  GripVertical,
  Cloud,
  ListMusic,
  Check,
  ChevronLeft,
  Disc3,
  Search,
} from 'lucide-react'
const api = window.desktop
const yt = (action, id) => api.account('youtube', action, id)

const empty = {
  profile: null,
  linked: false,
  checked: false,
  lists: [],
  likes: [],
  songs: [],
  albums: [],
  artists: [],
  history: [],
  loaded: {},
  samples: {},
}
const decorate = (l) => ({ ...l, art: localStorage.getItem('cover:' + l.id) || l.art })
export function useCloud(tr, toast) {
  const [state, set] = useState(empty),
    [busy, setBusy] = useState(false),
    [target, setTarget] = useState(null)
  const [selection, select] = useState({ rows: [] }),
    [error, setError] = useState('')
  const cache = useRef(new Map()),
    ref = useRef({ epoch: 0, generation: 0 })
  const r = ref.current
  const fail = () => {
    const message = tr(
      'İşlem tamamlanamadı. Bağlantıyı ve oturumu kontrol et.',
      'Could not complete. Check connection and account.',
    )
    toast(message)
    setError(message)
  }
  async function read(key, force = false) {
    const token = r.epoch
    if (!force && state.loaded[key]) return
    const version = (r[key] = (r[key] || 0) + 1)
    try {
      let value = await yt(key)
      if (token !== r.epoch || version !== r[key]) return
      if (key === 'lists') {
        value = value.map(decorate)
        const ids = new Set(value.map((l) => l.id))
        for (const id of cache.current.keys()) if (!ids.has(id)) cache.current.delete(id)
        set((prev) => ({
          ...prev,
          samples: Object.fromEntries(Object.entries(prev.samples).filter(([id]) => ids.has(id))),
        }))
        if (!r.sampled) {
          r.sampled = true
          const recent = value.slice(0, 3)
          ;(async () => {
            for (const list of recent) {
              if (token !== r.epoch || version !== r.lists) return
              try {
                const rows = await yt('sample', list.id)
                if (
                  Array.isArray(rows) &&
                  token === r.epoch &&
                  version === r.lists &&
                  !cache.current.has(list.id)
                )
                  set((prev) => ({ ...prev, samples: { ...prev.samples, [list.id]: rows } }))
              } catch {}
            }
          })()
        }
      }
      set((prev) => ({ ...prev, [key]: value, loaded: { ...prev.loaded, [key]: true }, time: Date.now() }))
    } catch {
      if (token === r.epoch && version === r[key]) {
        set((prev) => ({ ...prev, loaded: { ...prev.loaded, [key]: 'error' } }))
        setError(tr('Bazı bilgiler güncellenemedi.', 'Some items could not be updated.'))
      }
    }
  }
  async function open(id, force = false) {
    const generation = ++r.generation
    r.selected = id
    if (!id) {
      select({ rows: [] })
      return
    }
    const saved = cache.current.get(id)
    if (!force || !saved) select({ id, rows: state.samples[id] || [], ...saved, pending: !saved })
    if (saved && !force && Date.now() - saved.at < 90000) return
    const epoch = r.epoch
    try {
      const data = { ...(await yt('items', id)), at: Date.now() }
      if (epoch !== r.epoch || generation !== r.generation) return
      if (cache.current.size >= 18) cache.current.delete(cache.current.keys().next().value)
      cache.current.set(id, data)
      select({ id, ...data })
      set((prev) => ({ ...prev, samples: { ...prev.samples, [id]: data.rows.slice(0, 80) } }))
    } catch {
      if (generation === r.generation) {
        select({ id, rows: [], ...saved, failed: true })
        fail()
      }
    }
  }
  function reset() {
    r.sampled = false
    r.epoch++
    r.generation++
    r.selected = null
    cache.current.clear()
    set(empty)
    select({ rows: [] })
    setTarget(null)
    setError('')
  }
  async function refresh() {
    const epoch = r.epoch
    try {
      const linked = await yt('status')
      if (epoch !== r.epoch) return
      if (!linked) {
        if (state.linked) reset()
        set((p) => ({ ...p, checked: true }))
        return
      }
      set((p) => ({ ...p, checked: true, linked: true }))
      setError('')
      if (!r.selected) cache.current.clear()
      const keys = new Set(['profile', 'lists', 'history', 'likes', ...Object.keys(state.loaded)])
      if (r.selected) {
        for (const key of cache.current.keys()) if (key !== r.selected) cache.current.delete(key)
        open(r.selected, true)
      }
      await Promise.all([...keys].map((k) => read(k, true)))
    } catch {
      fail()
    }
  }
  r.refresh = refresh
  useEffect(() => {
    r.refresh()
    const t = setInterval(() => r.refresh(), 300000)
    const focus = () => {
      if (Date.now() - (r.focus || 0) > 90000) {
        r.focus = Date.now()
        r.refresh()
      }
    }
    window.addEventListener('focus', focus)
    return () => {
      clearInterval(t)
      window.removeEventListener('focus', focus)
    }
  }, [])
  async function run(fn) {
    if (r.lock) return
    r.lock = true
    setBusy(true)
    setError('')
    try {
      return await fn()
    } catch {
      fail()
    } finally {
      r.lock = false
      setBusy(false)
    }
  }
  const directLogin = () =>
    run(async () => {
      if (await yt('direct')) await refresh()
    })
  const logout = (switching = false) =>
    run(async () => {
      if (switching) {
        const ok = await yt('switchChannel')
        if (ok) {
          reset()
          await r.refresh()
        }
        return
      }
      await yt('logout')
      reset()
    })
  const write = (action, data) =>
    run(async () => {
      const { cover, ...payload } = data
      const result = await yt(action, payload)
      if (!result) throw Error()
      setTarget(null)
      if (action === 'rate') {
        if (state.loaded.songs) read('songs', true)
        r.likes = (r.likes || 0) + 1
        set((p) => ({
          ...p,
          likes: [...(data.like ? [data.row] : []), ...p.likes.filter((t) => t.id !== data.video)],
        }))
      } else if (['add', 'remove', 'move'].includes(action)) {
        cache.current.delete(data.playlist)
        if (r.selected === data.playlist) await open(data.playlist, true)
      } else {
        r.lists = (r.lists || 0) + 1
        const remove = ['delete', 'unsave'].includes(action)
        if (remove) {
          set((p) => {
            const samples = { ...p.samples }
            delete samples[data.playlist]
            return { ...p, samples }
          })
          cache.current.delete(data.playlist)
          localStorage.removeItem('cover:' + data.playlist)
          if (r.selected === data.playlist) open(null)
        }
        if (cover) {
          try {
            localStorage.setItem('cover:' + (result.id || data.playlist), cover)
          } catch {
            toast(tr('Kapak kaydedilemedi', 'Cover storage full'))
          }
        }
        set((p) => {
          const lists = p.lists
            .filter((l) => !remove || l.id !== data.playlist)
            .map((l) =>
              l.id === data.playlist && action === 'rename' ? decorate({ ...l, name: data.name }) : l,
            )
          if (action === 'create') lists.unshift(decorate(result))
          if (action === 'save' && !lists.some((l) => l.id === data.playlist))
            lists.unshift(decorate(data.row))
          return { ...p, lists }
        })
      }
      if (!cover) toast(tr('YouTube Music hesabın güncellendi.', 'YouTube Music account updated.'))
      return result
    })
  return {
    ...state,
    coverOnly: (id, cover) => {
      try {
        localStorage.setItem('cover:' + id, cover)
        set((p) => ({ ...p, lists: p.lists.map((v) => (v.id === id ? { ...v, art: cover } : v)) }))
        return true
      } catch {
        toast(tr('Kapak kaydedilemedi', 'Cover storage full'))
        return false
      }
    },
    read,
    refresh,
    directLogin,
    logout,
    open,
    write,
    busy,
    error,
    target,
    setTarget,
    selection,
    current: selection.id,
    rows: selection.rows,
    tr,
    toast,
  }
}
function Setup({ provider, tr, toast, connect, busy }) {
  const [client, setClient] = useState(''),
    [ready, setReady] = useState(false),
    [expand, setExpand] = useState(false)
  const google = provider === 'youtube'
  useEffect(() => {
    api.account(provider, 'configured').then(setReady)
  }, [provider])
  async function configure() {
    try {
      if (await api.account(provider, 'configure', client)) {
        setReady(true)
        setExpand(false)
        toast(tr('İstemci kaydedildi.', 'Client saved.'))
      }
    } catch {
      toast(tr('OAuth istemci bilgileri geçersiz.', 'Invalid OAuth client.'))
    }
  }
  return (
    <div className="setup">
      <button className="primary" disabled={busy} onClick={() => (ready ? connect() : setExpand(true))}>
        {google
          ? tr('Google ile giriş yap', 'Sign in with Google')
          : tr('Spotify ile giriş yap', 'Sign in with Spotify')}
      </button>
      {!ready && (
        <p>
          {tr(
            'Bu bağlantı yöntemi için OAuth istemcisi gerekiyor.',
            'This connection method needs an OAuth client.',
          )}
        </p>
      )}
      <details open={expand} onToggle={(e) => setExpand(e.target.open)}>
        <summary>{tr('Geliştirici ayarları', 'Developer settings')}</summary>
        {google ? (
          <p>
            {tr(
              'YouTube Data API v3 etkin bir Google Cloud projesinin masaüstü istemci JSON dosyasını seç.',
              'Choose a Google desktop client JSON with YouTube Data API v3 enabled.',
            )}
          </p>
        ) : (
          <>
            <p>{tr('Spotify yönlendirme adresi', 'Spotify redirect URI')}</p>
            <code>http://127.0.0.1:43821/callback</code>
            <input
              className="text"
              placeholder="Spotify Client ID"
              value={client}
              onChange={(e) => setClient(e.target.value.trim())}
            />
          </>
        )}
        <button className="chip" onClick={configure}>
          {google ? tr('JSON seç', 'Choose JSON') : tr('Kaydet', 'Save')}
        </button>
      </details>
    </div>
  )
}
export function CloudRows({ cloud, items, edit = false }) {
  const { tr, busy, current, write, setTarget } = cloud
  const drag = useRef(null)
  const liked = new Set(cloud.likes.map((t) => t.id))
  const [limit, setLimit] = useState(100)
  return (
    <>
      {items.slice(0, limit).map((t, i) => {
        const isLiked = liked.has(t.id)
        return (
          <div
            key={t.item || t.id + i}
            className="cloudRow"
            draggable={edit && !busy}
            onDragStart={() => (drag.current = t)}
            onDragEnd={() => (drag.current = null)}
            onDragOver={(e) => edit && e.preventDefault()}
            onDrop={(e) => {
              if (!edit || !drag.current) return
              e.preventDefault()
              const source = drag.current
              drag.current = null
              if (t.item !== source.item)
                write('move', {
                  playlist: current,
                  item: source.item,
                  video: source.id,
                  position: i,
                  before: items.filter((x) => x.item !== source.item)[i]?.item,
                })
            }}
          >
            {edit ? <GripVertical size={16} /> : <small>{i + 1}</small>}
            <button className="cloudSong track" onClick={() => cloud.play(t, items)}>
              <img
                className="resultArt"
                referrerPolicy="no-referrer"
                alt=""
                loading="lazy"
                src={t.art || 'https://i.ytimg.com/vi/' + t.id + '/mqdefault.jpg'}
              />
              <div>
                <b>{t.title}</b>
                <span>{t.artist}</span>
              </div>
              <Play size={16} />
            </button>
            {cloud.linked && (
              <>
                <button
                  className={'icon ' + (isLiked ? 'on' : '')}
                  disabled={busy}
                  title={tr('YouTube beğenisi', 'YouTube like')}
                  onClick={() => write('rate', { row: t, video: t.id, like: !isLiked })}
                >
                  <Heart size={18} fill={isLiked ? 'currentColor' : 'none'} />
                </button>
                <button
                  className="icon"
                  title={tr('Listeye ekle', 'Add to playlist')}
                  onClick={() => setTarget(t)}
                  disabled={busy}
                >
                  <Plus size={18} />
                </button>
              </>
            )}
            <button
              className="icon"
              title={
                cloud.hasDownload(t) ? tr('İndirmeyi kaldır', 'Remove download') : tr('İndir', 'Download')
              }
              onClick={() => cloud.download(t)}
            >
              {cloud.hasDownload(t) ? <CircleCheck size={17} /> : <Download size={17} />}
            </button>
            {edit && (
              <button
                className="icon"
                title={tr('Listeden çıkar', 'Remove from playlist')}
                disabled={busy}
                onClick={() => {
                  if (
                    window.confirm(
                      tr('YouTube listesinden çıkarılsın mı?', 'Remove from YouTube playlist?') +
                        '\n' +
                        t.title,
                    )
                  )
                    write('remove', { video: t.id, item: t.item, playlist: current })
                }}
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        )
      })}
      {items.length > limit && (
        <button className="chip" onClick={() => setLimit((v) => v + 100)}>
          {tr('Daha fazla', 'More')}
        </button>
      )}
    </>
  )
}
export function CloudPicker({ cloud }) {
  const { tr, lists, write, target, setTarget, busy } = cloud
  if (!target) return null
  return (
    <div className="shade" onClick={() => setTarget(null)}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <h2>{tr('Listeye ekle', 'Add to playlist')}</h2>
        <p>{target.title}</p>
        {!lists.length && <p>{tr('Önce bir liste oluştur.', 'Create a playlist in YouTube Music first.')}</p>}
        <button className="option" onClick={() => cloud.create(target)}>
          <Plus />
          {tr('Yeni liste', 'New playlist')}
        </button>
        {lists.map((l) => (
          <button
            className="option"
            key={l.id}
            {...cloud.listProps(l)}
            disabled={busy}
            onClick={() => write('add', { playlist: l.id, video: target.id })}
          >
            <Plus size={17} />
            {l.name}
          </button>
        ))}
        <button className="chip" onClick={() => setTarget(null)}>
          {tr('Kapat', 'Close')}
        </button>
      </div>
    </div>
  )
}
export function Spotify({ cloud, csvSource, openCSV }) {
  const { tr, toast } = cloud
  const [link, setLink] = useState('')
  const [lists, setLists] = useState(null),
    [busy, setBusy] = useState(false),
    [source, setSource] = useState(csvSource),
    [rows, setRows] = useState(csvSource?.rows || []),
    [matches, setMatches] = useState([]),
    [progress, setProgress] = useState('')
  const cancel = useRef(false)
  const sp = (action, id) => api.account('spotify', action, id)
  useEffect(
    () => () => {
      cancel.current = true
      sp('logout')
    },
    [],
  )
  async function run(fn) {
    setBusy(true)
    try {
      await fn()
    } catch {
      toast(
        tr(
          'İşlem yarıda kaldı. Bağlantıyı ve API kotasını kontrol et.',
          'Operation interrupted. Check connection and API quota.',
        ),
      )
    } finally {
      setBusy(false)
      setProgress('')
    }
  }
  const connect = () =>
    run(async () => {
      await sp('connect')
      setLists(await sp('lists'))
    })
  const load = (l) =>
    run(async () => {
      const tracks = await sp('items', l.id)
      setSource(l)
      setRows(tracks)
      setMatches([])
    })

  const match = () =>
    run(async () => {
      cancel.current = false
      const output = Array(rows.length)
      let index = 0,
        complete = 0
      async function worker() {
        while (index < rows.length && !cancel.current) {
          const i = index++,
            row = rows[i]
          const options = (
            await yt('publicSearch', row.artist + ' ' + row.title).catch(() => ({ rows: [] }))
          ).rows.slice(0, 5)
          output[i] = { row, options, chosen: options[0]?.id || '' }
          setProgress(++complete + ' / ' + rows.length)
        }
      }
      await Promise.all([worker(), worker(), worker()])
      if (!cancel.current) setMatches(output)
    })
  const publish = () =>
    run(async () => {
      const videos = matches.map((m) => m.chosen).filter(Boolean)
      const result = await cloud.write('create', { name: source.name.slice(0, 100), videos })
      if (result) {
        setMatches([])
        setRows([])
        setSource(null)
        cloud.show(result)
        toast(
          result.added +
            ' / ' +
            rows.length +
            tr(' şarkı YouTube Music’e aktarıldı.', ' songs transferred to YouTube Music.'),
        )
      }
    })
  return (
    <div className="service">
      <h1>{tr('Spotify’dan liste aktar', 'Import from Spotify')}</h1>
      <p>
        {tr(
          'Yalnızca seçtiğin liste okunur. Bu sayfadan ayrıldığında Spotify oturumu kapanır.',
          'Only the selected playlist is read. Leaving this page clears the Spotify session.',
        )}
      </p>
      {!lists && !source ? (
        <div className="account">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              run(async () => {
                const data = await sp('public', link)
                setSource({ name: data.name })
                setRows(data.rows)
                setMatches([])
              })
            }}
          >
            <input
              className="text"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder={tr('Spotify liste veya albüm bağlantısı', 'Spotify playlist or album link')}
            />
            <p>{tr('Herkese açık listelerin ilk 100 şarkısı', 'First 100 songs of a public playlist')}</p>
            <button className="chip" disabled={busy || !link.trim()}>
              {tr('Bağlantıyı içe aktar', 'Import link')}
            </button>
          </form>
          <Setup provider="spotify" {...{ tr, toast, connect, busy }} />
          <button className="chip" onClick={openCSV}>
            {tr('CSV dosyası seç', 'Choose CSV file')}
          </button>
        </div>
      ) : !source ? (
        [{ id: 'likes', name: tr('Beğenilen şarkılar', 'Liked songs') }, ...lists].map((l) => (
          <button className="option" key={l.id} disabled={busy} onClick={() => load(l)}>
            <Disc3 size={17} />
            {l.name}
          </button>
        ))
      ) : (
        <>
          <h2>
            {source.name} · {rows.length}
          </h2>
          <p>
            {tr(
              'Eşleşmeleri incele. Aktardığında YouTube Music hesabında gizli bir liste oluşur.',
              'Review matches, then transfer to a private YouTube Music playlist.',
            )}
          </p>
          <div className="actions wrap">
            <button className="chip" disabled={busy} onClick={() => setSource(null)}>
              {tr('Diğer listeler', 'Other playlists')}
            </button>
            {matches.length < rows.length && (
              <button className="primary" disabled={busy} onClick={match}>
                {tr('YouTube’da eşleştir', 'Match on YouTube')}
              </button>
            )}
            {matches.some((m) => m.chosen) && (
              <button className="primary" disabled={busy} onClick={publish}>
                {tr('YouTube Music’e aktar', 'Transfer to YouTube')}
              </button>
            )}
          </div>
          {matches.map((m, i) => (
            <label className="setting" key={i}>
              {m.row.artist} · {m.row.title}
              <select
                style={{ maxWidth: '52%' }}
                value={m.chosen}
                disabled={busy}
                onChange={(e) =>
                  setMatches((prev) => prev.map((a, j) => (j === i ? { ...a, chosen: e.target.value } : a)))
                }
              >
                <option value="">{tr('Atla', 'Skip')}</option>
                {m.options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.title} · {o.artist}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </>
      )}
      {busy && progress && (
        <button
          className="chip"
          onClick={() => {
            cancel.current = true
          }}
        >
          {tr('Durdur', 'Stop')}
        </button>
      )}
      {busy && <p>{progress || tr('Bağlantı bekleniyor…', 'Waiting for connection…')}</p>}
    </div>
  )
}
