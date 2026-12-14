import React, { useState, useEffect } from 'react'
import {
  ArrowUpRight,
  ChevronRight,
  ChevronLeft,
  Headphones,
  Flame,
  Wind,
  Moon,
  Coffee,
  Music2,
  Globe2,
  Disc3,
  Radio,
} from 'lucide-react'
import { Art } from './Library.jsx'

const moods = [
  [Moon, 'Gece sürüşü', 'Night drive', 'Gece sürüşü synthwave'],
  [Headphones, 'Odak', 'Focus', 'Deep focus ambient'],
  [Flame, 'Enerji', 'Energy', 'Workout electronic'],
  [Wind, 'Sakin', 'Relax', 'Chill acoustic'],
  [Coffee, 'Sabah', 'Morning', 'Morning indie coffee'],
  [Radio, 'Rüya hâli', 'Dreamy', 'Dream pop shoegaze'],
]
function useCatalog(action, query) {
  const [state, set] = useState({})
  useEffect(() => {
    let valid = true
    window.desktop
      .account('youtube', action, query ? { type: 'lists', query } : undefined)
      .then((data) => {
        if (valid) set({ query, rows: action === 'releases' ? data : data.lists })
      })
      .catch(() => {
        if (valid) set({ query, rows: [] })
      })
    return () => {
      valid = false
    }
  }, [action, query])
  return state.query === query ? state.rows : null
}
function Strip({ tr, rows, open, title, all }) {
  const [offset, set] = useState(0)
  const slots = rows?.slice(offset, offset + 4)
  return (
    <section className="exploreStrip">
      <div className="browseHead">
        <h2>{title}</h2>
        <button className="moreText" onClick={all}>
          {tr('Tümünü gör', 'See all')} <ArrowUpRight size={14} />
        </button>
        {rows?.length > 4 && (
          <>
            <button aria-label={tr('Geri', 'Back')} disabled={!offset} onClick={() => set(offset - 4)}>
              <ChevronLeft size={16} />
            </button>
            <button
              aria-label={tr('İleri', 'Next')}
              disabled={offset + 4 >= rows.length}
              onClick={() => set(offset + 4)}
            >
              <ChevronRight size={16} />
            </button>
          </>
        )}
      </div>
      <div className="albumStrip">
        {slots
          ? slots.map((v) => (
              <button key={v.id} onClick={() => open(v)}>
                <Art src={v.art} name={v.name} />
                <b>{v.name}</b>
                <span>{v.artist || v.subtitle}</span>
              </button>
            ))
          : Array.from({ length: 4 }, (_, i) => <div key={i} className="loadingArt" />)}
      </div>
      {slots && !slots.length && (
        <button className="chip" onClick={all}>
          {tr('Katalogda ara', 'Search catalogue')}
        </button>
      )}
    </section>
  )
}
export function Explore({ tr, searchMusic, openCollection, showReleases }) {
  const [mood, change] = useState(0),
    [region, setRegion] = useState('Türkiye')
  const query = moods[mood][3]
  const records = useCatalog('releases')
  const mixes = useCatalog('publicSearch', query)
  const charts = useCatalog('publicSearch', 'Top 100 ' + region + ' charts')
  return (
    <div className="explorePage">
      <h1>{tr('Keşfet', 'Explore')}</h1>
      <div className="moodRail">
        {moods.map(([Icon, a, b], i) => (
          <button key={b} onClick={() => change(i)} aria-pressed={mood === i}>
            <Icon size={16} />
            {tr(a, b)}
          </button>
        ))}
      </div>
      <Strip
        key={mood}
        rows={mixes}
        open={openCollection}
        title={tr(moods[mood][1], moods[mood][2])}
        tr={tr}
        all={() => searchMusic(query, 'lists')}
      />
      <Strip
        rows={records}
        open={(v) => openCollection(v, 'album')}
        title={tr('Yeni albüm ve single’lar', 'New albums and singles')}
        tr={tr}
        all={showReleases}
      />
      <div className="browseHead">
        <h2>{tr('Popüler listeler', 'Charts')}</h2>
        <Globe2 size={16} />
        <select aria-label={tr('Bölge', 'Region')} value={region} onChange={(e) => setRegion(e.target.value)}>
          {['Türkiye', 'Global', 'USA', 'UK', 'France', 'Japan', 'Brasil', 'Deutschland'].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </div>
      <div className="hitLists">
        {charts?.slice(0, 6).map((v) => (
          <button key={v.id} onClick={() => openCollection(v)}>
            <Art name={v.name} src={v.art} />
            <b>{v.name}</b>
            <ChevronRight size={16} />
          </button>
        ))}
      </div>
      <button className="moreText" onClick={() => searchMusic('Top 100 ' + region, 'lists')}>
        {tr('Tüm listeler', 'All playlists')} <ArrowUpRight size={15} />
      </button>
    </div>
  )
}
