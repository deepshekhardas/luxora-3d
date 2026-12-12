import { createCanvas, ImageData } from '@napi-rs/canvas'
import { model } from '../src/raster.ts'
import { defaults, pieces } from '../src/catalog.ts'
import { writeFileSync } from 'node:fs'
const canvas = createCanvas(1350, 430),
  ctx = canvas.getContext('2d')
ctx.fillStyle = '#ece7df'
ctx.fillRect(0, 0, 1350, 430)
for (let i = 0; i < 3; i++) {
  const data = model(defaults(i))(450, 340, -0.49, 0.23, 1.04)
  const off = createCanvas(450, 340),
    pen = off.getContext('2d')
  const img = pen.createImageData(450, 340)
  img.data.set(data)
  pen.putImageData(img, 0, 0)
  ctx.drawImage(off, 450 * i, 0)
  ctx.font = '24px serif'
  ctx.fillStyle = '#3d2a19'
  ctx.fillText(pieces[i].name, i * 450 + 190, 376)
}
writeFileSync('../shapes.png', canvas.toBuffer('image/png'))
