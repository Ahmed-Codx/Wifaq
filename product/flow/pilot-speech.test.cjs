// Optional online integration test. Only public model assets leave the browser.
// Feed a synthetic English WAV saying "We both want to discuss our family and
// where we will live." via WIFAQ_TEST_SPEECH, or omit it to test a silent clip.
const {chromium} = require('playwright')
const {readFileSync} = require('node:fs')
const {resolve} = require('node:path')
const assert = require('node:assert/strict')
const worker = readFileSync(resolve(__dirname,'pilot-speech-worker.js'), 'utf8')
const wav = process.env.WIFAQ_TEST_SPEECH
const clip = wav ? readFileSync(wav).toString('base64') : ''
const csp = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval' blob:; connect-src https://cdn.jsdelivr.net; worker-src 'none'"
async function run(){
  const browser = await chromium.launch({channel:'chrome'})
  try {
    const context = await browser.newContext()
    const page = await context.newPage()
    const requests = []
    context.on('request', req => requests.push([req.method(), new URL(req.url()).hostname]))
    if (process.env.WIFAQ_MODEL_DEBUG) {
      context.on('requestfinished', req => console.info('Downloaded', new URL(req.url()).pathname))
      page.on('console', msg => console.info(msg.text().slice(0,300)))
    }
    context.on('requestfailed', req => console.info('Download failed', new URL(req.url()).hostname, req.failure()?.errorText))
    await context.route('https://wifaq.test/**', route => {
      if (new URL(route.request().url()).pathname === '/pilot-speech.js') {
        return route.fulfill({contentType:'text/javascript',body:worker,headers:{'Content-Security-Policy':csp}})
      }
      return route.fulfill({contentType:'text/html',body:'<title>Local speech test</title>'})
    })
    await page.goto('https://wifaq.test/')
    const transcript = await page.evaluate(async clip => {
      const w = new Worker('/pilot-speech.js', {type:'module'})
      async function exchange(data){
        return new Promise((resolve,reject) => {
          const timer = setTimeout(()=>reject(Error('Speech worker timed out on ' + data.type)),60000)
          w.onerror = () => reject(Error('Worker initialization failed'))
          w.onmessage = ev => {
            console.debug('Speech worker', ev.data.type, ev.data.percent ?? '')
            if (ev.data.type === 'progress') return
            clearTimeout(timer)
            if(ev.data.type === 'error') reject(Error('Speech error ' + ev.data.code))
            else resolve(ev.data)
          }
          w.postMessage(data, data.audio ? [data.audio.buffer] : [])
        })
      }
      try{
        if ((await exchange({type:'load'})).type !== 'ready') throw Error('Model not ready')
        const audio = new Float32Array(16000 * 6)
        if(clip){
          const ctx = new OfflineAudioContext(1, audio.length, 16000)
          const raw = Uint8Array.from(atob(clip), c => c.charCodeAt(0))
          const sample = await ctx.decodeAudioData(raw.buffer)
          audio.set(sample.getChannelData(0).subarray(0, audio.length))
        }
        const result = await exchange({type:'transcribe', lang:'en', id:1, audio})
        const empty = await exchange({type:'transcribe', lang:'ar', id:2, audio:new Float32Array(16000)})
        if(empty.text !== '') throw Error('Silent Arabic clip produced a transcript')
        return result.text
      } finally {
        w.terminate()
      }
    }, clip)
    assert.ok(requests.every(([method,host])=>method === 'GET' && ['wifaq.test','cdn.jsdelivr.net',''].includes(host)))
    if (clip) assert.match(transcript,/family/i)
    else assert.equal(transcript,'')
    console.log('Passed local multilingual model load and inference',clip ? 'with synthetic speech' : 'on silence')
  } finally { await browser.close() }
}
run().catch(err=>{console.error(err.message);process.exitCode=1})
