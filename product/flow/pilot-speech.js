// Only assigned adviser pages get the two streams and the private comparison.
let listener=null, speechFailure=false
function canListen(){
 return auth.role==='adviser'&&desk?.epoch&&desk.id===caseId&&rtc?.caseId===caseId&&rtc?.epoch===desk.epoch&&data.case.speechAllowed
}
function permissionPanel(){
 const on=data.self.speechConsent
 return `<div class="permission"><h3>${t('Optional speech analysis','تحليل الحوار اختياري')}</h3>
 <p>${t('If both of you agree, the adviser can use AI on their laptop to transcribe short parts of this call and compare them with questionnaire topics. Only the adviser sees these suggestions. Wifaq saves no audio or transcript.','بموافقة الطرفين، يمكن للمستشار استخدام الذكاء الاصطناعي على جهازه لتحويل مقاطع قصيرة من الحوار إلى نص ومقارنتها بمواضيع الاستبيان. تظهر الاقتراحات له فقط. لا يحفظ وِفاق الصوت أو النص.')}</p>
 ${button(on?'deny-speech':'allow-speech',on?'Withdraw AI consent':'Allow AI for this session',on?'سحب موافقة التحليل':'أوافق على التحليل لهذه الجلسة',true)}
 <small>${on?t('Withdrawing disconnects your microphone. You can rejoin without AI.','عند سحب الموافقة ينقطع الميكروفون. يمكنك العودة دون تحليل.'):t('Off. You can continue the call without AI.','غير مفعّل. يمكنك متابعة الجلسة دون تحليل.')}</small></div>`
}
function speechControls(){
 const allowed=data.case.speechAllowed
 const status=!allowed?t('Waiting for both participants to opt in on their phones.','بانتظار موافقة الطرفين عبر هاتفيهما.'):
 !rtc?t('Both agreed. Join audio to start listening.','وافق الطرفان. انضم بالصوت لبدء التحليل.'):
 speechFailure?t('Speech analysis is unavailable. Retry the download or use the questionnaire guide.','تعذّر تحليل الصوت. أعد المحاولة أو استخدم دليل الاستبيان.'):
 listener?.ready?t('Listening to participant audio. Verify any interpretation.','يجري تحليل صوت الطرفين. تحقّق من أي تفسير.'):
 listener?t('Loading speech model…','جارٍ تحميل نموذج الصوت…')+' '+listener.progress+'%':
 t('Both agreed. The first download is about 66 MB.','وافق الطرفان. حجم التنزيل الأول نحو ٦٦ ميغابايت.')
 return `<section class="voiceControls"><div class="eyebrow">${t('On this device','على هذا الجهاز')}</div><h3>${t('Live speech analysis','تحليل الحوار المباشر')}</h3>
 <p role="status">${status}</p>${allowed&&rtc?`<label>${t('Spoken language','لغة الحوار')}<select id="spokenLanguage" ${listener?'disabled':''}><option value="en" ${(listener?.lang||lang)==='en'?'selected':''}>English</option><option value="ar" ${(listener?.lang||lang)==='ar'?'selected':''}>العربية</option></select></label>${listener?button('disable-ai','Stop analysis','إيقاف التحليل',true):button('enable-ai','Start live AI','بدء التحليل المباشر')}`:''}</section>`
}
function updateSpeechPanel(){
 if($('#speechControls'))$('#speechControls').innerHTML=speechControls()
 if($('#liveAnalysis'))$('#liveAnalysis').innerHTML=liveAnalysis()
}
function clearHearing(){
 if(desk){desk.spoken={};desk.relevant=null}
}
function detachSpeech(){
 const old=listener
 listener=null
 if(old){
  clearTimeout(old.timer)
  old.worker.terminate()
  for(const link of old.links.values())link.close()
  old.queue.clear()
 }
 clearHearing()
 speechFailure=false
}
function revokeSpeech(){
 if(auth.role!=='adviser')return
 if(!listener&&!data?.case.speechAllowed)return
 if(data?.case)data.case.speechAllowed=false
 detachSpeech()
 updateSpeechPanel()
}
function speechError(s,code){
 if(s!==listener)return
 console.warn('Speech module could not start or continue',code)
 detachSpeech()
 speechFailure=true
 updateSpeechPanel()
}
function syncSpeech(){
 const s=listener
 if(!s||!s.ready)return
 if(!canListen()){revokeSpeech();return}
 for(const [id,link] of s.links){
  if(rtc.remoteStreams[id]===link.stream)continue
  link.close();s.links.delete(id);s.queue.delete(id)
  clearHearing()
 }
 for(const [id,stream] of Object.entries(rtc.remoteStreams))attachSpeech(stream,id,rtc)
 updateSpeechPanel()
}
function attachSpeech(stream,id,state){
 const s=listener
 if(!s?.ready||!canListen()||state!==rtc||!data.case.members.some(m=>m.id===id))return
 if(s.links.get(id)?.stream===stream)return
 s.links.get(id)?.close()
 try{
  const src=state.context.createMediaStreamSource(stream)
  const tap=new AudioWorkletNode(state.context,'wifaq-voice',{numberOfInputs:1,numberOfOutputs:1})
  const mute=state.context.createGain()
  mute.gain.value=0
  const link={stream,close(){tap.port.onmessage=null;tap.port.close();src.disconnect();tap.disconnect();mute.disconnect()}}
  s.links.set(id,link)
  tap.port.onmessage=({data:audio})=>{
   if(listener!==s||!canListen()||s.links.get(id)!==link)return
   // Bound work for a slower laptop to the most recent window per speaker.
   s.queue.set(id,{id,link,audio,topic:data.case.topic,at:Date.now()})
   nextSpeech(s)
  }
  tap.onprocessorerror=()=>speechError(s,'processor')
  src.connect(tap).connect(mute).connect(state.context.destination)
 }catch(err){speechError(s,'track '+err.name)}
}
function nextSpeech(s){
 if(listener!==s||!canListen()||s.pending||!s.queue.size)return
 const [id,chunk]=s.queue.entries().next().value
 s.queue.delete(id)
 if(Date.now()-chunk.at>18000||chunk.topic!==data.case.topic)return nextSpeech(s)
 s.pending=chunk
 s.timer=setTimeout(()=>speechError(s),45000)
 s.worker.postMessage({type:'transcribe',id:++s.seq,lang:s.lang,audio:chunk.audio},[chunk.audio.buffer])
}
async function enableSpeech(){
 if(listener||!canListen())return
 const state=rtc
 const permission=await api('/case?caseId='+encodeURIComponent(caseId))
 if(state!==rtc||!permission.case.speechAllowed||permission.case.active!==state.epoch)return revokeSpeech()
 try{
  speechFailure=false
  const worker=new Worker('/pilot-speech.js',{type:'module'})
  const s=listener={worker,lang:$('#spokenLanguage')?.value||lang,links:new Map(),queue:new Map(),progress:0,seq:0}
  updateSpeechPanel()
  s.timer=setTimeout(()=>speechError(s),100000)
  worker.onerror=()=>speechError(s,'worker')
  worker.onmessage=({data:msg})=>{
   if(listener!==s||!canListen())return
   if(msg.type==='error')return speechError(s,msg.code)
   if(msg.type==='progress'){s.progress=msg.percent;updateSpeechPanel();return}
   if(msg.type==='ready'){clearTimeout(s.timer);s.ready=true;syncSpeech();return}
   if(msg.type!=='result'||msg.id!==s.seq||!s.pending)return
   clearTimeout(s.timer)
   const item=s.pending
   s.pending=null
   if(item.topic===data.case.topic&&msg.text&&s.links.get(item.id)===item.link&&Date.now()-item.at<45000){
    desk.spoken[item.id]={text:msg.text,at:item.at}
    if($('#liveAnalysis'))$('#liveAnalysis').innerHTML=liveAnalysis()
   }
   nextSpeech(s)
  }
  if(!state.speechWorklet){
   await state.context.audioWorklet.addModule('/pilot-capture.js')
   state.speechWorklet=true
  }
  if(s===listener&&canListen())worker.postMessage({type:'load'})
 }catch(err){speechError(listener,'worklet '+err.name)}
}
function liveAnalysis(){
 if(!listener?.ready||!canListen())return ''
 const pair=data.case.members.map(m=>desk.spoken[m.id]).map(v=>v&&Date.now()-v.at<=45000?v.text:'')
 const ranks=desk.model.rank(pair.join(' ')), match=ranks.find(([id,weight])=>weight>.32&&desk.rows.some(r=>r.id===id))
 const best=match&&desk.rows.find(r=>r.id===match[0])
 const current=desk.model.rank(data.case.topic).find(([id,w])=>w>.4&&desk.rows.some(r=>r.id===id))
 const row=best||(current&&desk.rows.find(r=>r.id===current[0]))
 const sameSubject=row&&pair.every(text=>{
  if(!text)return false
  const top=desk.model.rank(text)[0]
  return !top||top[0]===row.id||top[1]<.38||desk.model.predict(text,row.id)!==null
 })
 const hint=sameSubject?interpretation(row,pair.map(custom=>({value:'custom',custom}))):null
 return `<section class="heard" aria-live="polite">
 <div class="eyebrow">${t('Live AI · Adviser only','التحليل المباشر · للمستشار فقط')}</div>
 <h2>${row?e(row.title):t('Listening for a topic','بانتظار موضوع واضح')}</h2>
 <div class="replyPair">${data.case.members.map((m,i)=>`<div><small>${e(m.name)}</small><p dir="auto">${e(pair[i]||t('Waiting for speech…','بانتظار الحديث…'))}</p></div>`).join('')}</div>
 ${hint?`<p class="modelNote">${hint}</p>`:''}
 ${row?`<div class="spread"><span>${t('Questionnaire','الاستبيان')} · ${kindLabel(row.kind)}</span>${button('inspect:'+row.id,'See answers','عرض الإجابات',true)}</div>
 <p class="liveAsk">${e(row.prompt)}</p>`:''}
 <small>${t('Recent excerpts can be inaccurate. Check the wording with both speakers.','قد تخطئ الآلة في نقل الحديث. تأكّد من المعنى مع الطرفين.')}</small></section>`
}
setInterval(()=>{
 if(!desk||!listener)return
 let dirty=false
 for(const [id,v] of Object.entries(desk.spoken)){
  if(Date.now()-v.at>45000){delete desk.spoken[id];dirty=true}
 }
 if(dirty&&$('#liveAnalysis'))$('#liveAnalysis').innerHTML=liveAnalysis()
},2500)
