import React, { useState, useEffect, useRef } from 'react'
import {
  Heart,
  Download,
  Plus,
  ArrowUpRight,
  Play,
  Music2,
  Import,
  Disc3,
  Pause,
  ChevronRight,
  Trash2,
  Pencil,
  Check,
  Clock3,
  Search,
  ArrowDownAZ,
  List,
  LayoutGrid,
  ArrowDownUp,
  History,
} from 'lucide-react'
export function Art({ src, name = '', className = '' }) {
  const [failed, set] = useState('')
  const valid = src && src !== failed
  return (
    <span className={'musicArt ' + className}>
      {valid ? (
        <img src={src} alt="" referrerPolicy="no-referrer" onError={() => set(src)} />
      ) : (
        <i aria-hidden="true">{(name || '').trim().slice(0, 1).toLocaleUpperCase() || <Disc3 size={22} />}</i>
      )}
    </span>
  )
}
export function Grid({ entries, open, kind, listProps }) {
  return (
    <div className={'coverGrid ' + kind}>
      {entries.map((v, i) => (
        <button
          type="button"
          {...listProps?.(v)}
          key={v.id}
          onClick={() => open(v)}
          style={{ '--offset': i * 29 + 'deg' }}
        >
          <div className="jacket">
            <Art src={v.art} name={v.name} />
            <i>
              <ArrowUpRight size={18} />
            </i>
          </div>
          <b>{v.name}</b>
          <small>{v.subtitle || v.artist}</small>
        </button>
      ))}
    </div>
  )
}
export function Shelf({
  cloud,
  tab,
  openCollection,
  renderRows,
  create,
  go,
  archive = false,
  recentLists = [],
}) {
  const { tr, linked } = cloud
  useEffect(() => {
    if (linked && !cloud.loaded[tab]) cloud.read(tab)
  }, [tab, linked])
  const [filter, setFilter] = useState(''),
    [sort, setSort] = useState('default'),
    [layout, setLayout] = useState('grid')
  const text = filter.trim().toLocaleLowerCase()
  const entries = (cloud[tab] || []).filter((t) =>
    [t.name, t.title, t.artist].some((n) => n?.toLocaleLowerCase().includes(text)),
  )
  const rank = (id) => (recentLists.includes(id) ? recentLists.indexOf(id) : Infinity)
  if (sort === 'alpha') entries.sort((a, b) => (a.name || a.title).localeCompare(b.name || b.title))
  if (sort === 'recent') entries.sort((a, b) => rank(a.id) - rank(b.id))
  const props = tab === 'lists' ? (v) => cloud.listProps(v, () => setSort('default')) : null
  const open = (v) => (tab === 'lists' ? cloud.show(v) : openCollection(v))

  if (!linked)
    return (
      <div className="blank">
        <Music2 />
        <p>{tr('Kitaplığını görmek için hesabını bağla.', 'Sign in to view your library.')}</p>
        <button className="chip" onClick={cloud.directLogin}>
          YouTube Music {tr('girişi', 'sign in')}
        </button>
      </div>
    )
  return (
    <>
      {tab === 'lists' && !archive && (
        <div className="actions">
          <button className="chip" onClick={() => create()}>
            <Plus size={15} />
            {tr('Yeni liste', 'New playlist')}
          </button>
          <button className="chip" onClick={() => go('spotify')}>
            <Import size={15} />
            {tr('Spotify’dan aktar', 'Import Spotify')}
          </button>
        </div>
      )}
      {archive && (
        <div className="shelfControls">
          <label>
            <Search size={16} />
            <input
              placeholder={tr('Arşivde ara', 'Search library')}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </label>
          <ArrowDownUp size={15} />
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label={tr('Sıralama', 'Sort')}>
            <option value="default">{tr('Kitaplık sırası', 'Library order')}</option>
            <option value="alpha">A – Z</option>
            {tab === 'lists' && <option value="recent">{tr('Son dinlenenler', 'Recently played')}</option>}
          </select>
          {tab !== 'songs' && (
            <div>
              {[
                ['grid', LayoutGrid, tr('Kapaklar', 'Grid')],
                ['rows', List, tr('Liste', 'List')],
              ].map(([k, I, t]) => (
                <button key={k} aria-label={t} aria-pressed={layout === k} onClick={() => setLayout(k)}>
                  <I size={16} />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {entries.length ? (
        tab === 'songs' ? (
          renderRows(entries)
        ) : layout === 'rows' ? (
          <div className="libraryRows">
            {entries.map((v) => (
              <button {...props?.(v)} key={v.id} onClick={() => open(v)}>
                <Art src={v.art} name={v.name} />
                <b>{v.name}</b>
                <small>{v.subtitle || v.artist}</small>
                <ChevronRight size={16} />
              </button>
            ))}
          </div>
        ) : (
          <Grid listProps={props} kind={tab} entries={entries} open={open} />
        )
      ) : cloud.loaded[tab] === 'error' ? (
        <button className="chip" onClick={() => cloud.read(tab, true)}>
          {tr('Yeniden dene', 'Retry')}
        </button>
      ) : (
        <p>
          {text
            ? tr('Eşleşme bulunamadı.', 'No matches.')
            : cloud.loaded[tab]
              ? tr('Kitaplığında henüz içerik yok.', 'Nothing in your library yet.')
              : tr('Yükleniyor…', 'Loading…')}
        </p>
      )}
    </>
  )
}
export function Archive({ cloud, go, create, tracks, recentLists, openCollection, renderRows, history }) {
  const { tr, lists } = cloud
  const recent = recentLists.map((id) => lists.find((l) => l.id === id)).find(Boolean)
  const last = recent || history[0]
  const name = last?.name || last?.title || tr('Dinleme geçmişi', 'History')
  const [tab, set] = useState('lists')
  return (
    <div className="vault">
      <div className="vaultHead">
        <h1>{tr('Arşiv', 'Library')}</h1>
        {cloud.linked && (
          <>
            <button className="chip" onClick={() => go('spotify')}>
              <Import size={15} />
              {tr('Spotify’dan aktar', 'Import from Spotify')}
            </button>
            <button className="primary" onClick={() => create()}>
              <Plus size={16} />
              {tr('Yeni liste', 'New playlist')}
            </button>
          </>
        )}
      </div>
      <div className="quickAccess">
        <button
          className="resumeTile"
          {...cloud.listProps(recent)}
          onClick={() => (recent ? cloud.show(recent) : last ? cloud.play(last, history) : go('history'))}
        >
          <span className="recordCase">
            <Art src={last?.art || cloud.samples[recent?.id]?.[0]?.art} name={last ? name : ''} />
          </span>
          <span className="resumeText">
            <small>{last ? tr('Son dinlediğin', 'Last played') : tr('Son dinlenenler', 'Recent')}</small>
            <b>{name}</b>
            <span>
              {last ? <Play size={13} fill="currentColor" /> : <History size={15} />}
              {recent
                ? tr('Listeyi aç', 'Open playlist')
                : last
                  ? tr('Tekrar çal', 'Play again')
                  : tr('Geçmişi aç', 'View history')}
            </span>
          </span>
        </button>
        {[
          [Heart, 'likes', tr('Favoriler', 'Favourites'), cloud.likes.length],
          [Download, 'downloads', tr('İndirilenler', 'Downloads'), tracks.length],
        ].map(([I, key, title, n]) => (
          <button className="quickLink" key={key} onClick={() => go(key)}>
            <i>
              <I size={21} fill={key === 'likes' ? 'currentColor' : 'none'} />
            </i>
            <span>
              <b>{title}</b>
              <small>
                {n} {tr('şarkı', 'tracks')}
              </small>
            </span>
            <ChevronRight size={16} />
          </button>
        ))}
      </div>
      <div className="feedTabs">
        {[
          ['lists', tr('Listelerim', 'Playlists')],
          ['artists', tr('Sanatçılar', 'Artists')],
          ['albums', tr('Albümler', 'Albums')],
          ['songs', tr('Şarkılar', 'Songs')],
        ].map(([k, v]) => (
          <button aria-pressed={tab === k} key={k} onClick={() => set(k)}>
            {v}
          </button>
        ))}
      </div>
      <Shelf
        key={tab}
        archive
        recentLists={recentLists}
        {...{ cloud, go, tab, create, openCollection, renderRows }}
      />
    </div>
  )
}
export function ListView({ cloud, go, edit, renderRows, downloadAll, ask }) {
  const { tr, selection: s, rows } = cloud
  const item = cloud.lists.find((l) => l.id === s.id)
  if (!item)
    return (
      <button className="chip" onClick={() => go('archive')}>
        {tr('Arşive dön', 'Return to library')}
      </button>
    )
  const own = s.removal === 'delete'
  return (
    <>
      <div className="listHead" {...cloud.listProps(item)}>
        {item.art || rows[0]?.art ? <img src={item.art || rows[0]?.art} /> : <Disc3 size={66} />}
        <div>
          <small>{tr('Çalma listesi', 'Playlist')}</small>
          <h1>{item.name}</h1>
          <span>
            {s.pending
              ? tr('Yükleniyor…', 'Loading…')
              : rows.length +
                tr(' şarkı', ' tracks') +
                ' · ' +
                rows.filter(cloud.hasDownload).length +
                tr(' cihazda', ' on device')}
          </span>
        </div>
      </div>
      <div className="actions wrap">
        {!!rows.length && (
          <>
            <button className="primary" onClick={() => cloud.play(rows[0], rows)}>
              <Play size={16} />
              {tr('Çal', 'Play')}
            </button>
            <button className="chip" disabled={s.pending || s.failed} onClick={() => downloadAll(rows, item)}>
              <Download size={15} />
              {tr('Tümünü indir', 'Download all')}
            </button>
          </>
        )}
        {own && (
          <button className="chip" onClick={() => edit(item)}>
            <Pencil size={15} />
            {tr('Düzenle', 'Edit')}
          </button>
        )}
        {s.removal && (
          <button
            className="chip danger"
            disabled={cloud.busy}
            onClick={() => ask({ ...item, action: s.removal })}
          >
            <Trash2 size={15} />
            {own ? tr('Listeyi sil', 'Delete playlist') : tr('Arşivden kaldır', 'Remove from library')}
          </button>
        )}
      </div>
      {s.failed && (
        <button className="chip" onClick={() => cloud.open(item.id, true)}>
          {tr('Tekrar dene', 'Retry')}
        </button>
      )}
      {renderRows(rows, own)}
    </>
  )
}
function Crop({ bmp, tr, done }) {
  const el = useRef(),
    drag = useRef()
  const [zoom, change] = useState(1),
    [at, move] = useState({ x: bmp.width / 2, y: bmp.height / 2 })
  const size = Math.min(bmp.width, bmp.height) / zoom
  const x = Math.max(0, Math.min(bmp.width - size, at.x - size / 2)),
    y = Math.max(0, Math.min(bmp.height - size, at.y - size / 2))
  useEffect(() => {
    const ctx = el.current.getContext('2d')
    ctx.fillStyle = '#111'
    ctx.fillRect(0, 0, 600, 600)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bmp, x, y, size, size, 0, 0, 600, 600)
  }, [bmp, x, y, size])
  useEffect(() => () => bmp.close(), [bmp])
  return (
    <div className="cropBox">
      <h2>{tr('Kapağı kırp', 'Crop cover')}</h2>
      <canvas
        width="600"
        height="600"
        ref={el}
        onPointerDown={(e) => {
          el.current.setPointerCapture(e.pointerId)
          drag.current = { x: x + size / 2, y: y + size / 2, startX: e.clientX, startY: e.clientY }
        }}
        onPointerMove={(e) => {
          if (!drag.current || !el.current.hasPointerCapture(e.pointerId)) return
          const d = drag.current,
            k = size / el.current.clientWidth
          move({ x: d.x + (d.startX - e.clientX) * k, y: d.y + (d.startY - e.clientY) * k })
        }}
        onLostPointerCapture={() => (drag.current = null)}
      />
      <input
        type="range"
        aria-label={tr('Yakınlaştır', 'Zoom')}
        min={1}
        max={5}
        step={0.01}
        value={zoom}
        onChange={(e) => {
          move({ x: x + size / 2, y: y + size / 2 })
          change(+e.target.value)
        }}
      />
      <div className="cropActions">
        <button className="chip" onClick={() => done()}>
          {tr('Vazgeç', 'Cancel')}
        </button>
        <button className="primary" onClick={() => done(el.current.toDataURL('image/jpeg', 0.88))}>
          {tr('Uygula', 'Apply')}
        </button>
      </div>
    </div>
  )
}
export function Editor({ cloud, item, close }) {
  const { tr } = cloud
  const [name, setName] = useState(item.name || ''),
    [cover, setCover] = useState(null),
    [bmp, setBmp] = useState(null)
  async function image(e) {
    const file = e.target.files[0]
    if (!file) return
    try {
      if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 12000000) throw Error()
      e.target.value = ''
      setBmp(await createImageBitmap(file))
    } catch {
      cloud.toast(tr('PNG, JPG veya WebP seç. En fazla 12 MB.', 'Choose PNG, JPG or WebP up to 12 MB.'))
    }
  }
  if (bmp)
    return (
      <Crop
        bmp={bmp}
        tr={tr}
        done={(v) => {
          if (v) setCover(v)
          setBmp(null)
        }}
      />
    )
  return (
    <form
      className="editor"
      onSubmit={async (e) => {
        e.preventDefault()
        if (item.coverOnly) {
          if (cover && cloud.coverOnly(item.id, cover)) close()
          return
        }
        const result = await cloud.write(item.id ? 'rename' : 'create', {
          name: name.trim(),
          playlist: item.id,
          cover,
          videos: item.videos,
        })
        if (result) {
          close()
          if (!item.id) cloud.show(result)
        }
      }}
    >
      <h2>
        {item.coverOnly
          ? tr('Kapağı değiştir', 'Change cover')
          : item.id
            ? tr('Listeyi düzenle', 'Edit playlist')
            : tr('Yeni liste', 'New playlist')}
      </h2>
      <label>
        {cover || item.art ? <img src={cover || item.art} /> : <Plus />}
        {tr('Kapak seç', 'Choose cover')}
        <input type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={image} />
      </label>
      <input
        hidden={item.coverOnly}
        autoFocus={!item.coverOnly}
        required={!item.coverOnly}
        className="text"
        maxLength={100}
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={tr('Liste adı', 'Playlist name')}
      />
      <p>
        {tr(
          'Liste YouTube Music hesabına kaydedilir. Seçtiğin kapak bu cihazda görünür.',
          'Saved to YouTube Music. Custom artwork appears on this device.',
        )}
      </p>
      <button className="primary" disabled={cloud.busy || !name.trim() || (item.coverOnly && !cover)}>
        {item.id ? tr('Kaydet', 'Save') : tr('Oluştur', 'Create')}
      </button>
    </form>
  )
}
export function Removal({ cloud, item, go, close }) {
  const { tr } = cloud,
    own = item.action === 'delete'
  return (
    <>
      <h2>
        {own
          ? tr('Liste kalıcı olarak silinsin mi?', 'Permanently delete playlist?')
          : tr('Arşivden kaldırılsın mı?', 'Remove from library?')}
      </h2>
      <strong>{item.name}</strong>
      <p>
        {own
          ? tr(
              'Bu liste Void ve YouTube Music hesabından kalıcı olarak silinecek. Bu işlem geri alınamaz.',
              'Permanently delete this playlist from Void and YouTube Music. This cannot be undone.',
            )
          : tr(
              'Liste Void ve YouTube Music arşivinden kaldırılacak. Listeyi oluşturan kişinin hesabında kalacak.',
              'This removes the playlist from Void and YouTube Music. The original stays with its creator.',
            )}
      </p>
      <div className="actions">
        <button className="chip" disabled={cloud.busy} onClick={close}>
          {tr('Vazgeç', 'Cancel')}
        </button>
        <button
          className="primary erase"
          disabled={cloud.busy}
          onClick={async () => {
            if (await cloud.write(item.action, { playlist: item.id, confirmed: true })) {
              close()
              go('archive')
            }
          }}
        >
          {own ? tr('Kalıcı olarak sil', 'Delete permanently') : tr('Kaldır', 'Remove')}
        </button>
      </div>
    </>
  )
}
