// Adviser-only Whisper inference. Only public model assets are fetched.
// The parent terminates this module worker when consent or the session ends.
const assets = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/'
const repo = 'Xenova/whisper-tiny'
const revision = '5332fcc35e32a33b86612b9a57a89be7906102b1'
// Byte-identical q8 weights from this revision, distributed via the same
// CDN as the WASM runtime. Validate each file before parsing or executing it.
const modelHost = 'https://cdn.jsdelivr.net/npm/sts-whisper-tiny@1.0.0/models/'
const modelHashes = {
  'config.json': 'Ky5OUZCE4OoCixmxU/lSAnNalxhw1oRKom5Vnt0pLpQ=',
  'generation_config.json': 'aKx5H8tJmUYaMTRyElBCk0ZWJAuhy6fRwmJ/y7Gawkw=',
  'onnx/decoder_model_merged_quantized.onnx': 'bAwSWYawB9Ljc0vshMGL2gFSBxuQuH+trG13ZEmZJ6A=',
  'onnx/encoder_model_quantized.onnx': '/Z2ZW53LBSDw2/bPaGUa9jn8OF9ZTZ2HbmnKKALcQ44=',
  'preprocessor_config.json': 'pqdtKMk+2yc2aeueCwY2or3bsScsMmHke3ym39usG40=',
  'tokenizer.json': 'J/xHa/5/FymUgL4ic/wGCOTVqZq6KrXexTdLRILRpWY=',
  'tokenizer_config.json': 'KkxCgc+fUaxszEBv3HEaCHr+ZTD2cfp7gJU+3EmCdc4='
}
const integrity = {
  'transformers.min.js': 'sha384-sOua6i337lNLWtuIG44PBf5JXIvhoicFClCcI4XHDe/eHW3dwhQ3Y6t6wQjfRrkT',
  'ort-wasm-simd-threaded.jsep.mjs': 'sha384-7GJqH5vc83Yt7VHwrMXTM8bNCrt/e/8eCtok8zlB2u5dwqmhzSakzCkQWrfYGRN4',
  'ort-wasm-simd-threaded.jsep.wasm': 'sha384-u/bDsx39c+wt0LbHmOCydxt4fyiig3118hQgOTfOvrfkgScM4hRo2IwTtlxyoI02'
}
let transcriber, loading = false, busy = false
const getAsset = self.fetch.bind(self)
self.fetch = async input => {
  const url = typeof input === 'string' ? input : input.url
  const wasm = 'ort-wasm-simd-threaded.jsep.wasm'
  if (loading && url === assets + wasm) {
    return getAsset(url, {credentials:'omit', referrerPolicy:'no-referrer', integrity:integrity[wasm]})
  }
  const prefix = modelHost + repo + '/'
  const file = url?.startsWith(prefix) ? url.slice(prefix.length) : ''
  if (!loading || !Object.hasOwn(modelHashes, file)) throw new Error('unexpected asset')
  return getAsset(url, {
    credentials:'omit', referrerPolicy:'no-referrer', integrity:'sha256-' + modelHashes[file]
  })
}

async function runtimeAsset(name) {
  const response = await getAsset(assets + name, {
    credentials: 'omit', referrerPolicy: 'no-referrer', integrity: integrity[name]
  })
  if (!response.ok) throw new Error('asset')
  return response.arrayBuffer()
}

async function buildPipeline() {
  const [lib, loader] = await Promise.all(['transformers.min.js','ort-wasm-simd-threaded.jsep.mjs'].map(runtimeAsset))
  const blobModule = bytes => URL.createObjectURL(new Blob([bytes], {type:'text/javascript'}))
  const libraryUrl = blobModule(lib), loaderUrl = blobModule(loader)
  try {
    const {env, pipeline} = await import(libraryUrl)
    env.allowLocalModels = false
    env.useBrowserCache = false
    env.remoteHost = modelHost
    env.remotePathTemplate = '{model}/'
    env.backends.onnx.wasm.numThreads = 1
    env.backends.onnx.wasm.proxy = false
    env.backends.onnx.wasm.wasmPaths = {mjs: loaderUrl, wasm: assets + 'ort-wasm-simd-threaded.jsep.wasm'}
    const parts = new Map()
    let percent = 0
    const progress_callback = ({status, file, loaded}) => {
      if (status !== 'progress' || !file || !Number.isFinite(loaded)) return
      parts.set(file, loaded)
      // Keep room for initialization after the roughly 43 MB model download.
      const total = Array.from(parts.values()).reduce((sum, n) => sum + n, 0)
      const next = Math.min(98, 30 + Math.floor(68 * total / 43000000))
      if (next > percent) self.postMessage({type:'progress', percent: percent = next})
    }
    return await pipeline('automatic-speech-recognition', repo, {
      revision, device:'wasm', dtype:'q8', progress_callback
    })
  } finally {
    URL.revokeObjectURL(libraryUrl)
    URL.revokeObjectURL(loaderUrl)
  }
}

self.onmessage = async ({data}) => {
  const {type, id, audio, lang} = data || {}
  const error = code => self.postMessage({type:'error', id, code})
  if (type === 'load') {
    if (loading) return
    loading = true
    try {
      transcriber ||= await buildPipeline()
      self.postMessage({type:'ready'})
    } catch {
      error('load')
    } finally {
      loading = false
    }
    return
  }
  if (type !== 'transcribe' || !(audio instanceof Float32Array) ||
      !['ar','en'].includes(lang) || !audio.length || audio.length > 16 * 16000) return error('input')
  if (!transcriber || busy) {
    audio.fill(0)
    return error(busy ? 'busy' : 'load')
  }
  busy = true
  try {
    let sum = 0
    for (const sample of audio) sum += sample * sample
    if (!Number.isFinite(sum)) return error('input')
    // Avoid decoding silence, a frequent source of invented Whisper phrases.
    if (Math.sqrt(sum / audio.length) < 0.003) return self.postMessage({type:'result', id, text:''})
    const result = await transcriber(audio, {
      language: lang === 'ar' ? 'arabic' : 'english', task:'transcribe',
      max_new_tokens: 112, do_sample:false, return_timestamps:false
    })
    self.postMessage({type:'result', id, text: result.text.trim().slice(0, 750)})
  } catch {
    error('decode')
  } finally {
    audio.fill(0)
    busy = false
  }
}
