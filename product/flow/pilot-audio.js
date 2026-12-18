// Each microphone join has its own nonce, even during the same session.
// Old descriptions, candidates and hang-ups cannot be applied to a new peer.
let audioJoinTicket=0
const audioLeaseMs=12000

function stopAudio(){
 audioJoinTicket++
 const old=rtc
 rtc=null
 if(old){
  clearTimeout(old.lease)
  old.stream.getTracks().forEach(track=>track.stop())
  for(const [id,pc] of Object.entries(old.peers)){
   pc.close()
   // Local teardown never waits on the network.
   api('/signals',{caseId:old.caseId,epoch:old.epoch,to:id,payload:{
    from:old.joinId,target:old.generations[id],bye:true
   }}).catch(()=>{})
  }
  old.context?.close().catch(()=>{})
  old.remoteStreams={}
 }
 $('#audio').replaceChildren()
 detachSpeech()
}

function audioMessage(message){
 const target=$('#audioStatus')||$('#error')
 if(target)target.textContent=message
}

function endUnverifiedAudio(state){
 if(rtc!==state)return
 stopAudio()
 if(caseId!==state.caseId)return
 if(view==='dashboard')dashboard()
 audioMessage(t('Audio stopped. Refresh the session and check that everyone still consents before rejoining.','توقف الصوت. حدّث الجلسة وتأكد من استمرار موافقة الجميع قبل الانضمام مجددًا.'))
}

function renewAudioLease(state){
 clearTimeout(state.lease)
 state.lease=setTimeout(()=>endUnverifiedAudio(state),audioLeaseMs)
}

function audioError(state,err){
 if(rtc!==state)return
 if([401,403,409].includes(err.status))return endUnverifiedAudio(state)
 audioMessage(t('Connection interrupted. Checking the session…','انقطع الاتصال. جارٍ التحقق من الجلسة…'))
}

function watchVolume(stream,id,state){
 if(!state.context)return
 const source=state.context.createMediaStreamSource(stream)
 const analyser=state.context.createAnalyser()
 analyser.fftSize=256
 source.connect(analyser)
 const bytes=new Uint8Array(analyser.fftSize)
 function tick(){
  if(rtc!==state||(id!==state.actor&&state.remoteStreams[id]!==stream)){
   source.disconnect()
   return
  }
  analyser.getByteTimeDomainData(bytes)
  let energy=0
  for(const b of bytes)energy+=(b-128)**2
  const speaking=Math.sqrt(energy/bytes.length)>5&&!(id===state.actor&&state.muted)
  document.querySelector(`[data-speaker="${id}"]`)?.classList.toggle('speaking',speaking)
  requestAnimationFrame(tick)
 }
 tick()
}

async function signal(id,payload,state){
 if(rtc!==state)return
 await api('/signals',{caseId:state.caseId,epoch:state.epoch,to:id,payload:{
  ...payload,from:state.joinId,target:payload.hello?null:state.generations[id]
 }})
}

function dropPeer(id,state){
 if(!state.peers[id])return
 const pc=state.peers[id]
 state.retired[id].add(state.generations[id])
 delete state.peers[id]
 delete state.generations[id]
 delete state.remoteStreams[id]
 delete state.pending[id]
 delete state.received[id]
 pc.close()
 document.getElementById('audio-'+id)?.remove()
 state.blocked?.delete(id)
 if(state.actor==='adviser')syncSpeech()
 renderSpeakers()
}

function peer(id,generation,state){
 if(state.generations[id]===generation)return state.peers[id]
 dropPeer(id,state)
 const pc=new RTCPeerConnection({iceServers:state.iceServers})
 state.peers[id]=pc
 state.generations[id]=generation
 state.pending[id]=[]
 const live=()=>rtc===state&&state.peers[id]===pc
 state.stream.getTracks().forEach(track=>pc.addTrack(track,state.stream))
 pc.onicecandidate=ev=>{
  if(live()&&ev.candidate)signal(id,{candidate:ev.candidate.toJSON()},state).catch(err=>audioError(state,err))
 }
 pc.ontrack=ev=>{
  if(!live()||ev.track.kind!=='audio')return
  const stream=ev.streams[0]||new MediaStream([ev.track])
  if(state.remoteStreams[id]===stream)return
  state.remoteStreams[id]=stream
  let audio=document.getElementById('audio-'+id)
  if(!audio){
   audio=document.createElement('audio')
   audio.id='audio-'+id
   audio.autoplay=true
   audio.setAttribute('playsinline','')
   $('#audio').append(audio)
  }
  audio.srcObject=stream
  audio.play().then(()=>{if(live())state.blocked.delete(id)}).catch(()=>{
   if(!live())return
   state.blocked.add(id)
   audio.controls=true
   audioMessage(t('Tap play on the audio controls to hear the call.','اضغط على تشغيل في عناصر التحكم بالصوت لسماع المكالمة.'))
  })
  watchVolume(stream,id,state)
  if(state.actor==='adviser')attachSpeech(stream,id,state)
 }
 pc.onconnectionstatechange=()=>{
  if(!live())return
  renderSpeakers()
  updateAudioStatus(state)
 }
 return pc
}

async function receiveAudioSignal(state,id,message){
 const {from,target,hello,ack,bye,description,candidate}=message
 if(!state.others.includes(id)||typeof from!=='string'||!/^[a-f0-9-]{36}$/.test(from)||state.retired[id].has(from))return
 if(!hello&&target!==state.joinId)return
 if(hello||ack){
  const pc=peer(id,from,state)
  if(hello)await signal(id,{ack:true},state)
  // Only one side creates offers. The ack is stored before any SDP/ICE.
  if(rtc!==state||state.actor>id||pc.localDescription)return
  await pc.setLocalDescription(await pc.createOffer())
  return signal(id,{description:pc.localDescription.toJSON()},state)
 }
 if(from!==state.generations[id])return
 if(bye)return dropPeer(id,state)
 const pc=state.peers[id]
 if(description){
  if(description.type!==(state.actor<id?'answer':'offer')||pc.remoteDescription)return
  await pc.setRemoteDescription(description)
  if(rtc!==state)return
  for(const ice of state.pending[id].splice(0))await pc.addIceCandidate(ice).catch(()=>{})
  if(description.type==='offer'){
   await pc.setLocalDescription(await pc.createAnswer())
   await signal(id,{description:pc.localDescription.toJSON()},state)
  }
 }else if(candidate){
  if(pc.remoteDescription)await pc.addIceCandidate(candidate)
  else if(state.pending[id].length<64)state.pending[id].push(candidate)
 }
}

async function pollAudio(state){
 if(rtc!==state||state.polling)return
 if(state.caseId!==caseId||state.epoch!==data?.case.active)return endUnverifiedAudio(state)
 state.polling=true
 try{
  let batch
  do{
   const r=await api(`/signals?caseId=${encodeURIComponent(state.caseId)}&epoch=${state.epoch}&after=${state.after}`)
   if(rtc!==state)return
   if(r.speechAllowed===false)revokeSpeech()
   renewAudioLease(state)
   batch=r.signals
   for(const s of batch){
    if(rtc!==state)return
    // Advance even if a stale packet is malformed. Never retry it forever.
    state.after=s.id
    if(!state.started)continue
    try{
     await receiveAudioSignal(state,s.sender,JSON.parse(s.payload))
    }catch(err){
     if(err.status)audioError(state,err)
    }
   }
  }while(batch.length===100&&rtc===state)
  if(rtc===state){checkAudioTraffic(state);refreshAudioRelay(state)}
  if(!state.started&&rtc===state){
   // Skip pre-join history, then announce this join to every other member.
   // A later join always announces itself, so join order does not matter.
   await Promise.all(state.others.map(id=>signal(id,{hello:true},state)))
   state.started=true
  }
 }catch(err){audioError(state,err)}
 finally{state.polling=false}
}

async function joinAudio(){
 if(rtc||!data?.case.active||!data.case.ready)return
 if(!navigator.mediaDevices?.getUserMedia||!window.RTCPeerConnection)throw Error(t('This browser does not support microphone calls. Try Safari or Chrome with HTTPS.','هذا المتصفح لا يدعم المكالمات. جرّب سفاري أو كروم عبر اتصال آمن.'))
 const ticket=++audioJoinTicket,c=data.case,actor=auth.role==='adviser'?'adviser':auth.member.id
 audioMessage(t('Preparing your audio connection…','جارٍ تجهيز الاتصال الصوتي…'))
 const configuration=await api('/ice?caseId='+encodeURIComponent(caseId)+'&epoch='+c.active)
 if(ticket!==audioJoinTicket||c.id!==caseId||data?.case.active!==c.active)return
 let stream
 try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false})}
 catch(err){
  const messages={
   NotAllowedError:t('Microphone access is blocked. Allow it in this site’s browser settings, then try again.','الميكروفون محظور. اسمح باستخدامه في إعدادات الموقع في المتصفح ثم حاول مجددًا.'),
   NotFoundError:t('No microphone was found. Connect one and try again.','لم يُعثر على ميكروفون. وصّل ميكروفونًا وحاول مجددًا.'),
   NotReadableError:t('The microphone is unavailable. Close other apps or tabs using it, then try again.','الميكروفون غير متاح. أغلق التطبيقات أو التبويبات الأخرى التي تستخدمه ثم حاول مجددًا.')
  }
  throw Error(messages[err.name]||t('Could not start the microphone. Check your browser settings.','تعذّر تشغيل الميكروفون. تحقق من إعدادات المتصفح.'))
 }
 if(ticket!==audioJoinTicket||c.id!==caseId||data?.case.active!==c.active){
  stream.getTracks().forEach(track=>track.stop())
  return
 }
 const others=['adviser',...c.members.map(m=>m.id)].filter(id=>id!==actor)
 const state={caseId,epoch:c.active,actor,stream,others,peers:{},pending:{},remoteStreams:{},generations:{},
  relayRefreshAt:Date.now()+2700000,iceServers:configuration.iceServers,relayAvailable:configuration.relayAvailable,joinedAt:Date.now(),received:{},blocked:new Set(),joinId:crypto.randomUUID(),retired:Object.fromEntries(others.map(id=>[id,new Set()])),after:0,muted:false}
 rtc=state
 renewAudioLease(state)
 stream.getAudioTracks().forEach(track=>track.addEventListener('ended',()=>endUnverifiedAudio(state)))
 try{
  state.context=new (window.AudioContext||window.webkitAudioContext)()
  state.context.resume().catch(()=>{})
  watchVolume(stream,actor,state)
 }catch{ /* Audio can work without browser volume meters. */ }
 dashboard()
 // Keep Leave/Mute available even if a network request is stalled.
 pollAudio(state)
}

setInterval(()=>{if(rtc)pollAudio(rtc)},2000)

// Inspect transport counters on this device only. No diagnostics leave the browser.
async function checkAudioTraffic(state){
 if(rtc!==state||state.checkingTraffic)return
 state.checkingTraffic=true
 try{
  await Promise.all(Object.entries(state.peers).map(async([id,pc])=>{
   const stats=await pc.getStats()
   let bytes=0
   stats.forEach(row=>{if(row.type==='inbound-rtp'&&(row.kind==='audio'||row.mediaType==='audio'))bytes+=row.bytesReceived||0})
   if(rtc===state&&state.peers[id]===pc)state.received[id]=bytes
  }))
  if(rtc===state){renderSpeakers();updateAudioStatus(state)}
 }catch{ /* Calls continue if a browser omits media statistics. */ }
 finally{state.checkingTraffic=false}
}

function audioPeerStatus(id){
 if(!rtc)return t('Audio not connected','الصوت غير متصل')
 if(id===rtc.actor)return rtc.muted?t('Microphone muted','الميكروفون مكتوم'):t('Microphone on','الميكروفون يعمل')
 if(rtc.blocked.has(id))return t('Tap Enable sound','اضغط على تفعيل الصوت')
 const pc=rtc.peers[id]
 if(!pc)return t('Not joined yet','لم ينضم بالصوت بعد')
 if(rtc.received[id]>0&&pc.connectionState==='connected')return t('Receiving audio','يصل الصوت')
 return ({connected:t('Connected · checking audio','متصل · جارٍ فحص الصوت'),connecting:t('Connecting','جارٍ الاتصال'),failed:t('Network connection failed','فشل الاتصال بالشبكة'),disconnected:t('Connection interrupted','انقطع الاتصال')})[pc.connectionState]||t('Connecting','جارٍ الاتصال')
}

function updateAudioStatus(state){
 if(rtc!==state)return
 const failed=Object.values(state.peers).some(pc=>['failed','disconnected'].includes(pc.connectionState))
 const pending=Date.now()-state.joinedAt>15000&&Object.values(state.peers).some(pc=>pc.connectionState!=='connected')
 const message=state.blocked.size
  ?t('Your browser paused playback. Tap Enable sound to hear the call.','أوقف المتصفح تشغيل الصوت. اضغط على تفعيل الصوت لسماع المكالمة.')
  :failed||pending
   ?state.relayAvailable?t('The audio connection is taking too long. Try Reconnect audio.','الاتصال الصوتي يستغرق وقتًا طويلًا. جرّب إعادة الاتصال بالصوت.'):
    t('A direct audio connection could not be established. A relay is not configured for this site. Try the same Wi-Fi and Reconnect audio.','تعذّر إنشاء اتصال صوتي مباشر. خدمة ترحيل الصوت غير مفعّلة في الموقع. جرّب شبكة واي فاي واحدة ثم أعد الاتصال بالصوت.')
   :!state.relayAvailable?t('Direct connection only. Some networks need a relay to connect.','الاتصال المباشر فقط. قد تحتاج بعض الشبكات إلى خدمة ترحيل الصوت.'):''
 audioMessage(message)
}

async function enableCallSound(){
 const state=rtc
 if(!state)return
 await state.context?.resume().catch(()=>{})
 await Promise.all(Object.entries(state.peers).map(async([id])=>{
  const audio=document.getElementById('audio-'+id)
  if(!audio)return
  try{await audio.play();state.blocked.delete(id);audio.controls=false}
  catch{state.blocked.add(id);audio.controls=true}
 }))
 if(rtc===state){renderSpeakers();updateAudioStatus(state)}
}


async function refreshAudioRelay(state){
 if(rtc!==state||!state.relayAvailable||state.refreshingRelay||Date.now()<state.relayRefreshAt)return
 state.refreshingRelay=true
 try{
  const next=await api('/ice?caseId='+encodeURIComponent(state.caseId)+'&epoch='+state.epoch)
  if(rtc!==state)return
  if(!next.relayAvailable)throw Error('relay')
  state.iceServers=next.iceServers
  for(const pc of Object.values(state.peers))pc.setConfiguration({iceServers:next.iceServers})
  state.relayRefreshAt=Date.now()+2700000
 }catch(err){
  if(rtc!==state)return
  state.relayRefreshAt=Date.now()+60000
  if([401,403,409].includes(err.status))endUnverifiedAudio(state)
  else audioMessage(t('Could not refresh the audio relay. If audio stops, use Reconnect audio.','تعذّر تحديث خدمة ترحيل الصوت. إذا توقف الصوت، أعد الاتصال بالصوت.'))
 }finally{state.refreshingRelay=false}
}
