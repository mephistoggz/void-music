// Serialized in the isolated Music world. The service owns the media element,
// while Void controls listening volume and transition gain independently.
function createOutput(media, makeEQ, options) {
  const limit = (x) => Math.max(0, Math.min(1, x))
  let volume = limit(options.volume),
    level = options.cue ? 0 : 1
  let ctx, master, cross, bass, eq, timer, source
  function guard() {
    const target = master ? 1 : limit(volume * level)
    if (Math.abs(media.volume - target) > 0.0001) media.volume = target
  }
  const ramp = (param, value, duration) => {
    const t = ctx.currentTime
    param.cancelScheduledValues(t)
    param.setValueAtTime(param.value, t)
    param.linearRampToValueAtTime(value, t + duration)
  }
  // Streams backed by MediaSource are same-origin. Keep the native path
  // for direct cross-origin URLs, which cannot safely feed a Web Audio graph.
  if (
    media.currentSrc?.startsWith('blob:' + location.origin + '/') ||
    media.currentSrc?.startsWith(location.origin + '/')
  ) {
    try {
      ctx = new AudioContext()
      const gain = ctx.createGain()
      gain.gain.value = 0
      cross = ctx.createGain()
      cross.gain.value = level
      bass = ctx.createBiquadFilter()
      bass.type = 'lowshelf'
      bass.frequency.value = 180
      eq = makeEQ(ctx, bass, cross)
      cross.connect(gain).connect(ctx.destination)
      source = ctx.createMediaElementSource(media)
      source.connect(bass)
      master = gain
      ctx.resume().catch(() => {})
    } catch {
      ctx?.close().catch(() => {})
      eq = null
    }
  }
  function setVolume(v) {
    volume = limit(v)
    if (master) ramp(master.gain, volume, volume === 0 ? 0.008 : 0.045)
    guard()
  }
  media.addEventListener('volumechange', guard)
  media.addEventListener('playing', guard)
  media.addEventListener('loadedmetadata', guard)
  setVolume(volume)
  eq?.(options.eq)
  return {
    setVolume,
    equalize(bands) {
      eq?.(bands)
    },
    mix({ target, seconds, smart }) {
      const end = limit(target),
        duration = Math.max(0.035, Math.min(12, seconds))
      clearInterval(timer)
      if (master) {
        if (smart && !level && end) bass.gain.value = -14
        ramp(bass.gain, smart && !end ? -18 : 0, duration * 0.65)
        ramp(cross.gain, end, duration)
        level = end
        return
      }
      const start = performance.now(),
        initial = level
      timer = setInterval(() => {
        const p = Math.min(1, (performance.now() - start) / (1000 * duration))
        level = initial + (end - initial) * p
        guard()
        if (p === 1) clearInterval(timer)
      }, 16)
    },
  }
}
function mixPlan({ time, length, paused, ended, ad, ready }, seconds) {
  if (
    paused ||
    ended ||
    ad ||
    !ready ||
    !Number.isFinite(length) ||
    !Number.isFinite(time) ||
    !Number.isFinite(seconds) ||
    seconds <= 0
  )
    return null
  const fade = Math.min(seconds, 12, length / 3),
    left = length - time
  if (left < 0.35 || left > fade + 8 || time < 1) return null
  return { fade, left, begin: left <= fade }
}
module.exports = { createOutput, mixPlan }
