import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { deflateSync } from 'node:zlib'

const PUBLIC_DIR = resolve(import.meta.dirname, '../public')
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) {
    value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0)
  }
  return value
})

function pngChunk(type, bytes) {
  const chunk = Buffer.alloc(bytes.length + 12)
  chunk.writeUInt32BE(bytes.length, 0)
  chunk.write(type, 4, 4, 'ascii')
  bytes.copy(chunk, 8)
  let crc = 0xffffffff
  for (let i = 4; i < chunk.length - 4; i++) {
    crc = CRC_TABLE[(crc ^ chunk[i]) & 0xff] ^ (crc >>> 8)
  }
  chunk.writeUInt32BE((crc ^ 0xffffffff) >>> 0, chunk.length - 4)
  return chunk
}

function encodePng(image, transparent) {
  const { width, height, pixels } = image
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8
  header[9] = transparent ? 6 : 2

  const channels = transparent ? 4 : 3
  const stride = width * channels + 1
  const scanlines = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    const row = y * stride
    // PNG's Sub filter encodes each channel relative to the pixel on its left.
    scanlines[row] = 1
    for (let x = 0; x < width; x++) {
      const input = 4 * (y * width + x)
      const output = row + 1 + x * channels
      for (let c = 0; c < channels; c++) {
        scanlines[output + c] = pixels[input + c] - (x ? pixels[input + c - 4] : 0)
      }
    }
  }

  return Buffer.concat([
    PNG_SIGNATURE,
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(scanlines, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

function lcg(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 0x100000000
  }
}

const clamp = (value) => Math.max(0, Math.min(1, value))
const lerp = (a, b, t) => a + (b - a) * t
const ease = (t) => t * t * (3 - 2 * t)
const rgb = (hex) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16))
const mix = (a, b, t) => a.map((channel, i) => lerp(channel, b[i], t))

class Raster {
  constructor(width, height, background) {
    this.width = width
    this.height = height
    this.pixels = new Uint8ClampedArray(width * height * 4)
    if (background) this.rect(0, 0, width, height, background)
  }

  blend(index, color, alpha) {
    const pixels = this.pixels
    const behind = pixels[index + 3] / 255 * (1 - alpha)
    const combined = alpha + behind
    for (let channel = 0; channel < 3; channel++) {
      pixels[index + channel] = (color[channel] * alpha + pixels[index + channel] * behind) / combined
    }
    pixels[index + 3] = combined * 255
  }

  paint(left, top, right, bottom, fill, coverage, opacity = 1) {
    const color = typeof fill === 'string' ? rgb(fill) : fill
    const xStart = Math.max(0, Math.floor(left))
    const xEnd = Math.min(this.width, Math.ceil(right))
    if (xStart >= xEnd) return
    const yStart = Math.max(0, Math.floor(top))
    const yEnd = Math.min(this.height, Math.ceil(bottom))
    for (let y = yStart; y < yEnd; y++) {
      let index = (y * this.width + xStart) * 4
      for (let x = xStart; x < xEnd; x++, index += 4) {
        const alpha = coverage(x + 0.5, y + 0.5) * opacity
        if (alpha > 0) this.blend(index, color, alpha)
      }
    }
  }

  rect(x, y, width, height, fill, opacity = 1) {
    this.paint(x, y, x + width, y + height, fill, () => 1, opacity)
  }

  gradient(top, bottom, amount = (t) => t) {
    const start = rgb(top)
    const end = rgb(bottom)
    for (let y = 0; y < this.height; y++) {
      this.rect(0, y, this.width, 1, mix(start, end, amount(y / (this.height - 1))))
    }
  }

  ellipse(x, y, rx, ry, fill, opacity = 1, angle = 0) {
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    const reachX = Math.hypot(rx * cos, ry * sin) + 1
    const reachY = Math.hypot(rx * sin, ry * cos) + 1
    this.paint(x - reachX, y - reachY, x + reachX, y + reachY, fill, (px, py) => {
      const dx = px - x
      const dy = py - y
      const u = (dx * cos + dy * sin) / rx
      const v = (dy * cos - dx * sin) / ry
      // Use the gradient of the ellipse equation for one-pixel edge coverage.
      const slope = Math.hypot(u / rx, v / ry)
      return clamp(0.5 + (1 - u * u - v * v) / (2 * (slope || 1e-6)))
    }, opacity)
  }

  glow(x, y, rx, ry, fill, opacity = 1) {
    this.paint(x - rx, y - ry, x + rx, y + ry, fill, (px, py) => {
      const radius = Math.hypot((px - x) / rx, (py - y) / ry)
      return radius < 1 ? 1 - ease(radius) : 0
    }, opacity)
  }

  roundRect(x, y, width, height, radius, fill, opacity = 1) {
    const halfWidth = width / 2
    const halfHeight = height / 2
    this.paint(x - 1, y - 1, x + width + 1, y + height + 1, fill, (px, py) => {
      const dx = Math.abs(px - x - halfWidth) - halfWidth + radius
      const dy = Math.abs(py - y - halfHeight) - halfHeight + radius
      const distance = Math.hypot(Math.max(0, dx), Math.max(0, dy)) + Math.min(0, Math.max(dx, dy)) - radius
      return clamp(0.5 - distance)
    }, opacity)
  }

  line(x1, y1, x2, y2, thickness, fill, opacity = 1) {
    const radius = thickness / 2
    const dx = x2 - x1
    const dy = y2 - y1
    const lengthSquared = dx * dx + dy * dy || 1
    const reach = radius + 1
    this.paint(Math.min(x1, x2) - reach, Math.min(y1, y2) - reach,
      Math.max(x1, x2) + reach, Math.max(y1, y2) + reach, fill, (x, y) => {
        const t = clamp(((x - x1) * dx + (y - y1) * dy) / lengthSquared)
        return clamp(radius + 0.5 - Math.hypot(x - x1 - t * dx, y - y1 - t * dy))
      }, opacity)
  }

  polygon(points, fill, opacity = 1) {
    const color = rgb(fill)
    const left = Math.max(0, Math.floor(Math.min(...points.map(([x]) => x))))
    const right = Math.min(this.width, Math.ceil(Math.max(...points.map(([x]) => x))))
    const top = Math.max(0, Math.floor(Math.min(...points.map(([, y]) => y))))
    const bottom = Math.min(this.height, Math.ceil(Math.max(...points.map(([, y]) => y))))
    if (left >= right || top >= bottom) return
    const coverage = new Float32Array(right - left)
    const samples = 4
    for (let y = top; y < bottom; y++) {
      coverage.fill(0)
      for (let sample = 0; sample < samples; sample++) {
        const scanY = y + (sample + 0.5) / samples
        const crossings = []
        for (let i = 0; i < points.length; i++) {
          const [x1, y1] = points[i]
          const [x2, y2] = points[(i + 1) % points.length]
          if ((y1 > scanY) !== (y2 > scanY)) {
            crossings.push(lerp(x1, x2, (scanY - y1) / (y2 - y1)))
          }
        }
        crossings.sort((a, b) => a - b)
        for (let i = 0; i < crossings.length; i += 2) {
          const start = Math.max(left, crossings[i])
          const end = Math.min(right, crossings[i + 1])
          for (let x = Math.floor(start); x < end; x++) {
            coverage[x - left] += Math.min(x + 1, end) - Math.max(x, start)
          }
        }
      }
      for (let x = left; x < right; x++) {
        const alpha = clamp(coverage[x - left] / samples) * opacity
        if (alpha > 0) this.blend((y * this.width + x) * 4, color, alpha)
      }
    }
  }
}

// A two-coordinate segment is a straight line. Six coordinates describe
// the two control points and endpoint of a cubic Bézier curve.
function trace(start, segments) {
  const points = [start]
  for (const segment of segments) {
    if (segment.length === 2) {
      points.push(segment)
      continue
    }
    const [x, y] = points.at(-1)
    const [cx1, cy1, cx2, cy2, endX, endY] = segment
    for (let i = 1; i <= 20; i++) {
      const t = i / 20
      const s = 1 - t
      points.push([
        s ** 3 * x + 3 * s * s * t * cx1 + 3 * s * t * t * cx2 + t ** 3 * endX,
        s ** 3 * y + 3 * s * s * t * cy1 + 3 * s * t * t * cy2 + t ** 3 * endY,
      ])
    }
  }
  return points
}

function outline(image, points, thickness, fill, opacity = 1) {
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i - 1]
    const [x2, y2] = points[i]
    image.line(x1, y1, x2, y2, thickness, fill, opacity)
  }
}

function arc(image, x, y, rx, ry, start, end, thickness, fill, opacity = 1) {
  const outer = []
  const inner = []
  const radius = thickness / 2
  for (let i = 0; i <= 24; i++) {
    const angle = lerp(start, end, i / 24) * Math.PI / 180
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    const length = Math.hypot(cos / rx, sin / ry)
    const dx = radius * cos / (rx * length)
    const dy = radius * sin / (ry * length)
    outer.push([x + rx * cos + dx, y + ry * sin + dy])
    inner.push([x + rx * cos - dx, y + ry * sin - dy])
  }
  image.polygon(outer.concat(inner.reverse()), fill, opacity)
}

function repeat(image, draw, vertical = true) {
  const { width, height } = image
  for (const offsetX of [-width, 0, width]) {
    for (const offsetY of vertical ? [-height, 0, height] : [0]) {
      draw(offsetX, offsetY)
    }
  }
}

// Each hex value is one row of five bits, starting at the top of the glyph.
const FONT = {
  A: '0e 11 11 1f 11 11 11', B: '1e 11 11 1e 11 11 1e',
  C: '0e 11 10 10 10 11 0e', D: '1e 11 11 11 11 11 1e',
  E: '1f 10 10 1e 10 10 1f', F: '1f 10 10 1e 10 10 10',
  G: '0e 11 10 17 11 11 0f', H: '11 11 11 1f 11 11 11',
  I: '1f 04 04 04 04 04 1f', J: '07 02 02 02 12 12 0c',
  K: '11 12 14 18 14 12 11', L: '10 10 10 10 10 10 1f',
  M: '11 1b 15 15 11 11 11', N: '11 19 15 13 11 11 11',
  O: '0e 11 11 11 11 11 0e', P: '1e 11 11 1e 10 10 10',
  Q: '0e 11 11 11 15 12 0d', R: '1e 11 11 1e 14 12 11',
  S: '0f 10 10 0e 01 01 1e', T: '1f 04 04 04 04 04 04',
  U: '11 11 11 11 11 11 0e', V: '11 11 11 11 11 0a 04',
  W: '11 11 11 15 15 1b 11', X: '11 11 0a 04 0a 11 11',
  Y: '11 11 0a 04 04 04 04', Z: '1f 01 02 04 08 10 1f',
  ' ': '00 00 00 00 00 00 00', "'": '04 04 08 00 00 00 00',
}

function lettering(image, text, center, top, scale, fill) {
  const left = Math.round(center - (text.length * 6 - 1) * scale / 2)
  for (const [i, letter] of [...text].entries()) {
    const rows = FONT[letter].split(' ').map((bits) => Number.parseInt(bits, 16))
    for (const [y, bits] of rows.entries()) {
      for (let x = 0; x < 5; x++) {
        if (bits & (1 << (4 - x))) {
          image.rect(left + (i * 6 + x) * scale, top + y * scale, scale, scale, fill)
        }
      }
    }
  }
}

function cloud(image, x, y, width, height, opacity) {
  const puffs = [
    [-0.58, 0.13, 0.43, 0.51], [-0.19, -0.14, 0.47, 0.77],
    [0.23, -0.01, 0.52, 0.66], [0.63, 0.24, 0.39, 0.44],
    [0.01, 0.26, 0.84, 0.49],
  ]
  for (const [dx, dy, rx, ry] of puffs) {
    image.glow(x + dx * width, y + dy * height, rx * width * 1.18, ry * height * 1.25, '#FFFFFF', opacity * 0.32)
    image.ellipse(x + dx * width, y + dy * height, rx * width, ry * height, '#FFFFFF', opacity * 0.24)
  }
}

function makeSky() {
  const image = new Raster(2048, 1024)
  image.gradient('#4FB8FF', '#DFF4FF')
  image.glow(1735, 164, 300, 156, '#FFF2B8', 0.60)
  image.glow(1735, 164, 103, 100, '#FFF8D4', 0.66)
  image.ellipse(1735, 164, 42, 42, '#FFFAE0', 0.48)

  const clusters = [
    [23, 329, 136, 34], [160, 455, 112, 29], [248, 205, 89, 26],
    [365, 627, 155, 37], [469, 319, 136, 34], [644, 508, 107, 29],
    [798, 223, 119, 30], [924, 665, 174, 38], [1030, 383, 147, 44],
    [1216, 507, 123, 33], [1385, 263, 119, 29], [1485, 611, 166, 39],
    [1648, 436, 113, 33], [1891, 534, 173, 38],
  ]
  repeat(image, (dx) => {
    for (const [x, y, width, height] of clusters) cloud(image, x + dx, y, width, height, 0.73)
  }, false)
  return image
}

function makeLawn() {
  const image = new Raster(512, 512, '#7ED26B')
  const random = lcg(0x51a70)
  for (let i = 0; i < 140; i++) {
    const x = random() * image.width
    const y = random() * image.height
    const size = 8 + random() * 24
    const fill = i % 2 ? '#6FC45E' : '#8FDD7C'
    repeat(image, (dx, dy) => image.glow(x + dx, y + dy, size, size * 0.68, fill, 0.39))
  }
  for (let i = 0; i < 6500; i++) {
    const x = random() * image.width
    const y = random() * image.height
    const length = 0.9 + random() * 2.1
    const angle = random() * 2 - 1
    const fill = i % 2 ? '#6FC45E' : '#8FDD7C'
    repeat(image, (dx, dy) => image.ellipse(x + dx, y + dy, 0.65, length, fill, 0.84, angle))
  }
  return image
}

function makeChecker() {
  const image = new Raster(512, 512, '#F7F2E7')
  for (let y = 0; y < 8; y++) {
    for (let x = (y + 1) % 2; x < 8; x += 2) {
      image.rect(x * 64, y * 64, 64, 64, '#E4534B')
    }
  }
  return image
}

function makeTablecloth() {
  const image = new Raster(512, 512, '#FFFDF7')
  repeat(image, (dx, dy) => {
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        image.ellipse(dx + col * 64 + (row % 2 ? 0 : 32), dy + row * 64 + 32, 11, 11, '#BFE3F5')
      }
    }
  })
  return image
}

function makeMushroomCap() {
  const image = new Raster(512, 512, '#E8404A')
  const spots = [
    [90, 67, 26], [228, 58, 34], [378, 87, 38], [465, 158, 19],
    [155, 169, 28], [298, 173, 21], [74, 256, 36], [220, 279, 38],
    [386, 256, 27], [108, 408, 24], [294, 400, 35], [443, 426, 30],
  ]
  for (const [x, y, radius] of spots) image.ellipse(x, y, radius, radius, '#FFF8F0')
  return image
}

function makeHedge() {
  const image = new Raster(512, 512, '#2F7D3F')
  const random = lcg(0x6ed63)
  const shades = ['#2A6E37', '#3E9C50', '#55B063']
  for (let i = 0; i < 735; i++) {
    const x = random() * image.width
    const y = random() * image.height
    const length = 7 + random() * 11
    const width = 3 + random() * 6
    const angle = random() * Math.PI
    const fill = shades[Math.floor(random() * shades.length)]
    const vx = Math.cos(angle) * length
    const vy = Math.sin(angle) * length
    repeat(image, (dx, dy) => {
      const px = x + dx
      const py = y + dy
      image.ellipse(px + 1, py + 2, length + 1, width + 1, '#235A32', 0.37, angle)
      image.ellipse(px, py, length, width, fill, 1, angle)
      if (i % 3 === 0) image.line(px - 0.53 * vx, py - 0.53 * vy, px + 0.37 * vx, py + 0.37 * vy, 1.2, '#ACD880', 0.30)
    })
  }
  return image
}

function makeWater() {
  const image = new Raster(512, 512)
  // Return to the first row's color at the bottom so the vertical gradient tiles.
  image.gradient('#6CC6F0', '#3E9ED8', (t) => t < 0.76 ? ease(t / 0.76) : ease((1 - t) / 0.24))
  const random = lcg(0x7a7e2)
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 7; col++) {
      const x = (col + random() * 0.7 + (row % 2) / 2) * (512 / 7)
      const y = (row + random() * 0.85) * 64
      const rx = 9 + random() * 22
      const ry = 3 + random() * 6
      const start = 18 + random() * 32
      repeat(image, (dx, dy) => {
        const px = x + dx
        const py = y + dy
        arc(image, px, py, rx, ry, start, 168, 1.25, '#BCE9FF', 0.57)
        if (col % 2 === 0) arc(image, px + 4, py + 5, rx * 0.73, ry * 0.81, 20, 142, 0.9, '#BCE9FF', 0.44)
      })
    }
  }
  return image
}

function emblem(image, suit, x, y, size, fill) {
  const at = (points) => points.map(([px, py]) => [x + px * size, y + py * size])
  const shape = (start, segments) => image.polygon(at(trace(start, segments)), fill)
  const oval = (px, py, rx, ry) => image.ellipse(x + px * size, y + py * size, rx * size, ry * size, fill)

  if (suit === 'heart') {
    shape([0, 0.45], [
      [-0.16, 0.26, -0.48, 0.09, -0.48, -0.16],
      [-0.48, -0.43, -0.17, -0.52, 0, -0.26],
      [0.17, -0.52, 0.48, -0.43, 0.48, -0.16],
      [0.48, 0.09, 0.16, 0.26, 0, 0.45],
    ])
  } else if (suit === 'diamond') {
    image.polygon(at([[0, -0.49], [0.40, 0], [0, 0.49], [-0.40, 0]]), fill)
  } else {
    shape([-0.22, 0.46], [
      [-0.05, 0.32, -0.08, 0.12, -0.06, -0.04],
      [0.06, -0.04],
      [0.08, 0.12, 0.05, 0.32, 0.22, 0.46],
    ])
    if (suit === 'spade') {
      shape([0, -0.49], [
        [-0.16, -0.29, -0.47, -0.14, -0.47, 0.09],
        [-0.47, 0.32, -0.14, 0.40, 0, 0.17],
        [0.14, 0.40, 0.47, 0.32, 0.47, 0.09],
        [0.47, -0.14, 0.16, -0.29, 0, -0.49],
      ])
    } else {
      oval(0, -0.24, 0.245, 0.255)
      oval(-0.23, 0.06, 0.25, 0.245)
      oval(0.23, 0.06, 0.25, 0.245)
    }
  }
}

function makeCard(suit, ink) {
  const image = new Raster(256, 384)
  image.roundRect(10, 13, 236, 369, 27, '#734032', 0.20)
  image.roundRect(8, 7, 240, 369, 27, '#922C37')
  image.roundRect(11, 10, 234, 363, 25, '#DB5B56')
  image.roundRect(17, 16, 222, 351, 20, '#FFFEFA')
  image.roundRect(27, 26, 202, 331, 16, '#E8BA9B')
  image.roundRect(29, 28, 198, 327, 14, '#FFFDFA')
  image.glow(128, 192, 94, 114, '#F7E3CA', 0.65)

  // Each corner carries a small suit mark and two gold dots.
  for (const [x, y, mirror] of [[49, 54, 1], [207, 330, -1]]) {
    emblem(image, suit, x, y, 24, ink)
    image.ellipse(x + mirror * 24, y, 2.6, 2.6, '#D49767')
    image.ellipse(x, y + mirror * 22, 2.2, 2.2, '#D49767')
  }
  for (const y of [99, 285]) {
    image.ellipse(128, y, 5, 5, '#D79E6E')
    image.ellipse(111, y, 2.3, 2.3, '#D79E6E')
    image.ellipse(145, y, 2.3, 2.3, '#D79E6E')
  }

  emblem(image, suit, 130, 197, 125, '#E8CFB8')
  emblem(image, suit, 128, 191, 125, ink)
  const shine = ink === '#C63549' ? '#F37973' : '#785549'
  const highlightPositions = { heart: [-31, -24], diamond: [-16, -13], spade: [-26, 4], club: [-8, -33] }
  const [hx, hy] = highlightPositions[suit]
  image.ellipse(128 + hx, 191 + hy, 11, 3.4, shine, 0.72, -0.87)
  return image
}

function makeWonderlandSign() {
  const image = new Raster(512, 256, '#562F23')
  image.roundRect(7, 7, 498, 242, 13, '#6B3C25')
  image.roundRect(12, 12, 488, 232, 10, '#B5834C')
  image.roundRect(17, 17, 478, 222, 8, '#8B5A2B')
  for (const y of [78, 172]) {
    image.rect(20, y, 472, 3, '#674123')
    image.rect(20, y + 3, 472, 2, '#AD7945')
  }

  const random = lcg(0x600d)
  for (let i = 0; i < 76; i++) {
    const x = 30 + random() * 400
    const y = 23 + random() * 207
    const length = Math.min(478 - x, 6 + random() * 74)
    const lift = random() * 3 - 1.5
    outline(image, trace([x, y], [[x + length * 0.3, y + lift, x + length * 0.7, y - lift, x + length, y]]),
      1.25, i % 2 ? '#5D3626' : '#DBAB6B', 0.24)
  }

  for (const x of [38, 474]) {
    for (const y of [38, 218]) {
      image.ellipse(x, y, 7, 7, '#573628')
      image.ellipse(x, y - 1, 5, 5, '#CD9F66')
      image.line(x - 2.3, y, x + 2.3, y - 2, 1, '#704930')
    }
  }
  lettering(image, 'WONDERLAND', 258, 109, 6, '#5C3323')
  lettering(image, 'WONDERLAND', 256, 105, 6, '#FFF3D6')
  image.line(185, 157, 233, 157, 2, '#C59359')
  image.line(279, 157, 327, 157, 2, '#C59359')
  emblem(image, 'diamond', 256, 157, 12, '#E9BE83')
  return image
}

function makeTeaPartySign() {
  const image = new Raster(512, 128)
  image.roundRect(9, 12, 494, 109, 19, '#783B2D', 0.21)
  image.roundRect(6, 7, 500, 109, 18, '#9F3A2E')
  image.roundRect(9, 10, 494, 103, 15, '#D66B50')
  image.roundRect(13, 14, 486, 95, 12, '#FFF3D6')
  image.roundRect(21, 22, 470, 79, 8, '#DA8062')
  image.roundRect(23, 24, 466, 75, 6, '#FFF3D6')
  image.glow(222, 55, 193, 37, '#FFFDF2', 0.92)
  lettering(image, 'TEA PARTY IS THIS WAY', 239, 51, 3, '#C0392B')
  image.line(442, 62, 472, 62, 3, '#C0392B')
  image.line(463, 53, 473, 62, 3, '#C0392B')
  image.line(473, 62, 463, 71, 3, '#C0392B')
  return image
}

function posterLandscape(image) {
  image.gradient('#62BCEB', '#E5F8F4', (t) => clamp(t * 2.4))
  image.glow(1090, 113, 183, 134, '#FFF2BA', 0.74)
  image.glow(1090, 113, 90, 87, '#FFF5C5', 0.8)
  image.ellipse(1090, 113, 41, 41, '#FFF8D7', 0.84)
  for (const [x, y, rx, ry] of [
    [50, 173, 115, 30], [198, 237, 131, 30], [383, 265, 118, 23],
    [872, 265, 110, 25], [1032, 201, 126, 30], [1247, 238, 120, 31],
  ]) cloud(image, x, y, rx, ry, 0.92)

  image.polygon(trace([0, 321], [
    [146, 244, 312, 283, 477, 329], [690, 368, 752, 255, 958, 284],
    [1113, 302, 1188, 274, 1280, 267], [1280, 720], [0, 720],
  ]), '#AEDC8A')
  image.polygon(trace([0, 364], [
    [157, 310, 298, 321, 486, 375], [690, 424, 944, 309, 1280, 364],
    [1280, 720], [0, 720],
  ]), '#8CD174')
  image.polygon(trace([0, 436], [
    [172, 380, 345, 438, 559, 436], [818, 433, 989, 357, 1280, 422],
    [1280, 720], [0, 720],
  ]), '#72BF63')
  image.glow(654, 526, 697, 275, '#CBDF7E', 0.66)

  const random = lcg(0xa11ce)
  const grass = ['#6FB662', '#A6D77A', '#5CAB63', '#BDDD88']
  for (let i = 0; i < 380; i++) {
    const x = random() * 1280
    const y = 374 + random() * 345
    const scale = lerp(0.42, 1.4, (y - 374) / 345)
    image.ellipse(x, y, (2 + random() * 6) * scale, (0.6 + random()) * scale, grass[i % grass.length], 0.72)
  }

  for (const [x, y, direction] of [[0, 468, 1], [1280, 440, -1]]) {
    for (let i = 0; i < 26; i++) {
      const leafX = x + direction * (3 + random() ** 2 * 162)
      const leafY = y - random() * 141
      const color = ['#559E5B', '#68B766', '#79C66A', '#9DD481'][i % 4]
      image.ellipse(leafX, leafY, 10 + random() * 30, 6 + random() * 9, color, 0.85,
        direction * (random() * 1.6 - 1.1))
    }
  }
}

function posterTitle(image) {
  const banner = (x, y, direction) => {
    image.polygon([[x, y], [x + direction * 83, y], [x + direction * 64, y + 27],
      [x + direction * 83, y + 52], [x, y + 52]], '#A84142')
    image.polygon([[x, y + 3], [x + direction * 76, y + 3], [x + direction * 58, y + 27],
      [x + direction * 76, y + 47], [x, y + 47]], '#EC8A78')
  }
  banner(392, 188, -1)
  banner(888, 188, 1)
  image.roundRect(366, 172, 548, 75, 20, '#923B3B')
  image.roundRect(371, 176, 538, 66, 16, '#EA806E')
  image.roundRect(375, 180, 530, 58, 13, '#FFF4D4')
  lettering(image, 'TEA PARTY', 640, 188, 6, '#A4373E')
  emblem(image, 'diamond', 411, 209, 18, '#D98B64')
  emblem(image, 'diamond', 869, 209, 18, '#D98B64')

  lettering(image, 'WONDERLAND', 643, 65, 14, '#E9AD79')
  for (const [dx, dy] of [[-4, 0], [4, 0], [0, -4], [0, 4], [-3, -3], [3, 3], [-3, 3], [3, -3]]) {
    lettering(image, 'WONDERLAND', 640 + dx, 60 + dy, 14, '#FFF7DD')
  }
  lettering(image, 'WONDERLAND', 640, 60, 14, '#853341')
  emblem(image, 'heart', 138, 111, 67, '#B43946')
  emblem(image, 'heart', 138, 106, 60, '#E25259')
  image.ellipse(123, 94, 8, 3, '#FFB3A4', 0.88, -0.76)
  emblem(image, 'heart', 1183, 163, 58, '#B43946')
  emblem(image, 'heart', 1183, 159, 52, '#E25259')
  image.ellipse(1170, 149, 7, 3, '#FFB3A4', 0.88, -0.76)
  for (const [x, y, size] of [[170, 73, 13], [107, 143, 11], [1138, 165, 14], [1202, 123, 11]]) {
    emblem(image, 'diamond', x, y, size, '#FFF3CA')
  }
}

function posterChecker(image) {
  // Rows widen with distance from the horizon to suggest a path in perspective.
  const rows = Array.from({ length: 9 }, (_, i) => {
    const depth = (i / 8) ** 1.65
    return [lerp(418, 720, depth), lerp(127, 452, depth)]
  })
  const pathX = (halfWidth, col) => 640 + halfWidth * (col / 4 - 1)
  image.polygon([[499, 418], [781, 418], [1112, 720], [168, 720]], '#508E55', 0.34)
  image.polygon([[508, 416], [772, 416], [1100, 720], [180, 720]], '#CFA985')
  image.polygon([[513, 418], [767, 418], [1092, 720], [188, 720]], '#F7F2E7')
  for (let row = 0; row < 8; row++) {
    const [topY, topWidth] = rows[row]
    const [bottomY, bottomWidth] = rows[row + 1]
    const red = row % 2 ? '#E4534B' : '#E55C55'
    for (let col = (row + 1) % 2; col < 8; col += 2) {
      image.polygon([[pathX(topWidth, col), topY], [pathX(topWidth, col + 1), topY],
        [pathX(bottomWidth, col + 1), bottomY], [pathX(bottomWidth, col), bottomY]], red)
    }
  }
}

function posterMushroom(image, x, y, scale) {
  const at = (points) => points.map(([px, py]) => [x + px * scale, y + py * scale])
  const shape = (start, segments, fill) => image.polygon(at(trace(start, segments)), fill)
  const oval = (px, py, rx, ry, fill, opacity = 1, angle = 0) =>
    image.ellipse(x + px * scale, y + py * scale, rx * scale, ry * scale, fill, opacity, angle)

  image.glow(x + 11 * scale, y + 1, 105 * scale, 21 * scale, '#42794E', 0.68)
  shape([-35, -110], [
    [-29, -80, -29, -43, -43, -13], [-48, 2, -16, 7, 11, 5],
    [31, 4, 46, -1, 41, -17], [28, -52, 30, -81, 34, -111],
  ], '#9F6446')
  shape([-28, -110], [
    [-22, -81, -23, -41, -36, -14], [-42, -1, -12, 3, 10, 0],
    [31, -1, 38, -6, 34, -17], [22, -53, 23, -80, 27, -110],
  ], '#F2D5A8')
  shape([-18, -107], [[-11, -74, -17, -35, -26, -12], [-28, -5, -3, -5, 8, -9],
    [7, -38, 6, -80, 13, -106]], '#FFF0CF')
  oval(0, -104, 100, 24, '#943F37')
  oval(0, -103, 92, 18, '#E4AA87')
  for (const dx of [-61, -37, -15, 15, 37, 61]) {
    image.line(x + dx * scale, y - 111 * scale, x + dx * 1.06 * scale, y - (90 + Math.abs(dx) * 0.12) * scale,
      1.8 * scale, '#AD6552', 0.55)
  }
  shape([-110, -108], [
    [-106, -148, -57, -212, -6, -212],
    [52, -214, 95, -162, 107, -114], [114, -85, 57, -97, 4, -99],
    [-44, -100, -115, -83, -110, -108],
  ], '#9F3740')
  shape([-104, -110], [
    [-96, -149, -54, -206, -5, -207],
    [50, -209, 89, -162, 101, -115], [110, -90, 53, -103, 4, -104],
    [-41, -106, -113, -90, -104, -110],
  ], '#E84F52')
  image.glow(x - 19 * scale, y - 161 * scale, 69 * scale, 43 * scale, '#FF966F', 0.79)
  for (const [dx, dy, rx, ry, angle] of [
    [-34, -180, 14, 8, -0.50], [14, -193, 10, 6, 0.27], [51, -169, 13, 8, 0.54],
    [0, -153, 17, 12, -0.17], [-70, -139, 13, 8, -0.49], [37, -124, 15, 9, 0.14],
    [-36, -120, 10, 7, 0.11], [78, -128, 9, 5, 0.51],
  ]) {
    oval(dx + 1, dy + 2, rx, ry, '#B54943', 0.35, angle)
    oval(dx, dy, rx, ry, '#FFF4D8', 1, angle)
  }
}

function posterCup(image, x, y, scale, trim, side) {
  const at = (points) => points.map(([px, py]) => [x + px * scale, y + py * scale])
  const oval = (px, py, rx, ry, fill, opacity = 1) =>
    image.ellipse(x + px * scale, y + py * scale, rx * scale, ry * scale, fill, opacity)

  oval(3, 12, 58, 13, '#7D9E9C', 0.26)
  oval(0, 9, 57, 14, trim)
  oval(0, 6, 54, 13, '#FFFDF4')
  oval(0, 6, 45, 9, '#DDECE7')
  oval(side * 39, -14, 17, 15, trim)
  oval(side * 40, -14, 12, 10, '#FFFDF3')
  oval(side * 41, -14, 7, 6, '#E2ECE5')
  image.polygon(at(trace([-35, -26], [[-34, -5, -25, 7, 0, 7], [25, 7, 34, -5, 35, -26]])), trim)
  image.polygon(at(trace([-31, -25], [[-30, -8, -22, 2, 0, 2], [22, 2, 30, -8, 31, -25]])), '#FFFDF1')
  oval(0, -25, 35, 11, trim)
  oval(0, -26, 31, 8, '#FFFDF1')
  oval(0, -25, 27, 5.5, '#AE684B')
  oval(-5, -26, 15, 2.4, '#E7AA63')
  emblem(image, 'heart', x, y - 9 * scale, 13 * scale, '#D9686B')
}

function posterTable(image) {
  image.glow(650, 603, 237, 57, '#653F37', 0.45)
  for (const [x, foot] of [[490, 464], [788, 817]]) {
    image.polygon([[x - 14, 449], [x + 17, 449], [foot + 14, 606], [foot - 13, 606]], '#905235')
    image.polygon([[x - 9, 453], [x + 4, 453], [foot + 2, 604], [foot - 8, 604]], '#C68B59')
    image.ellipse(foot + 0.5, 606, 14, 6, '#905235')
  }

  image.polygon(trace([410, 431], [[870, 431], [875, 469, 890, 502, 893, 525],
    [862, 561, 790, 548, 758, 566], [723, 582, 676, 566, 639, 578],
    [593, 590, 556, 564, 509, 572], [464, 575, 421, 558, 387, 537],
    [393, 508, 406, 472, 410, 431]]), '#879F9A')
  image.polygon(trace([413, 427], [[867, 427], [877, 479, 882, 503, 889, 522],
    [858, 556, 784, 543, 754, 560], [716, 575, 674, 562, 636, 573],
    [589, 585, 552, 557, 509, 566], [460, 569, 423, 553, 391, 533],
    [402, 499, 407, 468, 413, 427]]), '#FFFCED')
  for (const [x, bottom, dx] of [[456, 547, -25], [514, 562, 9], [580, 566, -12],
    [650, 567, 18], [725, 561, 13], [794, 549, -11], [842, 544, 20]]) {
    image.polygon(trace([x, 454], [[x + 15, 453], [x + 16, 484, x + dx + 10, bottom - 17, x + dx + 10, bottom],
      [x + dx - 6, bottom - 6], [x + dx, bottom - 37, x + 2, 477, x, 454]]), '#ABD1D3', 0.40)
  }
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 9; col++) {
      const x = 448 + col * 46 + row * 15
      const y = 506 + row * 22 + 22 * (1 - ((x - 640) / 236) ** 2)
      image.ellipse(x, y, 4.8, 3.5, '#B4D9E3', 0.90)
    }
  }

  image.ellipse(640, 435, 236, 56, '#94B9B9')
  image.ellipse(640, 431, 236, 52, '#FFFEF6')
  image.ellipse(640, 430, 222, 45, '#E6F4EB')
  image.ellipse(640, 428, 215, 43, '#FFFDEF')
  emblem(image, 'heart', 647, 529, 59, '#D34B54')
  image.ellipse(633, 518, 6, 2.5, '#FBA4A0', 0.90, -0.8)

  image.ellipse(655, 423, 61, 15, '#89A49A', 0.32)
  arc(image, 686, 386, 28, 24, -107, 81, 11, '#A63C42')
  arc(image, 686, 384, 28, 24, -103, 72, 5, '#F08073')
  image.polygon(trace([617, 387], [[597, 389, 589, 372, 575, 369], [573, 375],
    [588, 394, 592, 409, 619, 407]]), '#AC3C43')
  image.polygon(trace([617, 389], [[600, 390, 591, 375, 576, 372], [583, 378],
    [595, 395, 600, 406, 619, 402]]), '#ED706A')
  image.ellipse(650, 394, 50, 31, '#A13942')
  image.ellipse(650, 391, 47, 28, '#E4595A')
  image.glow(632, 383, 29, 19, '#FF9473', 0.83)
  image.ellipse(650, 367, 33, 10, '#A73840')
  image.ellipse(650, 365, 31, 8, '#F38272')
  image.ellipse(649, 355, 8, 7.5, '#A63941')
  image.ellipse(647, 352, 4, 2.8, '#F5A38A')
  posterCup(image, 530, 434, 0.84, '#7DADB7', -1)
  posterCup(image, 745, 449, 1, '#CD8F7D', 1)
  outline(image, trace([526, 395], [[508, 379, 546, 373, 524, 356]]), 2.8, '#FFFCEF', 0.58)
  outline(image, trace([744, 404], [[724, 388, 761, 378, 744, 361]]), 3.2, '#FFFCEF', 0.58)
}

function posterFlowers(image) {
  const flowers = [
    [84, 565, 0.66], [129, 641, 0.88], [156, 669, 0.48], [329, 591, 0.61],
    [91, 677, 1], [32, 643, 0.68], [1189, 664, 0.87], [1219, 600, 0.70],
    [926, 562, 0.44], [1239, 634, 0.57], [1124, 693, 0.95],
  ]
  for (const [x, y, scale] of flowers) {
    image.line(x, y, x + 2 * scale, y + 29 * scale, 2.5 * scale, '#497F42')
    image.ellipse(x - 5 * scale, y + 19 * scale, 7 * scale, 3 * scale, '#65A54F', 1, 0.55)
    image.ellipse(x + 7 * scale, y + 23 * scale, 7.5 * scale, 3.3 * scale, '#86BE58', 1, -0.53)
    for (let i = 0; i < 5; i++) {
      const angle = i * 2 * Math.PI / 5 - Math.PI / 2
      image.ellipse(x + Math.cos(angle) * 5.5 * scale, y + Math.sin(angle) * 5.5 * scale,
        4.7 * scale, 3.7 * scale, '#FFF5CD', 1, angle)
    }
    image.ellipse(x, y, 3.9 * scale, 3.9 * scale, '#E9A85E')
  }
}

function makeThumbnail() {
  const image = new Raster(1280, 720)
  posterLandscape(image)
  posterTitle(image)
  posterChecker(image)
  posterMushroom(image, 218, 585, 1.07)
  posterMushroom(image, 1054, 564, 0.90)
  posterMushroom(image, 1162, 642, 0.61)
  posterTable(image)
  posterFlowers(image)
  return image
}

const textures = [
  ['sky.png', makeSky],
  ['lawn.png', makeLawn],
  ['checker.png', makeChecker],
  ['tablecloth.png', makeTablecloth],
  ['mushroom-cap.png', makeMushroomCap],
  ['hedge.png', makeHedge],
  ['water.png', makeWater],
  ['card-heart.png', () => makeCard('heart', '#C63549'), true],
  ['card-spade.png', () => makeCard('spade', '#342821'), true],
  ['card-club.png', () => makeCard('club', '#342821'), true],
  ['card-diamond.png', () => makeCard('diamond', '#C63549'), true],
  ['wonderland-sign.png', makeWonderlandSign],
  ['tea-party-sign.png', makeTeaPartySign, true],
  ['thumbnail.png', makeThumbnail],
]

mkdirSync(PUBLIC_DIR, { recursive: true })
for (const [name, draw, transparent = false] of textures) {
  writeFileSync(join(PUBLIC_DIR, name), encodePng(draw(), transparent))
}
console.log('Generated ' + textures.length + ' PNG textures in public/')
