import { Shelf } from './Library.jsx'
import React, { useState, useMemo, useEffect } from 'react'
import {
  ArrowUpRight,
  Heart,
  Play,
  Pause,
  Plus,
  ChevronRight,
  ChevronLeft,
  Music2,
  AudioLines,
  RefreshCw,
  Headphones,
  UserRound,
  Disc3,
  SlidersHorizontal,
  FolderPlus,
  Clock3,
  ListMusic,
  Globe,
  Ellipsis,
  Settings2,
  Cloud,
} from 'lucide-react'
import { fmt, recommendedReleases, normalize } from './model.mjs'

const api = window.desktop
const mixes = [
  [2, 'Gece sürüşü', 'Night drive', 'Synthwave', 'Retrowave'],
  [3, 'Derin odak', 'Deep focus', 'Ambient', 'Downtempo'],
  [4, 'Altın saat', 'Golden hour', 'Indie pop', 'Chillwave'],
  [5, 'Sakin sabahlar', 'Quiet mornings', 'Lo-fi', 'Acoustic'],
  [6, 'Sahne önü', 'Front row', 'Alternative', 'Indie rock'],
  [7, 'Şehir ritmi', 'City beats', 'Hip-hop', 'Jazz rap'],
  [8, 'Yeni bir gün', 'Fresh start', 'Dream pop', 'Indie'],
  [0, 'Sislerin içinde', 'Into the mist', 'Ambient', 'Piano'],
  [1, 'Gece frekansı', 'Night frequency', 'Electronic', 'Deep house'],
]

function Sleeve({ n }) {
  return (
    <span className="sleeve" aria-hidden="true" style={{ '--angle': n * 37 + 'deg' }}>
      <AudioLines />
    </span>
  )
}
export function Avatar({ profile }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [profile?.avatar])
  return (
    <span className="face">
      {profile?.avatar && !failed ? (
        <img referrerPolicy="no-referrer" alt="" src={profile.avatar} onError={() => setFailed(true)} />
      ) : (
        profile?.name?.slice(0, 1).toUpperCase() || <UserRound size={19} />
      )}
    </span>
  )
}
export function Sidebar({ tr, nav, cloud, lists, go, create, page, setModal, labels }) {
  return (
    <aside className="rail">
      <nav>{['home', 'discover', 'archive', 'recap'].map(nav)}</nav>
      <h4>{tr('Müziğin', 'Your music')}</h4>
      <nav>{['likes', 'history', 'library', 'downloads'].map(nav)}</nav>
      <h4>{tr('Çalma listelerin', 'Your playlists')}</h4>
      <div className="sideLists">
        {cloud.lists.map((l, i) => (
          <button
            key={l.id}
            {...cloud.listProps(l)}
            className={'sideList ' + (page === 'cloud' && cloud.current === l.id ? 'active' : '')}
            onClick={() => cloud.show(l)}
          >
            <i style={{ background: 'hsl(' + (i * 73 + 14) + ' 72% 68%)' }} />
            <b>{l.name}</b>
          </button>
        ))}
        <button className="createList" onClick={() => create()}>
          <span>
            <Plus size={14} strokeWidth={2.5} />
          </span>
          {tr('Yeni liste', 'New playlist')}
        </button>
      </div>
      <div className="railEnd">{nav('settings')}</div>
    </aside>
  )
}
export function Feed({
  picks,
  history,
  recentLists,
  searchMusic,
  openCollection,
  webLists,
  tr,
  go,
  tracks,
  lists,
  artist,
  cover,
  renderRows,
  create,
  cloud,
  current,
  playing,
  toggle,
  start,

  byId,
  items,
  heart,
  artURL,
  chooseGroup,
  labels,
  setModal,
}) {
  const lookup = (m) => searchMusic([m[2], m[3], m[4], 'mix'].join(' '))
  const [tab, setTab] = useState('mix')
  const [slide, setSlide] = useState(0)
  const size = picks.songs.length ? Math.min(picks.songs.length, 3) : 3
  const page = slide % size
  const feature = [mixes[8], mixes[0], mixes[3]][page]
  const suggestion = picks.songs[page]
  const song = suggestion?.track
  const active = !!song && current?.id === song?.id && playing
  const reason = (s) =>
    s.source
      ? s.source + tr(' listenden', ' · From your playlist')
      : s.history
        ? s.track.artist + tr(' dinlediğin için', ' · Based on your history')
        : s.track.artist + tr(' beğendiğin için', ' · Based on likes')
  const daily = mixes[7]
  const dailyList =
    picks.daily ||
    (picks.songs.length > 1
      ? {
          id: 'daily',
          name: tr('Günün karması', 'Daily mix'),
          dynamic: true,
          reason: tr('Dinleme geçmişinden', 'Based on your listening'),
        }
      : null)
  const dailyTitle = dailyList?.name || tr(daily[1], daily[2])
  const openList = (l) => {
    if (l.dynamic) return setTab('daily')
    if (l.public) return openCollection(l)
    cloud.show(l)
  }
  const playFeature = () =>
    song
      ? active
        ? toggle()
        : start(
            song,
            picks.songs.map((s) => s.track),
          )
      : lookup(feature)
  const recent = recentLists
    .map((id) => [...lists, ...cloud.lists, ...webLists].find((l) => l.id === id))
    .filter(Boolean)
  const listRow = (l) => (
    <button className="option playlistPick" {...cloud.listProps(l)} key={l.id} onClick={() => openList(l)}>
      {l.art ? <img src={l.art} /> : <ListMusic size={20} />}
      <b>{l.name}</b>
      <small>{l.reason || (!l.ids ? 'YouTube Music' : l.ids.length)}</small>
      <ChevronRight size={15} />
    </button>
  )
  const tabs = [
    ['mix', tr('Senin için', 'For you')],
    ['lists', tr('Listelerim', 'Playlists')],
    ['artists', tr('Sanatçılar', 'Artists')],
    ['albums', tr('Albümler', 'Albums')],
    ['songs', labels.library],
    ['recent', tr('Son dinlenenler', 'Recently played')],
  ]
  return (
    <>
      <div className="hero features">
        <button
          className="daily"
          {...cloud.listProps(dailyList)}
          onClick={() => (dailyList ? openList(dailyList) : lookup(daily))}
          title={dailyTitle}
        >
          <em>{dailyList ? tr('Günün listesi', 'Daily playlist') : tr('Keşfet', 'Explore')}</em>
          <strong>{dailyTitle}</strong>
          {dailyList?.reason && <small>{dailyList.reason}</small>}
          <div className="record">
            {dailyList?.art || picks.songs[0]?.track.art ? (
              <img src={dailyList?.art || picks.songs[0].track.art} />
            ) : (
              <Sleeve n={0} />
            )}
          </div>
        </button>
        <div className={'spot ' + (song ? 'hasSong' : '')}>
          <div className="spotImage">
            {song ? (
              <>
                <img className="bleed" src={artURL(song)} />
                <div className="heroFrame">
                  <img className="heroCover" src={artURL(song)} alt="" />
                </div>
              </>
            ) : (
              <Sleeve n={feature[0]} />
            )}
          </div>
          <div className="spotCopy">
            <em>{tr('Öne çıkan', 'Featured')}</em>
            <strong>{song?.title || tr(feature[1], feature[2])}</strong>
            <span>{song ? reason(suggestion) : feature[3] + ' · ' + feature[4]}</span>
          </div>
          <div className="featureActions">
            <button className="featureBtn" onClick={playFeature}>
              {active ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
              {song ? (active ? tr('Duraklat', 'Pause') : tr('Çal', 'Play')) : tr('Keşfet', 'Explore')}
            </button>
            {song && heart(song)}
          </div>
          {size > 1 && (
            <div className="featureDots">
              {Array.from({ length: size }, (_, i) => (
                <button
                  key={i}
                  aria-label={tr('Öne çıkan ', 'Feature ') + (i + 1)}
                  aria-pressed={page === i}
                  onClick={() => setSlide(i)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="feedTabs">
        {tabs.map(([id, name]) => (
          <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>
            {name}
          </button>
        ))}
      </div>
      {tab === 'daily' && (
        <div className="recentPane">
          <h2>{dailyTitle}</h2>
          {renderRows(picks.songs.map((s) => s.track))}
        </div>
      )}
      {tab === 'recent' && (
        <div className="recentPane">
          {!!recent.length && (
            <>
              <h2>{tr('Son dinlenen listeler', 'Recent playlists')}</h2>
              {recent.map(listRow)}
            </>
          )}
          {!!history.length && (
            <>
              <h2>{tr('Son dinlenen şarkılar', 'Recent tracks')}</h2>
              {renderRows(history)}
            </>
          )}
          {!history.length && !recent.length && (
            <p>
              {tr(
                'Dinlediğin şarkılar ve listeler burada görünecek.',
                'Recently played songs and playlists appear here.',
              )}
            </p>
          )}
        </div>
      )}
      {tab === 'mix' && (
        <div className="picks">
          {!!picks.songs.length && (
            <>
              <h2>{tr('Önerilen şarkılar', 'Recommended songs')}</h2>
              {picks.songs.slice(0, 5).map((s) => (
                <div key={s.track.id} className="sideSong">
                  <button
                    onClick={() =>
                      start(
                        s.track,
                        picks.songs.map((p) => p.track),
                      )
                    }
                  >
                    {cover(s.track)}
                    <div>
                      <b>{s.track.title}</b>
                      <span>
                        {s.source ? s.track.artist + ' · ' : ''}
                        {reason(s)}
                      </span>
                    </div>
                    <Play size={15} />
                  </button>
                  {heart(s.track)}
                </div>
              ))}
            </>
          )}
          {!!dailyList && (
            <>
              <h2>{tr('Önerilen listeler', 'Recommended playlists')}</h2>
              {dailyList.dynamic ? listRow(dailyList) : picks.playlists.map(listRow)}
            </>
          )}
        </div>
      )}
      {tab === 'mix' && !picks.songs.length && !picks.playlists.length && (
        <div className="mixTable">
          <h2>{tr('Keşfet', 'Explore')}</h2>
          {mixes.slice(0, 7).map((m) => (
            <div key={m[0]} className="mixRow">
              <button className="mixTitle" onClick={() => lookup(m)}>
                <Sleeve n={m[0]} />
                <b>{tr(m[1], m[2])}</b>
              </button>
              <span>{m[3]}</span>
              <span>{m[4]}</span>
              <button
                className="icon"
                aria-label={tr('Benzer listeler', 'Similar playlists') + ' · ' + tr(m[1], m[2])}
                onClick={() => searchMusic(m[2] + ' ' + m[3], 'lists')}
              >
                <ListMusic size={16} />
              </button>
              <button
                className="icon"
                title={tr('YouTube Music’te ara', 'Search on YouTube Music')}
                onClick={() => lookup(m)}
              >
                <ArrowUpRight size={17} />
              </button>
            </div>
          ))}
        </div>
      )}
      {['lists', 'artists', 'albums', 'songs'].includes(tab) && (
        <Shelf tab={tab} {...{ cloud, go, create, renderRows, openCollection }} />
      )}
    </>
  )
}
const artistCache = new Map()
function artistInfo(id) {
  if (!artistCache.has(id))
    artistCache.set(
      id,
      api.account('youtube', 'artistInfo', id).catch(() => null),
    )
  return artistCache.get(id)
}
function ArtistRank({ entry, rank, tr, go, openCollection, searchMusic, cover }) {
  const { track, artist, count } = entry
  const [info, setInfo] = useState(null)
  const id = track.artistId
  useEffect(() => {
    let alive = true
    setInfo(null)
    if (!id) return
    // Stagger page reads. Reuse the result when the order changes.
    const timer = setTimeout(
      () => {
        artistInfo(id).then((data) => {
          if (alive) setInfo(data)
        })
      },
      (rank - 1) * 850,
    )
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [id, rank])
  return (
    <button
      className="artistRank"
      title={artist}
      onClick={() =>
        id
          ? openCollection({ id, name: artist }, 'artist')
          : track.remote || !track.length
            ? searchMusic(artist)
            : go('artist', artist)
      }
    >
      <span className="rankDigits" aria-hidden="true">
        {rank}
      </span>
      <span className="portrait">
        {info?.portrait ? (
          <img src={info.portrait} alt="" referrerPolicy="no-referrer" />
        ) : track.remote || track.cover ? (
          cover(track)
        ) : (
          <i>{artist.slice(0, 1)}</i>
        )}
      </span>
      <span className="artistDetails">
        <b>{artist}</b>
        <small>
          {info?.subscribers
            ? info.subscribers + tr(' abone', ' subscribers')
            : count + tr(' dinleme', count === 1 ? ' play' : ' plays')}
        </small>
      </span>
      <ChevronRight strokeWidth={1.5} />
    </button>
  )
}
export function RightPanel({
  showReleases,
  cloud,
  picks,
  searchMusic,
  stream,
  tr,
  go,
  current,
  cover,
  artist,
  lines,
  activeLine,
  setModal,
  openCollection,
}) {
  const [all, setAll] = useState(false)
  const [general, setGeneral] = useState([])
  const [details, setDetails] = useState({})
  const [expanded, setExpanded] = useState(false)
  const preferences = new Map()
  if (cloud.linked) {
    for (const a of picks.artists)
      preferences.set(normalize(a.artist), { artist: a.artist, id: a.track.artistId })
    for (const t of [...(cloud.history || []), ...cloud.likes]) {
      const k = normalize(t.artist)
      if (k && !preferences.get(k)?.id) preferences.set(k, { artist: t.artist, id: t.artistId })
    }
  }
  const sources = [...preferences.values()].slice(0, 15)
  const channels = sources
    .map((a) => a.id)
    .filter(Boolean)
    .slice(0, 5)
    .join(',')
  useEffect(() => {
    let alive = true
    setDetails({})
    setExpanded(false)
    if (!channels) return
    const timers = channels.split(',').map((id, i) =>
      setTimeout(async () => {
        const info = await artistInfo(id)
        if (alive && info?.releases) setDetails((old) => ({ ...old, [id]: info.releases }))
      }, i * 900),
    )
    return () => {
      alive = false
      timers.forEach(clearTimeout)
    }
  }, [channels])
  const personal = recommendedReleases(general, sources, details)
  const releases = personal.length ? personal.slice(0, expanded ? undefined : 2) : general.slice(0, 2)
  useEffect(() => {
    let alive = true
    api
      .account('youtube', 'releases')
      .then((rows) => {
        if (alive) setGeneral(rows)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])
  const from = Math.max(0, Math.min(activeLine - 1, lines.length - 3))
  const song = stream || current
  return (
    <section className="railRight">
      <h4>
        {personal.length ? tr('Sana özel yeni çıkanlar', 'New for you') : tr('Yeni çıkanlar', 'New releases')}
        <button onClick={() => (personal.length > 2 ? setExpanded(!expanded) : showReleases())}>
          {expanded ? tr('Daralt', 'Less') : tr('Tümünü gör', 'See all')}
        </button>
      </h4>
      <div className="newReleases">
        {releases.length
          ? releases.map((r, i) => (
              <button key={r.id} onClick={() => openCollection(r, 'album')}>
                {r.art ? <img src={r.art} referrerPolicy="no-referrer" alt="" /> : <Sleeve n={8 - (i % 9)} />}
                <span>
                  <b>{r.name}</b>
                  <small>{r.subtitle}</small>
                </span>
              </button>
            ))
          : [
              ['Indie pop', 'Alternative'],
              ['Hip-hop', 'R&B'],
            ].map(([g, sub], i) => (
              <button key={g} onClick={() => searchMusic(g + ' new releases')}>
                <Sleeve n={8 - (i % 9)} />
                <span>
                  <b>{g}</b>
                  <small>{sub}</small>
                </span>
              </button>
            ))}
      </div>
      <h4>
        {tr('Şarkı sözleri', 'Lyrics')}
        {song && <button onClick={() => setModal('now')}>{tr('Büyüt', 'Expand')}</button>}
      </h4>
      {song ? (
        <button className="lyricCard" onClick={() => setModal('now')}>
          <b>
            {song.title} · {artist(song)}
          </b>
          {lines.length ? (
            lines.slice(from, from + 3).map((l, i) => (
              <span key={from + i} className={from + i === activeLine ? 'on' : ''}>
                {l.body}
              </span>
            ))
          ) : (
            <span>{cloud.lyricStatus}</span>
          )}
        </button>
      ) : (
        <div className="lyricCard idle">
          <AudioLines size={21} />
          <span>
            {tr(
              'Bir şarkı çaldığında sözlerini buradan takip edebilirsin.',
              'Play a song to follow its lyrics here.',
            )}
          </span>
        </div>
      )}
      <h4 className="artistHeading">
        {tr('Favori sanatçılar', 'Favourite artists')}
        {!!picks.artists.length && (
          <button aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? tr('Daralt', 'Less') : tr('Tümünü gör', 'See all')}
          </button>
        )}
      </h4>
      {picks.artists.length ? (
        <div className="rankedArtists">
          {picks.artists.slice(0, all ? undefined : 5).map((entry, i) => (
            <ArtistRank
              key={entry.artist}
              {...{ entry, rank: i + 1, tr, go, openCollection, searchMusic, cover }}
            />
          ))}
        </div>
      ) : (
        <div className="noArtists">
          <Heart size={19} />
          <span>
            {tr(
              'En çok dinlediğin sanatçılar burada görünecek.',
              'Your most played artists will appear here.',
            )}
          </span>
        </div>
      )}
    </section>
  )
}
export function Profile({ cloud, tr, go, stats, period, setPeriod, labels, history, renderRows }) {
  const { profile, linked, busy } = cloud
  return (
    <div className="profilePage">
      <div className="profileTop">
        <Avatar profile={profile} />
        <div>
          <em>{tr('Profil', 'Profile')}</em>
          <h1>{profile?.name || tr('Profil', 'Profile')}</h1>
          <span>{linked ? profile?.handle || 'YouTube Music' : tr('Bu cihaz', 'This device')}</span>
        </div>
      </div>
      <div className="syncBar">
        <Cloud size={20} />
        <div>
          <b>YouTube Music</b>
          <span>
            {cloud.error ||
              (linked
                ? tr('Son eşitleme · ', 'Last sync · ') + new Date(cloud.time).toLocaleTimeString()
                : tr('Oturum açılmadı', 'Signed out'))}
          </span>
        </div>
        {linked && (
          <button className="chip" disabled={busy} onClick={cloud.refresh}>
            <RefreshCw size={14} />
            {tr('Eşitle', 'Sync')}
          </button>
        )}
      </div>
      <div className="section">
        <h2>{tr('Bu cihazdaki dinlemeler', 'Listening on this device')}</h2>
        <select
          aria-label={tr('Dönem', 'Period')}
          value={period}
          onChange={(e) => setPeriod(+e.target.value)}
        >
          {[tr('Bu ay', 'Month'), tr('Bu yıl', 'Year'), tr('Tüm zamanlar', 'All time')].map((p, i) => (
            <option key={p} value={i}>
              {p}
            </option>
          ))}
        </select>
      </div>
      <div className="profileStats">
        {[
          [Clock3, tr('Süre', 'Time'), fmt(stats.seconds)],
          [Music2, labels.library, stats.top.length],
          [Headphones, tr('En çok dinlenen', 'Top artist'), stats.artist || '—'],
        ].map(([Icon, name, v]) => (
          <button key={name} onClick={() => go('recap')}>
            <Icon size={17} />
            <span>{name}</span>
            <b>{v}</b>
          </button>
        ))}
      </div>
      <div className="section">
        <h2>{tr('Son dinlenenler', 'Recently played')}</h2>
        <button className="muted" onClick={() => go('history')}>
          {labels.history}
          <ChevronRight size={15} />
        </button>
      </div>
      {history.length ? (
        renderRows(history.slice(0, 6))
      ) : (
        <p>
          {tr(
            'Bu cihazda dinlediğin şarkılar burada görünecek.',
            'Tracks played on this device will appear here.',
          )}
        </p>
      )}
    </div>
  )
}
