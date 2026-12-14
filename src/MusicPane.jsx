import React, { useLayoutEffect, useRef } from 'react'
import { ChevronLeft, RefreshCw, X, ChevronDown, AudioLines, ChevronUp } from 'lucide-react'
const api = window.desktop
export function MusicPane({ pane, tr, close }) {
  const slot = useRef()
  useLayoutEffect(() => {
    const sync = () => {
      if (!slot.current) return
      const { x, y, width, height } = slot.current.getBoundingClientRect()
      api.musicPane('bounds', { x, y, width, height })
    }
    sync()
    const observer = new ResizeObserver(sync)
    observer.observe(slot.current)
    window.addEventListener('resize', sync)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', sync)
    }
  }, [pane.hidden, pane.key])
  return (
    <div className="musicPane">
      <div className="musicBar">
        <button className="chip" onClick={close}>
          <X size={14} />
          {tr('Void’e dön', 'Return to Void')}
        </button>
        <button
          className="icon"
          aria-label={tr('Önceki sayfa', 'Previous page')}
          onClick={() => api.musicPane('back')}
        >
          <ChevronLeft size={17} />
        </button>
        <button
          className="icon"
          aria-label={tr('Yeniden yükle', 'Reload')}
          onClick={() => api.musicPane('reload')}
        >
          <RefreshCw size={15} />
        </button>
        <span>{pane.host}</span>
        <button className="chip" onClick={() => api.musicPane('continue')}>
          {pane.channel
            ? tr('Seçilen kanalla devam et', 'Continue with selected channel')
            : tr('Oturumu kontrol et', 'Check sign-in')}
        </button>
        {pane.failed && <span role="alert">{tr('Bağlanılamadı', 'Connection failed')}</span>}
      </div>
      <div className="musicSlot" ref={slot}>
        <p>
          {pane.failed
            ? tr('Bağlantıyı kontrol edip tekrar dene.', 'Check your connection and try again.')
            : pane.channel
              ? tr('Kanal doğrulanıyor…', 'Verifying channel…')
              : tr('Google oturumu kontrol ediliyor…', 'Checking Google sign-in…')}
        </p>
        {pane.failed && (
          <button className="chip" onClick={() => api.musicPane('reload')}>
            {tr('Tekrar dene', 'Retry')}
          </button>
        )}
      </div>
    </div>
  )
}
