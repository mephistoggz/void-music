import { createEqualizer } from './equalizer.cjs'
export function analyze(samples, rate) {
  // 10 ms frames, onset autocorrelation and a rough loudness estimate.
  const step = Math.round(rate / 100),
    energy = []
  let total = 0,
    count = 0
  for (let i = 0; i + step <= samples.length; i += step) {
    let sum = 0
    for (let j = 0; j < step; j += 4) sum += samples[i + j] ** 2
    const rms = Math.sqrt((4 * sum) / step)
    energy.push(rms)
    if (rms > 0.009) {
      total += rms * rms
      count++
    }
  }
  const gain = count ? Math.min(1, Math.max(0.4, 0.13 / Math.sqrt(total / count))) : 1
  function region(start, end) {
    const frame = energy.slice(start, end)
    const peaks = frame.map((v, i) => Math.max(0, v - (frame[i - 1] || 0)))
    let best = 0,
      period = 0,
      phase = 0
    for (let d = 32; d <= 85; d++) {
      let score = 0
      for (let i = d; i < peaks.length; i++) score += peaks[i] * peaks[i - d]
      if (score > best) {
        best = score
        period = d
      }
    }
    best = 0
    for (let p = 0; p < period; p++) {
      let score = 0
      for (let i = p; i < peaks.length; i += period) score += peaks[i]
      if (score > best) {
        best = score
        phase = p
      }
    }
    return { beat: period / 100, offset: (start + phase) / 100 }
  }
  return {
    gain,
    intro: Math.max(0, energy.findIndex((v) => v > 0.012) - 3) / 100,
    end: (energy.findLastIndex((v) => v > 0.012) + 1) / 100,
    head: region(0, 1500),
    tail: region(Math.max(0, energy.length - 3000), energy.length),
  }
}
const cache = new Map()
async function inspect(ctx, t) {
  if (!t || !t.length || t.length > 650 || cache.has(t.id)) return
  cache.set(t.id, null)
  try {
    const res = await fetch('voidmedia://audio/' + t.id)
    if (+res.headers.get('content-length') > 32000000) {
      await res.body.cancel()
      return
    }
    const buffer = await ctx.decodeAudioData(await res.arrayBuffer())
    cache.set(t.id, analyze(buffer.getChannelData(0), buffer.sampleRate))
  } catch {}
}
function glide(param, value, ctx, seconds = 0.03) {
  param.cancelScheduledValues(ctx.currentTime)
  param.setValueAtTime(param.value, ctx.currentTime)
  param.linearRampToValueAtTime(value, ctx.currentTime + seconds)
}
export class Player {
  constructor() {
    this.i = 0
    this.opts = {}
    this.sleep = 0
  }
  init() {
    if (this.ctx) return
    const ctx = (this.ctx = new AudioContext())
    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(ctx.destination)
    this.pre = ctx.createGain()
    this.applyEQ = createEqualizer(ctx, this.pre, this.master)
    this.decks = [0, 1].map(() => {
      const audio = new Audio()
      audio.crossOrigin = 'anonymous'
      const input = ctx.createMediaElementSource(audio)
      const gain = ctx.createGain(),
        bass = ctx.createBiquadFilter(),
        level = ctx.createGain()
      bass.type = 'lowshelf'
      bass.frequency.value = 180
      input.connect(bass).connect(level).connect(gain).connect(this.pre)
      const delay = ctx.createDelay(),
        echo = ctx.createGain()
      delay.delayTime.value = 0.35
      echo.gain.value = 0
      gain.connect(delay).connect(echo).connect(this.pre)
      return { audio, gain, bass, level, echo }
    })
    this.configure(this.opts)
  }
  get active() {
    return this.decks?.[this.i]
  }
  get audio() {
    return this.active?.audio
  }
  configure(opts) {
    this.opts = opts
    if (!this.ctx) return
    const ctx = this.ctx
    glide(this.master.gain, opts.volume, ctx)
    this.applyEQ(opts.eq)
    for (const d of this.decks) glide(d.level.gain, opts.normalize ? cache.get(d.id)?.gain || 1 : 1, ctx, 0.3)
  }
  prepare(t) {
    if (!this.ctx || !(this.opts.smart || this.opts.normalize)) return
    inspect(this.ctx, t).then(() => {
      if (t && this.active.id === t.id && cache.get(t.id))
        glide(this.active.level.gain, this.opts.normalize ? cache.get(t.id)?.gain || 1 : 1, this.ctx, 0.4)
    })
  }
  remaining() {
    if (!this.audio) return Infinity
    const end = this.opts.smart && cache.get(this.active.id)?.end
    return (end || this.audio.duration) - this.audio.currentTime
  }
  async start(track, fade = 0, seek = 0) {
    this.init()
    const ctx = this.ctx
    await ctx.resume()
    const prev = this.active
    const d = this.decks[1 - this.i]
    clearTimeout(d.stop)
    d.audio.pause()
    d.audio.src = 'voidmedia://audio/' + track.id
    d.id = track.id
    d.audio.playbackRate = 1
    const smart = fade > 0 && this.opts.smart
    const a = cache.get(prev.id),
      b = cache.get(track.id)
    let mode = 'Crossfade'
    if (smart && b) seek = Math.min(10, b.intro)
    if (smart && a?.tail.beat && b?.head.beat && Math.abs(a.tail.beat / b.head.beat - 1) < 0.075) {
      const ratio = a.tail.beat / b.head.beat
      prev.audio.playbackRate = ratio
      const phase = (prev.audio.currentTime - a.tail.offset) / ratio
      seek += (((phase + b.head.offset - seek) % b.head.beat) + b.head.beat) % b.head.beat
      mode = 'Beat sync'
    } else if (smart) mode = 'Echo'
    if (seek) d.audio.currentTime = seek
    for (const param of [d.gain.gain, d.bass.gain, d.echo.gain, d.level.gain])
      param.cancelScheduledValues(ctx.currentTime)
    d.gain.gain.value = 0
    d.bass.gain.value = smart ? -14 : 0
    d.echo.gain.value = 0
    d.level.gain.value = this.opts.normalize ? b?.gain || 1 : 1
    await d.audio.play()
    this.i = 1 - this.i
    if (fade && !prev.audio.paused) {
      glide(prev.gain.gain, 0, ctx, fade)
      glide(d.gain.gain, 1, ctx, fade)
      if (smart) {
        glide(prev.bass.gain, -18, ctx, fade * 0.58)
        glide(d.bass.gain, 0, ctx, fade * 0.7)
        if (mode === 'Echo') {
          glide(prev.echo.gain, 0.24, ctx, fade * 0.45)
          prev.echo.gain.linearRampToValueAtTime(0, ctx.currentTime + fade)
        }
      }
      prev.stop = setTimeout(() => prev.audio.pause(), fade * 1000)
    } else {
      prev.audio.pause()
      glide(d.gain.gain, 1, ctx, 0.04)
      d.bass.gain.value = 0
    }
    this.prepare(track)
    return mode
  }
  pause() {
    this.decks?.forEach((d) => d.audio.pause())
    if (this.active) {
      glide(this.active.gain.gain, 1, this.ctx)
      glide(this.active.bass.gain, 0, this.ctx)
    }
  }
  resume() {
    this.ctx.resume()
    return this.audio.play()
  }
  seek(s) {
    if (this.audio && Number.isFinite(s)) this.audio.currentTime = s
  }
  fadeOut(seconds) {
    if (this.ctx) glide(this.master.gain, 0, this.ctx, seconds)
  }
}
