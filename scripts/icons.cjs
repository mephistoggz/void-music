// Run with electron scripts/icons.cjs on macOS. Use the original Void artwork
// once for each resolution, keeping the source proportions and clear background.
const { nativeImage } = require('electron')
const fs = require('node:fs')
const { join } = require('node:path')
const { execFileSync } = require('node:child_process')
const { tmpdir } = require('node:os')
const dir = fs.mkdtempSync(join(tmpdir(), 'void-icons-'))
const output = join(dir, 'Void.iconset')
fs.mkdirSync(output)
const source = nativeImage
  .createFromPath(join(__dirname, '../assets/icon.png'))
  .crop({ x: 82, y: 81, width: 858, height: 862 })
function raster(size, target) {
  const image = source.resize({ width: target, height: target, quality: 'best' })
  const padding = Math.floor((size - target) / 2)
  const bytes = Buffer.alloc(size * size * 4)
  const pixels = image.toBitmap()
  for (let y = 0; y < target; y++)
    pixels.copy(bytes, 4 * ((y + padding) * size + padding), y * target * 4, (y + 1) * target * 4)
  return nativeImage.createFromBitmap(bytes, { width: size, height: size }).toPNG()
}
try {
  for (const points of [16, 32, 128, 256, 512])
    for (const scale of [1, 2]) {
      const side = points * scale
      const name = 'icon_' + points + 'x' + points + (scale === 2 ? '@2x' : '') + '.png'
      fs.writeFileSync(join(output, name), raster(side, (side * 13) / 16))
    }
  execFileSync('iconutil', ['-c', 'icns', output, '-o', 'assets/icon.icns'])
  const sizes = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256]
  const index = Buffer.alloc(6 + sizes.length * 16)
  index.writeUInt16LE(1, 2)
  index.writeUInt16LE(sizes.length, 4)
  let offset = index.length
  const frames = sizes.map((size, i) => {
    const frame = raster(size, size < 24 ? size : size - 2 * Math.round(size / 32))
    const base = 6 + i * 16
    index[base] = index[base + 1] = size % 256
    index.writeUInt16LE(1, base + 4)
    index.writeUInt16LE(32, base + 6)
    index.writeUInt32LE(frame.length, base + 8)
    index.writeUInt32LE(offset, base + 12)
    offset += frame.length
    return frame
  })
  fs.writeFileSync('assets/icon.ico', Buffer.concat([index, ...frames]))
} finally {
  fs.rmSync(dir, { recursive: true, force: true })
}
process.exit()
