import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'
const base = 'node_modules/@tensorflow/tfjs-backend-wasm/dist/'
const pack = async (file) => (await readFile(file)).toString('base64')
const files = {
  graph: await pack('public/vision/model.json'),
  weights: await pack('public/vision/weights.bin'),
  basic: await pack(base + 'tfjs-backend-wasm.wasm'),
  simd: await pack(base + 'tfjs-backend-wasm-simd.wasm'),
}
await build({
  entryPoints: ['scripts/vision-worker.mjs'],
  bundle: true,
  format: 'iife',
  target: 'es2022',
  minify: true,
  legalComments: 'inline',
  outfile: 'public/vision/scan.js',
  define: { 'process.env.NODE_ENV': '"production"', LUXORA_DATA: JSON.stringify(files) },
})
