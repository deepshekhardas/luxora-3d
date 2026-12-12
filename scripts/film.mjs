import { createCanvas, loadImage, GlobalFonts } from '@napi-rs/canvas'
import { writeFileSync, mkdirSync, unlinkSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { model } from '../src/raster.ts'
import { defaults, fabrics, woods, price, usd } from '../src/catalog.ts'
mkdirSync('dist', { recursive: true })
const proof = process.argv.includes('--proof')
for (const [name, fn] of [
  ['Form', 'cormorant-garamond'],
  ['Body', 'manrope'],
])
  GlobalFonts.registerFromPath(
    'node_modules/@fontsource-variable/' + fn + '/files/' + fn + '-latin-wght-normal.woff2',
    name,
  )
const photos = await Promise.all(
  ['luma', 'sera', 'mira'].map((s) => loadImage('public/' + s + '.webp')),
)
const c = createCanvas(1280, 720),
  g = c.getContext('2d'),
  fps = 24
const art = createCanvas(820, 615),
  p = art.getContext('2d'),
  pixels = p.createImageData(820, 615)
const shape = [0, 1, 2].map((i) => model(defaults(i)))
const cream = '#faf7ef',
  coal = '#2c271f',
  muted = '#6b6257',
  gold = '#886334'
const clamp = (t) => Math.max(0, Math.min(1, t)),
  ease = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t))
function box(x, y, w, h, fill) {
  g.fillStyle = fill
  g.fillRect(x, y, w, h)
}
function text(s, x, y, size, col = coal, type = 'Body', space = 0, alignment = 'left') {
  g.fillStyle = col
  g.textAlign = alignment
  g.letterSpacing = space + 'px'
  g.font = (type === 'Body' ? '600 ' : '500 ') + size + 'px ' + type
  g.fillText(s, x, y)
}
function ellipse(x, y, w, h, color) {
  g.beginPath()
  g.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
  g.fillStyle = color
  g.fill()
}
function item(kind, x, y, size, angle, tilt, f, wood = 0) {
  const img = shape[kind](820, 615, angle, tilt, 1, f, wood)
  pixels.data.set(img)
  p.putImageData(pixels, 0, 0)
  const radius = size * (kind === 1 ? 0.326 : 0.259)
  for (let j = 0; j < 14; j++)
    ellipse(
      x,
      y + size * (kind === 1 ? 0.16 : 0.224),
      radius * (1.28 - j * 0.039),
      size * (0.085 - j * 0.004),
      'rgba(45,24,6,.037)',
    )
  g.drawImage(art, x - size * 0.5, y - size * 0.375, size, size * 0.75)
}
function campaign(i, title, sub, t) {
  const photo = photos[i],
    w = (720 * photo.width) / photo.height
  g.drawImage(photo, (1280 - w) * 0.67, 0, w, 720)
  const shade = g.createLinearGradient(0, 0, 804, 0)
  shade.addColorStop(0, '#1e0d04aa')
  shade.addColorStop(1, '#24100600')
  box(0, 0, 804, 720, shade)
  g.save()
  g.globalAlpha = ease(t * 3 + 0.25)
  text(title, 72, 367 + (1 - ease(t / 1.15)) * 22, 120, cream, 'Form', -4)
  text(sub, 78, 426, 23, cream, 'Body', 0.6)
  g.restore()
}
function caption(tag, title, sub) {
  text(tag, 70, 222, 15, gold, 'Body', 3)
  title.forEach((s, i) => text(s, 67, 320 + i * 82, 80, coal, 'Form', -2))
  sub.forEach((s, i) => text(s, 72, 474 + i * 33, 20, muted))
}
function render(t) {
  const cuts = [0, 6, 14, 22, 29, 36, 43, 50, 56, 60]
  const j = cuts.findIndex((n) => n > t) - 1
  const local = t - cuts[j],
    span = cuts[j + 1] - cuts[j],
    u = local / span,
    progress = ease(u)
  box(0, 0, 1280, 720, cream)
  const cinematic = [0, 4, 5, 8].includes(j)
  switch (j) {
    case 0:
      campaign(0, 'Luma', 'The Form Collection    /    01', local)
      break
    case 1: {
      caption(
        '01    /    THE FORM',
        ['Every angle.'],
        ['Rotate the chair to inspect', 'its curves and recessed base.'],
      )
      item(
        0,
        864,
        340,
        820,
        -0.51 + Math.PI * 2 * progress,
        0.22 + 0.23 * Math.sin(u * Math.PI) ** 2,
        0,
      )
      text(Math.round(360 * progress) + '°', 867, 647, 25, muted, 'Body', 0, 'center')
      break
    }
    case 2: {
      const n = Math.min(3, Math.floor(local / 2)),
        f = [0, 3, 4, 2][n],
        config = { ...defaults(0), fabric: f }
      text('02    /    MATERIALS', 72, 193, 15, gold, 'Body', 3)
      text(fabrics[f].name, 68, 286, 90, coal, 'Form', -3)
      text(fabrics[f].type + '     /     ' + usd(price(config)), 72, 339, 23)
      fabrics.forEach((o, i) => {
        if (i === f) {
          ellipse(100 + 65 * i, 428, 29, 29, coal)
          ellipse(100 + 65 * i, 428, 27, 27, cream)
        }
        ellipse(100 + 65 * i, 428, 23, 23, o.tone)
      })
      text('Six fabrics. Three wood finishes.', 72, 524, 19, muted)
      item(0, 897, 377, 825, -0.58 + progress * 0.88, 0.235, f)
      break
    }
    case 3: {
      const night = u > 0.54
      box(0, 0, 1280, 720, night ? '#584032' : '#d8c4a6')
      box(0, 465, 1280, 255, night ? '#75553b' : '#c3a382')
      for (let n = 0; n < 29; n++) box(0, 466 + Math.pow(n / 9, 2) * 32, 1280, 1, '#44281023')
      box(803, 72, 232, 247, '#432e1f')
      box(809, 78, 220, 235, '#dcc6a8')
      ellipse(892, 172, 66, 66, '#9c5233')
      box(907, 187, 93, 101, '#4a392e')
      for (let n = 0; n < 17; n++) box(1099 + 12 * n, 0, 8, 465, '#4a301f')
      box(1147, 449, 11, 95, '#553527')
      box(1070, 443, 160, 12, '#473023')
      ellipse(1064, 314, 24, 23, cream)
      box(1061, 317, 5, 208, '#5b4833')
      g.beginPath()
      g.arc(1064, 305, 64, Math.PI, Math.PI * 2)
      g.fillStyle = '#d0ab74'
      g.fill()
      const glow = g.createRadialGradient(1064, 317, 0, 1064, 317, 210)
      glow.addColorStop(0, night ? '#ffcd7abb' : '#ffcd7a55')
      glow.addColorStop(1, '#ffcd7a00')
      box(820, 117, 460, 420, glow)
      ellipse(805, 572, 456, 91, night ? '#a89175' : '#e6d7c3')
      item(0, 612 + 255 * ease(u * 1.9), 442, 504, 0.33 - 0.86 * progress, 0.21, 0)
      text('03    /    ROOM STUDIO', 74, 212, 15, cream, 'Body', 3)
      text('Make it fit.', 66, 317, 87, cream, 'Form', -3)
      text(night ? 'Evening light' : 'Daylight', 72, 379, 24, cream)
      break
    }
    case 4:
      campaign(1, 'Sera', 'Curved sofa    /    02', local)
      break
    case 5:
      campaign(2, 'Mira', 'Ottoman    /    03', local)
      break
    case 6: {
      caption('04    /    ASK LUMI', ['A sofa under', '$3,000?'], ['“I’d like something in green.”'])
      g.save()
      g.globalAlpha = ease((local - 0.8) / 0.73)
      item(1, 860, 331, 792, -0.54 + progress * 0.72, 0.24, 2)
      text('Sera   /   Moss linen   /   ' + woods[0].name, 845, 542, 20, coal, 'Body', 0.2, 'center')
      text('$2,915', 845, 603, 44, gold, 'Form', 0, 'center')
      g.restore()
      break
    }
    case 7: {
      item(1, 360, 345, 680, -0.22 + progress * 0.53, 0.23, 2)
      text('05    /    DEMO CHECKOUT', 741, 177, 15, gold, 'Body', 3)
      text('Sera', 738, 272, 78, coal, 'Form', -2)
      text('Moss linen, 178 cm', 742, 318, 21)
      box(741, 349, 451, 1, '#cabeab')
      text('Standard delivery', 742, 395, 19, muted)
      text('Included', 1190, 395, 19, muted, 'Body', 0, 'right')
      text('Total', 742, 439, 21)
      text('$2,915', 1190, 439, 21, coal, 'Body', 0, 'right')
      box(741, 485, 451, 70, u < 0.5 ? coal : '#44513e')
      text(u < 0.5 ? 'Place demo order' : 'Order confirmed', 965, 530, 21, cream, 'Body', 0, 'center')
      break
    }
    case 8:
      campaign(0, 'LUXORA', 'luxora-atelier-3d.vercel.app', local)
      break
  }
  const ink = cinematic || j === 3 ? cream : coal
  if (j !== 8) text('LUXORA', 72, 84, 36, ink, 'Form', 6)
  text('DESIGN  IN  3D', 1208, 80, 14, ink, 'Body', 3, 'right')
  box(72, 677, 1136, 1, cinematic ? '#ffffff54' : '#92847750')
  box(72, 677, (1136 * t) / 60, 2, ink)
  const fade = Math.min(ease(local / 0.34), ease((span - local) / 0.34))
  g.save()
  g.globalAlpha = 1 - fade
  box(0, 0, 1280, 720, '#241c16')
  g.restore()
}
function score() {
  const sampleRate = 44100,
    a = Buffer.alloc(sampleRate * 60 * 2)
  const chords = [
    [50, 57, 61, 65, 69],
    [45, 52, 56, 59, 64],
    [47, 54, 57, 61, 66],
    [43, 50, 54, 57, 62],
  ]
  for (let i = 0; i < sampleRate * 60; i++) {
    const t = i / sampleRate
    let sum = 0
    for (let k = Math.floor(t / 0.625); k >= Math.max(0, Math.floor(t / 0.625) - 7); k--) {
      const chord = chords[Math.floor(k / 8) % 4],
        note = chord[[0, 2, 3, 4, 1, 3, 2, 4][k % 8]] + (k % 4 === 3 && k % 8 !== 7 ? 12 : 0)
      const age = t - 0.625 * k,
        phase = 2 * Math.PI * age * 440 * 2 ** ((note - 69) / 12)
      sum +=
        (Math.sin(phase) + 0.19 * Math.sin(phase * 2.003) + 0.09 * Math.sin(phase * 3.002)) *
        (1 - Math.exp(-22 * age)) *
        Math.exp(-age * (k % 4 === 0 ? 0.93 : 1.83)) *
        (k % 4 === 0 ? 0.22 : 0.12)
    }
    a.writeInt16LE(Math.round(sum * 25200 * ease(t / 1.25) * ease((60 - t) / 3.5)), i * 2)
  }
  writeFileSync('dist/score.pcm', a)
}
if (proof) {
  const contact = createCanvas(1152, 648),
    ctx = contact.getContext('2d')
  for (const [i, t] of [2, 9, 18.5, 26.9, 31, 38, 48, 54, 58].entries()) {
    render(t)
    ctx.drawImage(c, (i % 3) * 384, Math.floor(i / 3) * 216, 384, 216)
  }
  writeFileSync('dist/film-proof.jpg', contact.toBuffer('image/jpeg', 91))
} else {
  score()
  const ff = spawn(
    'ffmpeg',
    [
      '-y',
      '-loglevel',
      'error',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      '-s',
      '1280x720',
      '-r',
      String(fps),
      '-i',
      'pipe:0',
      '-f',
      's16le',
      '-ar',
      '44100',
      '-ac',
      '1',
      '-i',
      'dist/score.pcm',
      '-c:v',
      'libx264',
      '-threads',
      '3',
      '-preset',
      'veryfast',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '19',
      '-movflags',
      '+faststart',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      'dist/Luxora-Film.mp4',
    ],
    { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true },
  )
  for (let i = 0; i < 60 * fps; i++) {
    render(i / fps)
    if (!ff.stdin.write(Buffer.from(c.data()))) await once(ff.stdin, 'drain')
    if (i % (fps * 10) === 0) console.log('Rendered', i / fps, 'seconds')
  }
  ff.stdin.end()
  const [code] = await once(ff, 'close')
  if (code) throw Error('Encoder failed')
  unlinkSync('dist/score.pcm')
}
