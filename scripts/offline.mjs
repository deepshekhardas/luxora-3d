import { build } from 'esbuild'
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises'
const packet = await build({
  entryPoints: ['src/offline.tsx'],
  bundle: true,
  write: false,
  format: 'iife',
  outdir: 'dist',
  target: 'es2022',
  legalComments: 'inline',
  loader: { '.woff2': 'dataurl' },
  charset: 'utf8',
  minify: true,
  define: { 'process.env.NODE_ENV': '"production"' },
})
const js = packet.outputFiles.find((f) => f.path.endsWith('.js')).text
const css = packet.outputFiles.find((f) => f.path.endsWith('.css')).text
const images = await Promise.all(
  ['luma', 'sera', 'mira', 'salon'].map(
    async (k) =>
      'data:image/webp;base64,' + (await readFile('public/' + k + '.webp')).toString('base64'),
  ),
)
const licenses = [
  await readFile('public/vision/NOTICE.md', 'utf8'),
  await readFile('public/vision/LICENSE.txt', 'utf8'),
]
const worker = (await readFile('public/vision/scan.js')).toString('base64')
for (const name of [
  'three',
  'react',
  'react-dom',
  'react-reconciler',
  'scheduler',
  '@react-three/fiber',
  'lucide-react',
  '@fontsource-variable/cormorant-garamond',
  '@fontsource-variable/manrope',
  'gsap',
  'zustand',
  'suspend-react',
  'its-fine',
  'react-use-measure',
  'use-sync-external-store',
  'base64-js',
  'buffer',
  'ieee754',
]) {
  const base = 'node_modules/' + name + '/'
  try {
    const license = (await readdir(base)).find((s) => /^licen[sc]e(\..+)?$/i.test(s))
    if (license) licenses.push(name + '\n' + (await readFile(base + license, 'utf8')))
  } catch {}
}
await mkdir('dist', { recursive: true })
const doc = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="offline" content="true"><meta name="viewport" content="width=device-width, initial-scale=1"><title>LUXORA — The Form Collection</title><style>${css}</style></head><body><div id="root"></div><script>globalThis.luxArt=${JSON.stringify(images)};${js.replace(/<\/script/gi, '<\\/script')}</script><!--${licenses.join('\n').replaceAll('--', '- -')}--></body></html>`
const standalone = doc.replace(
  '<script>globalThis.luxArt=',
  '<script>globalThis.luxWorker="' + worker + '";globalThis.luxArt=',
)
await writeFile('dist/Luxora.html', standalone)
console.log('Offline bundle', Buffer.byteLength(standalone), 'bytes')
