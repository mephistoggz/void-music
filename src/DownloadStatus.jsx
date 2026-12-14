import React, { useState } from 'react'
import { CheckCircle2, CircleAlert, Clock3, Loader, X } from 'lucide-react'
import { Art } from './Library.jsx'
export function DownloadStatus({ report, stop, clear, tr }) {
  const [tab, select] = useState('all')
  if (!report) return null
  const { songs, states, finished, name, stopping } = report
  const groups = {
    active: [tr('İndiriliyor', 'Downloading'), Loader],
    waiting: [tr('Sırada', 'Queued'), Clock3],
    done: [tr('İndirildi', 'Downloaded'), CheckCircle2],
    failed: [tr('İndirilemedi', 'Failed'), CircleAlert],
    stopped: [tr('Durduruldu', 'Stopped'), X],
  }
  const count = (key) => states.filter((v) => v === key).length
  const done = count('done'),
    failed = count('failed')
  const filter = count(tab) ? tab : 'all'
  const state = finished ? (count('stopped') ? 'stopped' : failed ? 'failed' : 'done') : 'active'
  return (
    <section className="downloadStatus">
      <div className="jobHead">
        <div>
          <small>
            {stopping && !finished ? tr('Durduruluyor…', 'Stopping…') : groups[state][0]} · {done} /{' '}
            {songs.length}
          </small>
          <h2>{name}</h2>
        </div>
        {finished ? (
          <button className="chip" onClick={clear}>
            {tr('Kapat', 'Dismiss')}
          </button>
        ) : (
          <button className="chip" onClick={stop} disabled={stopping}>
            {tr('Durdur', 'Stop')}
          </button>
        )}
      </div>
      <div className="jobBar">
        <i style={{ width: (done * 100) / songs.length + '%' }} />
        <i style={{ width: (failed * 100) / songs.length + '%' }} />
      </div>
      <div className="jobTabs">
        {['all', ...Object.keys(groups)].map((key) => {
          const n = key === 'all' ? songs.length : count(key)
          return n > 0 ? (
            <button key={key} onClick={() => select(key)} aria-pressed={key === filter}>
              {groups[key]?.[0] || tr('Tümü', 'All')} · {n}
            </button>
          ) : null
        })}
      </div>
      <div className="jobRows">
        {songs.map((song, i) => {
          const key = states[i]
          if (filter !== 'all' && key !== filter) return null
          const [title, Icon] = groups[key]
          return (
            <div className={'jobRow ' + key} key={song.id}>
              <Art src={song.art} name={song.title} />
              <div>
                <b>{song.title}</b>
                <small>{song.artist}</small>
              </div>
              <Icon size={15} />
              <small>{title}</small>
            </div>
          )
        })}
      </div>
    </section>
  )
}
