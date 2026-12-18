// One worklet per remote track. Bound the window, drop silence and downsample
// the Web Audio stream to 16 kHz mono before transferring it to the local model.
class WifaqVoice extends AudioWorkletProcessor {
 constructor(){
  super()
  this.reset()
  this.phase=0
  this.sum=0
  this.count=0
 }
 reset(){
  this.audio=new Float32Array(8*16000)
  this.used=0
  this.voiced=0
  this.quiet=0
 }
 process(inputs){
  const samples=inputs[0]?.[0]
  if(!samples)return true
  let energy=0
  for(const v of samples)energy+=v*v
  const voiced=energy/samples.length>.000035
  if(voiced){this.voiced+=samples.length;this.quiet=0}
  else this.quiet+=samples.length
  for(const value of samples){
   this.sum+=value
   this.count++
   this.phase+=16000
   if(this.phase<sampleRate)continue
   this.phase-=sampleRate
   this.audio[this.used++]=this.sum/this.count
   this.count=this.sum=0
   if(this.used===this.audio.length||this.used>=32000&&this.quiet>sampleRate*.65){
    if(this.voiced>sampleRate*.32){
     const chunk=this.audio.slice(0,this.used)
     this.port.postMessage(chunk,[chunk.buffer])
    }
    this.reset()
   }
  }
  return true
 }
}
registerProcessor('wifaq-voice',WifaqVoice)
