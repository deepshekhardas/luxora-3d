import * as tf from '@tensorflow/tfjs-core'
import { setWasmPaths } from '@tensorflow/tfjs-backend-wasm'
import { loadGraphModel } from '@tensorflow/tfjs-converter'

const unpack = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
async function scan({ pixels, width, height }) {
  const { graph, weights, basic, simd } = LUXORA_DATA
  const path = (b) => URL.createObjectURL(new Blob([unpack(b)], { type: 'application/wasm' }))
  const standard = path(basic),
    turbo = path(simd)
  tf.env().set('WASM_HAS_MULTITHREAD_SUPPORT', false)
  setWasmPaths({
    'tfjs-backend-wasm.wasm': standard,
    'tfjs-backend-wasm-simd.wasm': turbo,
    'tfjs-backend-wasm-threaded-simd.wasm': turbo,
  })
  if (!(await tf.setBackend('wasm'))) throw Error('WebAssembly unavailable')
  const info = JSON.parse(new TextDecoder().decode(unpack(graph)))
  const net = await loadGraphModel(
    tf.io.fromMemory({
      modelTopology: info.modelTopology,
      weightSpecs: info.weightsManifest[0].weights,
      weightData: unpack(weights).buffer,
    }),
  )
  const result = tf.tidy(() => net.execute(tf.tensor4d(pixels, [1, height, width, 3], 'int32')))
  const mask = new Uint8Array(await result.data())
  net.dispose()
  result.dispose()
  URL.revokeObjectURL(standard)
  URL.revokeObjectURL(turbo)
  return mask
}
self.onmessage = async ({ data }) => {
  try {
    const mask = await scan(data)
    self.postMessage({ mask }, [mask.buffer])
  } catch (error) {
    self.postMessage({ error: String(error?.message || 'Vision model unavailable') })
  }
}
