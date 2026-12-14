import React, { useEffect, useMemo, useState, useRef } from 'react'
import { Play, Pause, ChevronLeft, ChevronRight, Download, RotateCcw } from 'lucide-react'
import { Art } from './Library.jsx'

const colors = ['#fc7162', '#f6a5e2', '#ac96ff', '#85e6c1', '#ff9564']
function Ribbon() {
  return (
    <svg className="ribbon" viewBox="0 0 560 560" aria-hidden="true" fill="none">
      {Array.from({ length: 34 }, (_, i) => (
        <path
          key={i}
          d={
            'M -100 ' +
            (392 + i * 5) +
            ' C 110 ' +
            (570 - i * 8) +
            ' ' +
            (100 + i * 4) +
            ' ' +
            (120 - i * 5) +
            ' 292 ' +
            (300 - i * 4) +
            ' S 510 ' +
            (380 - i * 14) +
            ' 700 ' +
            (170 - i * 4)
          }
          stroke={colors[Math.floor(i / 7)]}
          strokeWidth={i % 7 === 0 ? 9 : i % 3 === 1 ? 3 : 1.3}
        />
      ))}
    </svg>
  )
}
function Grain() {
  const ref = useRef()
  useEffect(() => {
    const c = ref.current.getContext('2d'),
      data = c.createImageData(420, 600)
    for (let i = 0; i < data.data.length; i += 4) {
      data.data[i] = data.data[i + 1] = data.data[i + 2] = Math.random() * 255
      data.data[i + 3] = 255
    }
    c.putImageData(data, 0, 0)
  }, [])
  return <canvas ref={ref} width="420" height="600" className="grain" />
}
function recap(log, period) {
  const now = new Date(),
    artists = new Map(),
    songs = new Map()
  let first
  for (const song of log) {
    const d = new Date(song.at)
    if (
      !song.s ||
      !Number.isFinite(+d) ||
      (period !== 2 && d.getFullYear() !== now.getFullYear()) ||
      (period === 0 && d.getMonth() !== now.getMonth())
    )
      continue
    if (!first || song.at < first.at) first = song
    const artist = artists.get(song.artist) || { ...song, s: 0, tracks: new Set() }
    artist.s += song.s
    artist.tracks.add(song.id)
    artists.set(song.artist, artist)
    const t = songs.get(song.id) || { ...song, s: 0 }
    t.s += song.s
    songs.set(song.id, t)
  }
  const top = (m) => [...m.values()].sort((a, b) => b.s - a.s)
  return { first, artists: top(artists), songs: top(songs) }
}
function periodName(p, tr) {
  const now = new Date()
  return [
    now.toLocaleDateString(tr('tr-TR', 'en-US'), { month: 'long' }),
    String(now.getFullYear()),
    tr('Tüm zamanlar', 'All time'),
  ][p]
}
const duration = (s, tr) =>
  s < 60
    ? s + tr(' saniye', ' seconds')
    : Math.round(s / 60).toLocaleString(tr('tr', 'en')) + tr(' dakika', ' minutes')
function save(stats, data, label, tr) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const c = canvas.getContext('2d')
  c.fillStyle = '#13121d'
  c.fillRect(0, 0, 1080, 1350)
  for (let i = 0; i < 38; i++) {
    c.beginPath()
    c.moveTo(-15, 300 + i * 6)
    c.bezierCurveTo(380, 450 - i * 13, 785, -25 + i * 15, 1120, 110 + i * 8)
    c.strokeStyle = colors[Math.floor(i / 8)]
    c.lineWidth = i % 8 === 0 ? 14 : 3
    c.stroke()
  }
  function line(s, y, size, color = '#fff') {
    c.fillStyle = color
    c.font = '900 ' + size + 'px sans-serif'
    c.fillText(s, 62, y, 960)
  }
  line('VOID   /   ' + label, 104, 50)
  line(duration(stats.seconds, tr), 585, 132, '#f6a5e2')
  line(data.artists[0]?.artist || '', 708, 90)
  data.songs
    .slice(0, 5)
    .forEach((t, i) => line('0' + (i + 1) + '     ' + t.title, 875 + i * 92, 54, colors[i]))
  const a = document.createElement('a')
  a.download = 'Void-' + label + '.png'
  a.href = canvas.toDataURL()
  a.click()
}
export function Recap({ stats, tr, log, period, setPeriod, setModal, renderRows }) {
  const data = useMemo(() => recap(log, period), [log, period])
  const label = periodName(period, tr)
  return (
    <div className="wrapPage">
      <div className="section">
        <h1>{tr('Dinleme özeti', 'Listening recap')}</h1>
        <select
          aria-label={tr('Dönem', 'Period')}
          value={period}
          onChange={(e) => setPeriod(+e.target.value)}
        >
          {[tr('Bu ay', 'This month'), tr('Bu yıl', 'This year'), tr('Tüm zamanlar', 'All time')].map(
            (v, i) => (
              <option value={i} key={i}>
                {v}
              </option>
            ),
          )}
        </select>
      </div>
      <div className="wrapPoster">
        <Ribbon />
        <Grain />
        <small>V O I D　 /　{tr('DİNLEME ÖZETİ', 'LISTENING RECAP')}</small>
        <strong style={{ fontSize: label.length > 9 ? '7cqw' : undefined }}>{label}</strong>
        <b>
          {stats.seconds
            ? duration(stats.seconds, tr)
            : tr('İlk şarkınla başlar', 'Starts with your first track')}
        </b>
        <button className="primary" disabled={!stats.seconds} onClick={() => setModal('cinema')}>
          <Play fill="currentColor" size={14} />
          {tr('Özetini izle', 'Watch recap')}
        </button>
      </div>
      <p>
        {tr('Bu cihazdaki Void dinlemelerin', 'Your Void listening on this device')} · {data.songs.length}{' '}
        {tr('şarkı', 'tracks')} · {data.artists.length} {tr('sanatçı', 'artists')}
      </p>
      {stats.seconds > 0 && (
        <>
          <div className="section">
            <h2>{tr('En çok dinlediklerin', 'Your top songs')}</h2>
            <button className="chip" onClick={() => save(stats, data, label, tr)}>
              <Download size={14} />
              {tr('Paylaşım kartı', 'Save card')}
            </button>
          </div>
          {renderRows(data.songs.slice(0, 10))}
        </>
      )}
    </div>
  )
}
function Card({ t, n, label, tr }) {
  const [photo, set] = useState(null)
  useEffect(() => {
    let ok = true
    if (t.artistId)
      window.desktop
        .account('youtube', 'artistInfo', t.artistId)
        .then((v) => {
          if (ok) set(v?.portrait)
        })
        .catch(() => {})
    return () => {
      ok = false
    }
  }, [t.artistId])
  return (
    <div className="foil">
      <span>✦　0{n + 1}</span>
      <small>VOID　✦　{label}</small>
      <Art src={photo || t.art} name={t.artist} />
      <strong style={{ fontSize: Math.min(11, 110 / (t.artist?.length || 1)) + 'cqw' }}>{t.artist}</strong>
      <div>
        <b>{duration(t.s, tr)}</b>
        <b>
          {t.tracks.size} {tr('şarkı', 'tracks')}
        </b>
      </div>
    </div>
  )
}
function Quiz({ items, tr, question, answer, choose }) {
  const options = useMemo(() => {
    const a = items.slice(0, 4)
    a.push(...a.splice(0, a[0].s % a.length))
    return a
  }, [items])
  return (
    <>
      <h2>{question}</h2>
      <div className="choices">
        {options.map((t) => (
          <button
            key={t.id}
            disabled={!!answer}
            className={answer ? (t.s === items[0].s ? 'correct' : answer === t.id ? 'wrong' : '') : ''}
            onClick={() => choose(t.id)}
          >
            {t.art && <Art src={t.art} />}
            <b>{t.title}</b>
          </button>
        ))}
      </div>
      <b>
        {answer
          ? items.some((t) => t.id === answer && t.s === items[0].s)
            ? tr('Bildin!', 'Exactly!')
            : tr('Cevap ', 'Answer · ') + items[0].title
          : tr('Birini seç', 'Pick one')}
      </b>
    </>
  )
}
// A story is a snapshot. Playback ticks must not rebuild the active scene.
export const Story = React.memo(
  function Story({ stats, tr, log, close, period }) {
    const [data] = useState(() => ({ ...recap(log, period), stats })),
      [step, go] = useState(0),
      [paused, pause] = useState(false),
      [rank, flip] = useState(0),
      [answers, answer] = useState({})
    const { songs, artists, first } = data
    stats = data.stats
    const label = periodName(period, tr)
    const hours = useMemo(
      () =>
        stats.hours
          .map((s, i) => ({ s, id: String(i), title: String(i).padStart(2, '0') + ':00' }))
          .sort((a, b) => b.s - a.s),
      [stats],
    )
    const screens = [
      'intro',
      'time',
      ...(songs.length > 1 && songs[0].s !== songs[1].s ? ['guessSong'] : []),
      'top',
      'artist',
      ...(hours[0].s !== hours[1].s ? ['guessHour'] : []),
      'hours',
      'end',
    ]
    const page = screens[step],
      waiting = page.startsWith('guess') && !answers[page],
      hold = paused || waiting || page === 'end'
    const next = () => go((n) => (n + 1) % screens.length),
      prev = () => go((n) => Math.max(n - 1, 0))
    useEffect(() => {
      function key(e) {
        if (!['Space', 'ArrowLeft', 'ArrowRight'].includes(e.code)) return
        e.preventDefault()
        if (e.code === 'Space') pause((v) => !v)
        else if (e.code === 'ArrowRight') next()
        else prev()
      }
      window.addEventListener('keydown', key)
      return () => window.removeEventListener('keydown', key)
    }, [screens.length])
    if (!first) return null
    const date = new Date(first.at),
      locale = tr('tr-TR', 'en-US')
    const dateText = date.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })
    const [amount, unit] = duration(stats.seconds, tr).split(' ')
    const count = Math.min(5, artists.length)
    return (
      <div className={'reel ' + page + (paused ? ' freeze' : '')}>
        <Ribbon />
        <Grain />
        <div className="meter">
          {screens.map((v, i) => (
            <span key={v} className={step > i ? 'done' : ''}>
              {step === i && (
                <i
                  style={{
                    animationPlayState: hold ? 'paused' : 'running',
                    animationDuration: page === 'artist' ? '12s' : '7s',
                  }}
                  onAnimationEnd={next}
                />
              )}
            </span>
          ))}
        </div>
        <div className="brandLine">VOID　/　{label}</div>
        <div className="scene" key={page}>
          {page === 'intro' && (
            <>
              <b>{tr('İlk şarkın', 'Your first song')}</b>
              <h2>
                {dateText}
                <br />
                {date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
              </h2>
              <div className="stack">
                {[first, ...songs.filter((t) => t.id !== first.id)].slice(0, 3).map((t, i) => (
                  <Art key={t.id} name={t.title} src={t.art} />
                ))}
              </div>
              <h2>{first.title}</h2>
              <b>{first.artist}</b>
            </>
          )}
          {page === 'time' && (
            <>
              <b>{tr('Müzikle geçirdiğin süre', 'Time spent with music')}</b>
              <strong className="amount" style={{ fontSize: Math.min(27, 125 / amount.length) + 'cqw' }}>
                {amount}
              </strong>
              <h2>{unit}</h2>
              <b>
                {songs.length} {tr('farklı şarkı', 'different songs')}
              </b>
            </>
          )}
          {page.startsWith('guess') && (
            <Quiz
              tr={tr}
              items={page === 'guessHour' ? hours : songs}
              answer={answers[page]}
              choose={(id) => answer({ ...answers, [page]: id })}
              question={
                page === 'guessHour'
                  ? tr('En çok hangi saatte dinledin?', 'What was your busiest hour?')
                  : tr('En çok hangi şarkıyı dinledin?', 'Your most played song?')
              }
            />
          )}
          {page === 'top' && (
            <>
              <h2>{tr('En çok dinlediklerin', 'Your most played')}</h2>
              <div className="best">
                {songs.slice(0, 5).map((t, i) => (
                  <div key={t.id} style={{ animationDelay: i * 0.12 + 's' }}>
                    <em>{i + 1}</em>
                    <Art src={t.art} name={t.title} />
                    <span>
                      <b>{t.title}</b>
                      {t.artist}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
          {page === 'artist' && (
            <>
              <b>{tr('En çok dinlediğin sanatçılar', 'Your top artists')}</b>
              <button
                className="trade"
                disabled={count === 1}
                onClick={() => flip((rank + 1) % count)}
                aria-label={tr('Kartı çevir', 'Turn card')}
              >
                <Card key={rank} n={rank} t={artists[rank]} label={label} tr={tr} />
              </button>
              {count > 1 && (
                <b>
                  {tr('Kartı çevir', 'Turn card')}　{rank + 1}/{count}
                </b>
              )}
            </>
          )}
          {page === 'hours' && (
            <>
              <b>{tr('En sevdiğin saat', 'Your favourite hour')}</b>
              <strong className="amount">{hours[0].title}</strong>
              <div className="dayGraph">
                {stats.hours.map((v, i) => (
                  <span
                    title={i + ':00 · ' + duration(v, tr)}
                    key={i}
                    style={{
                      height: Math.max(2, (100 * v) / hours[0].s) + '%',
                      background: colors[Math.floor(i / 5)],
                      animationDelay: i * 0.03 + 's',
                    }}
                  />
                ))}
              </div>
              <div className="axis">
                <span>00</span>
                <span>06</span>
                <span>12</span>
                <span>18</span>
                <span>24</span>
              </div>
              <b>{duration(hours[0].s, tr)}</b>
            </>
          )}
          {page === 'end' && (
            <>
              <Art className="finalArt" src={songs[0].art} name={songs[0].title} />
              <h2>{songs[0].title}</h2>
              <b>{songs[0].artist}</b>
              <h2>{duration(stats.seconds, tr)}</h2>
              <button className="chip" onClick={() => save(stats, data, label, tr)}>
                <Download size={16} />
                {tr('Paylaşım kartı', 'Save card')}
              </button>
              <button
                onClick={() => {
                  answer({})
                  go(0)
                  flip(0)
                  pause(false)
                }}
              >
                <RotateCcw size={17} />
                {tr('Tekrar izle', 'Replay')}
              </button>
            </>
          )}
        </div>
        <div className="reelControls">
          <button onClick={prev} disabled={!step} aria-label={tr('Önceki', 'Previous')}>
            <ChevronLeft />
          </button>
          {page === 'end' ? (
            <button onClick={close}>{tr('Bitir', 'Finish')}</button>
          ) : waiting ? (
            <button onClick={next}>{tr('Geç', 'Skip')}</button>
          ) : (
            <button
              aria-label={paused ? tr('Devam et', 'Resume') : tr('Durdur', 'Pause')}
              onClick={() => pause(!paused)}
            >
              {paused ? <Play fill="currentColor" /> : <Pause fill="currentColor" />}
            </button>
          )}
          <button onClick={next} disabled={page === 'end'} aria-label={tr('Sonraki', 'Next')}>
            <ChevronRight />
          </button>
        </div>
      </div>
    )
  },
  (a, b) => a.period === b.period && a.tr('tr', 'en') === b.tr('tr', 'en'),
)
