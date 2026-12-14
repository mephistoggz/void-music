// Also serialized into the isolated streaming world. Keep dependencies local.
function createEqualizer(ctx, input, output) {
  const dry = ctx.createGain(),
    wet = ctx.createGain()
  wet.gain.value = 0
  input.connect(dry).connect(output)
  const filters = [60, 230, 910, 3600, 14000].map((hz, i) => {
    const node = ctx.createBiquadFilter()
    node.type = i === 0 ? 'lowshelf' : i === 4 ? 'highshelf' : 'peaking'
    node.frequency.value = hz
    node.Q.value = 0.9
    return node
  })
  input.connect(wet)
  filters.reduce((last, node) => last.connect(node), wet).connect(output)
  function set(param, target) {
    const t = ctx.currentTime
    param.cancelScheduledValues(t)
    param.setValueAtTime(param.value, t)
    param.linearRampToValueAtTime(target, t + 0.025)
  }
  return (bands) => {
    const enabled = bands.some(Boolean)
    filters.forEach((f, i) => set(f.gain, bands[i]))
    set(dry.gain, enabled ? 0 : 1)
    set(wet.gain, enabled ? 10 ** (-Math.max(0, ...bands) / 20) : 0)
  }
}
module.exports = { createEqualizer }
