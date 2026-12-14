import React, { useEffect, useMemo, useRef, useState } from 'react'
import { HardDrive, Trash2, ImagePlus, ArrowUp, ArrowDown } from 'lucide-react'
import { reorder } from './model.mjs'
export function useListMenu(cloud, account) {
  const [menu, set] = useState(null),
    [version, refresh] = useState(0)
  const key = 'playlistOrder:' + account,
    drag = useRef()
  const rows = useMemo(() => {
    let order = []
    try {
      order = JSON.parse(localStorage.getItem(key)) || []
    } catch {}
    const positions = new Map(order.map((id, i) => [id, i]))
    return cloud.lists
      .slice()
      .sort((a, b) => (positions.get(a.id) ?? Infinity) - (positions.get(b.id) ?? Infinity))
  }, [key, cloud.lists, version])
  cloud.lists = rows
  const move = (from, to) => {
    const ids = rows.map((v) => v.id)
    if (!ids.includes(from) || !ids.includes(to) || from === to) return
    localStorage.setItem(key, JSON.stringify(reorder(ids, ids.indexOf(from), ids.indexOf(to))))
    refresh((n) => n + 1)
  }
  cloud.listProps = (item, manual) =>
    !item || !rows.some((v) => v.id === item.id)
      ? {}
      : {
          draggable: true,
          onDragStart: (e) => {
            drag.current = item.id
            e.dataTransfer.effectAllowed = 'move'
            e.dataTransfer.setData('application/x-void-list', item.id)
          },
          onDragOver: (e) => {
            if (drag.current) {
              e.preventDefault()
              e.currentTarget.classList.add('insertList')
            }
          },
          onDragLeave: (e) => e.currentTarget.classList.remove('insertList'),
          onDragEnd: () => {
            drag.current = null
            document.querySelectorAll('.insertList').forEach((el) => el.classList.remove('insertList'))
          },
          onDrop: (e) => {
            e.preventDefault()
            e.currentTarget.classList.remove('insertList')
            move(drag.current, item.id)
            drag.current = null
            manual?.()
          },
          onContextMenu: (e) => {
            e.preventDefault()
            set({ item, x: e.clientX, y: e.clientY })
          },
        }
  useEffect(() => set(null), [key])
  return { menu, move, close: () => set(null) }
}
export function ListMenu({ cloud, state, ask, edit }) {
  const { tr } = cloud,
    { menu, move, close } = state,
    { item, x, y } = menu
  const [info, set] = useState(null)
  const offline = info?.rows?.filter(cloud.hasDownload) || []
  const i = cloud.lists.findIndex((t) => t.id === item.id)
  useEffect(() => {
    let alive = true
    const key = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        close()
      }
    }
    window.addEventListener('keydown', key, true)
    window.desktop
      .account('youtube', 'items', item.id)
      .then((v) => {
        if (alive) set(v)
      })
      .catch(() => {
        if (alive) set({ error: true })
      })
    return () => {
      alive = false
      window.removeEventListener('keydown', key, true)
    }
  }, [item.id])
  const act = (fn) => () => {
    close()
    cloud.setTarget(null)
    fn()
  }
  return (
    <div
      className="listShade"
      onContextMenu={(e) => {
        e.preventDefault()
        close()
      }}
      onMouseDown={(e) => {
        if (e.currentTarget === e.target) close()
      }}
    >
      <div
        role="menu"
        className="listMenu"
        style={{
          left: Math.max(8, Math.min(innerWidth - 246, x)),
          top: Math.max(8, Math.min(innerHeight - 310, y)),
        }}
      >
        <b>{item.name}</b>
        <button onClick={act(() => edit({ ...item, coverOnly: true }))}>
          <ImagePlus />
          {tr('Kapağı değiştir', 'Change cover')}
        </button>
        <button
          title={tr('Cihazdaki şarkıları göster', 'Show songs on this device')}
          disabled={!offline.length}
          onClick={act(() => cloud.showDownloaded(item, info.rows))}
        >
          <HardDrive />
          {tr('İndirilenler', 'Downloads')} {info?.rows ? offline.length + ' / ' + info.rows.length : '…'}
        </button>
        {[-1, 1].map((dir) => (
          <button
            key={dir}
            disabled={!cloud.lists[i + dir]}
            onClick={act(() => move(item.id, cloud.lists[i + dir].id))}
          >
            {dir < 0 ? <ArrowUp /> : <ArrowDown />}
            {dir < 0 ? tr('Yukarı taşı', 'Move up') : tr('Aşağı taşı', 'Move down')}
          </button>
        ))}
        <button
          className="danger"
          disabled={!info?.removal}
          onClick={act(() => ask({ ...item, action: info.removal }))}
        >
          <Trash2 />
          {!info
            ? tr('Kontrol ediliyor…', 'Checking…')
            : info.error
              ? tr('Bağlantı hatası', 'Connection failed')
              : info.removal === 'delete'
                ? tr('Listeyi sil', 'Delete playlist')
                : info.removal
                  ? tr('Arşivden kaldır', 'Remove from library')
                  : tr('Kaldırılamaz', 'Cannot remove')}
        </button>
      </div>
    </div>
  )
}
