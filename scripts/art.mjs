// Original landscape illustrations generated from seeded noise and light falloff.
import { deflateSync, crc32 } from 'node:zlib'
import { writeFileSync } from 'node:fs'
const word = (value) => {
  const b = Buffer.alloc(4)
  b.writeUInt32BE(value)
  return b
}
function chunk(type, body) {
  const data = Buffer.concat([Buffer.from(type), body])
  return Buffer.concat([word(body.length), data, word(crc32(data))])
}
let seed = 9283
const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const { sin, cos, abs, pow, exp, hypot, atan2, floor, max, min } = Math
const values = Float32Array.from({ length: 65536 }, () => rand())
const val = (x, y) => values[(x + y * 733) & 65535]
const mix = (a, b, r) => a + (b - a) * r
const smooth = (t) => t * t * (3 - 2 * t)
function noise(x, y = 0) {
  const i = floor(x),
    j = floor(y),
    u = smooth(x - i),
    v = smooth(y - j)
  return mix(mix(val(i, j), val(i + 1, j), u), mix(val(i, j + 1), val(i + 1, j + 1), u), v)
}
function fract(x, y, n = 7) {
  let a = 0,
    b = 0.5
  while (n--) {
    a += b * noise(x, y)
    b *= 0.54
    x = x * 2.06 + 23
    y = y * 2.03 - 37
  }
  return a
}
function draw(name, ratio, fn) {
  const h = 640,
    w = h * ratio,
    stride = 1 + w * 3,
    b = Buffer.alloc(stride * h)
  for (let x = 0; x < w; x++) {
    const hills = Array.from({ length: 7 }, (_, i) => fract((x / h) * (3 + i * 0.4), i * 31 + 10, 9))
    for (let y = 0; y < h; y++) {
      const col = fn(x / h, y / h, hills)
      const grain = col[0] === 0 ? 0 : (rand() + rand() - 1) * (ratio > 1 ? 8 : 17)
      for (let c = 0; c < 3; c++) b[y * stride + x * 3 + c + 1] = min(255, max(0, col[c] + grain))
    }
  }
  writeFileSync(
    'assets/' + name + '.png',
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', Buffer.concat([word(w), word(h), Buffer.from([8, 2, 0, 0, 0])])),
      chunk('IDAT', deflateSync(b)),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  )
}
function tint(colors, t) {
  const q = min(0.999999, max(t, 0)) * (colors.length - 1),
    i = floor(q)
  return colors[i].map((v, c) => mix(v, colors[i + 1][c], q - i))
}
function sky(x, y, hills, large) {
  const dx = x - (large ? 2.98 : 0.54),
    dy = y - (large ? 0.426 : 0.38),
    r = hypot(dx, dy),
    a = atan2(dy, dx)
  const radius = large ? 0.261 : 0.243
  const d = r - radius
  const haze = fract(x * 4, y * 5)
  let light = 0.032 + max(0, 1 - abs(dx) * 0.67) * (0.16 + 0.42 * y + 0.25 * (haze - 0.55))
  light += exp(-abs(d) * 6) * (0.65 + fract(3 * cos(a), 3 * sin(a)) * 0.55) * (0.5 - dy * 0.95)
  light +=
    (0.38 + 0.7 * noise(a * 30, r * 6) + noise(a * 150, r * 5) * 0.33) * exp(-abs(d) * 21) * (0.54 - dy * 0.7)
  if (rand() < 0.0019) light += rand() * 0.8
  if (d < 0) light = 0.028 + 0.032 * haze + 0.11 * exp(d * 55)
  if (large) light += exp(-abs(d) * 400) * (0.34 + 0.43 * cos(a + 0.9))
  else if (d < 0) light += 0.68 * max(0, 0.5 - dy * 1.8) * fract(x * 4, y * 42 + dx * dx * 10)
  const shore = 0.827
  for (let i = 0; i < 5; i++) {
    const top = 0.69 + i * 0.05 - (hills[i] - 0.3) * 0.26 - min(1, abs(dx)) * (0.28 - i * 0.015)
    if (y > top && y < shore)
      light =
        0.022 +
        (0.26 - 0.052 * i) * (1.3 - min(1, abs(dx))) +
        (0.13 - i * 0.024) * (y - top) * 7 +
        (hills[i] - 0.4) * 0.04
  }
  if (y >= shore) {
    const ripple = fract(x * 19, y * 430, 4)
    light = 0.028 + (0.19 + 0.62 * exp(-abs(dx) * 7)) * (ripple + 0.22) * exp(-12 * (y - shore))
  }
  return light
}
draw('moon', 1, (x, y, h) =>
  tint(
    [
      [11, 6, 32],
      [56, 29, 105],
      [134, 86, 193],
      [246, 173, 219],
      [253, 231, 206],
    ],
    sky(x, y, h, false),
  ),
)
draw('drift', 1, (x, y, h) => {
  const p = fract(x * 3, 4 * y)
  let t = 0.2 + 0.52 * y + 0.34 * p
  for (let i = 0; i < 6; i++) {
    const edge = 0.44 + i * 0.095 - 0.34 * (h[i] - 0.5) - 0.24 * abs(x - 0.47) + 0.09 * sin(x * 6 + i)
    if (y > edge) t = 0.56 - i * 0.115 + (0.3 - 0.035 * i) * (1 - exp(-7 * (y - edge))) + p * 0.08
  }
  if (hypot(x - 0.34, y - 0.26) < 0.086) t = 1
  return tint(
    [
      [5, 17, 22],
      [10, 53, 58],
      [25, 103, 101],
      [111, 186, 158],
      [239, 246, 199],
    ],
    t,
  )
})
draw('pulse', 1, (x, y) => {
  const u = x - 0.65,
    v = y - 0.49,
    r = hypot(u, v),
    a = atan2(v, u)
  let light = 0.3 + 0.7 * x - 0.45 * y + 0.18 * fract(3 * x, 7 * y)
  if (r < 0.266) light = 1
  const v2 = y - 0.73 + 0.24 * x + 0.071 * sin(x * 5)
  if (v2 > 0) light = 0.49 * exp(-v2 * 9) + 0.23 + 0.3 * sin(v2 * 580) * exp(-v2 * 13)
  if (y > 0.89 - 0.7 * x * x) light = 0.05 + 0.13 * fract(x * 7, y * 24)
  if (y > 0.64 + 0.62 * x * x) light = 0.05
  return tint(
    [
      [23, 7, 21],
      [129, 20, 36],
      [225, 41, 37],
      [252, 94, 48],
      [255, 197, 94],
      [255, 242, 193],
    ],
    light,
  )
})
draw('waves', 1, (x, y) => {
  let light = 0.032 + 0.24 * fract(3 * x, 3 * y) + 0.1 * y
  for (let i = 0; i < 6; i++) {
    let edge = 0.25 + i * 0.124 + 0.13 * sin(x * 5 + i * 0.75) + 0.055 * cos(x * 7 + i * 0.78) + 0.1 * x
    if (y >= edge) {
      const p = (y - edge) * (0.94 + 0.19 * sin(x * 6))
      light = (0.96 - 0.3 * x - 0.055 * i) * exp(-p * 13) + 0.054 + 0.095 * cos(285 * p) * exp(-p * 24)
    }
  }
  return tint(
    [
      [5, 9, 31],
      [11, 36, 107],
      [29, 83, 202],
      [54, 153, 246],
      [152, 230, 255],
      [245, 250, 255],
    ],
    light,
  )
})
draw('ride', 1, (x, y, h) => {
  let t = 0.085 + 0.74 * y + 0.2 * x + 0.19 * (fract(x * 3, y * 9) - 0.48)
  if (hypot(x - 0.51, y - 0.54) < 0.24 && (y < 0.52 || (y * 38) % 1 > 1.6 * (y - 0.48)))
    t = 1.07 - 0.68 * (y - 0.32)
  if (rand() < 0.001) t += 0.4
  for (let i = 0; i < 4; i++)
    if (y > 0.727 - 0.45 * abs(x - 0.5) - 0.12 * (h[i] - 0.44) + i * 0.036) t = 0.28 - 0.078 * i
  if (y > 0.724) {
    const u = abs(x - 0.5),
      v = y - 0.724
    t = 0.035 + 0.42 * exp(-v * 18) * exp(-u * 5)
    const line = abs(u - 1.49 * v)
    t += 0.72 * exp(-line * 97) + 0.17 * exp(-line * 16)
    if (abs(u - 0.025 * v) < 0.039 * v && sin(1.6 / (v + 0.005)) > 0.08) t = 0.96
  }
  return tint(
    [
      [9, 6, 26],
      [35, 18, 75],
      [91, 35, 134],
      [202, 61, 133],
      [255, 116, 77],
      [255, 213, 133],
    ],
    t,
  )
})
