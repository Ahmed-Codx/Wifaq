// Public exhibition only. No requests, microphone, account creation or uploaded data.
import {ui,t} from './ui.js'
import {fixtures as f} from './fiction.js'

const copy=x=>structuredClone(x)
const stamp='wifaq-fiction-v2'
// An older tab must never restore a view that allowed partner sharing.
if(sessionStorage.getItem('wifaq-fiction-v1')){
 sessionStorage.removeItem('wifaq-fiction-v1')
 if(!sessionStorage.getItem(stamp)){sessionStorage.removeItem('wifaqSession');ui.token=null}
}
const examples=[
 ['start','مريم · رحلة المشاركة','Maryam · Full journey','participant'],
 ['call','مريم · تجربة المكالمة','Maryam · Guided call','participant'],
 ['parent','فاطمة · موافقة الأسرة','Fatima · Family approval','parent'],
 ['facilitator','نورة · مراجعة حالة','Noura · Review a case','facilitator']
].map(([username,ar,en,role])=>({username,name:{ar,en},role}))
let s=null
try{s=JSON.parse(sessionStorage.getItem(stamp))}catch{}
function days(){
 const result=[]
 for(let n=1;n<=12;n++){
   const d=new Date(Date.now()+14400000+Math.ceil(n/3)*86400000)
   result.push(d.toISOString().slice(0,10)+' '+(16+((n-1)%3))+':00')
 }
 return result
}
const privateTimes=()=>days().map(x=>x.slice(0,11)+(Number(x.slice(11,13))-6)+':00')
function open(username){
 const view=copy(f[username])
 Object.assign(view,{questions:f.start.questions,topics:f.start.topics})
 if(username==='parent'){
   view.parents=f.call.parents;view.participants=f.call.participants
 }
 if(username==='call'){
   view.slots=days();view.privateSlots=privateTimes()
   view.booking.slot=view.slots[0]
 }
 if(username==='facilitator'){
   view.cases[0].booking.slot=days()[0]
 }
 return view
}
function save(){
 sessionStorage.setItem(stamp,JSON.stringify(s))
 return copy(s)
}
function slot(d){
 return {slot:d.slot,parent:d.parent,confirmed:true,ended:false,paused:false,proposedBy:s.me.id,topic:0,help:false}
}
function report(){
 return {author:s.facilitator,issuedAt:new Date().toISOString(),revision:'example',outlook:'uncertain',
   approvedFor:[],releasedFor:[],reasons:[t('طلب الطرفان وقتًا لمقارنة خطط السكن ومراجعة الميزانية المشتركة.','The couple asked for time to compare housing plans and revisit the shared budget.')]}
}
function lesson(d){
 const courses=[]
 const q=s.answers.find(a=>a.audience==='facilitator' && a.choice!==3)
 if(d.questionnaire&&q)courses.push(f.question[q.index])
 if(d.conversation)courses.push(f.conversation[s.booking.topic])
 return {questionnaire:d.questionnaire,conversation:d.conversation,reviewed:!!(d.questionnaire||d.conversation),
         courses:courses.length?courses:f.general,revision:'example'}
}
export async function scenario(path,d={}){
 if(path==='demo')return {users:examples}
 if(path==='logout'){sessionStorage.removeItem(stamp);s=null;return {}}
 if(path==='login'&&examples.some(a=>a.username===d.username)){
    s=open(d.username)
    return {token:'illustration',state:save()}
 }
 if(!s)throw {status:401}
 if(path==='state')return copy(s)
 if(path==='presence'){
   if(d.active&&s.booking&&!s.booking.ended&&!s.booking.paused&&ui.inCall){
     s.conversationSeconds++
     sessionStorage.setItem(stamp,JSON.stringify(s))
   }
   return {seconds:s.conversationSeconds}
 }
 if(path!=='action')throw {status:404}
 if(s.closed)return copy(s)
 switch(d.action){
 case 'verify':s.verified=true;break
 case 'consent':Object.assign(s,{consent:true,ready:true,approvals:2,participants:f.call.participants,parents:f.call.parents,privateSlots:privateTimes()});break
 case 'answer':
   if(s.decision==='support')s.decision='pending'
   s.answers=s.answers.filter(a=>a.index!==d.index).concat({index:d.index,choice:d.choice,custom:d.choice===-1?d.custom:null,audience:'facilitator'}).sort((a,b)=>a.index-b.index)
   break
 case 'decide':
   s.decision=d.value;s.mutual=d.value==='continue'
   if(s.mutual){s.shared=[];s.slots=days()}
   break
 case 'propose':s.booking=slot(d);s.slots=s.slots.filter(x=>x!==d.slot);break
 case 'call':
   if(d.value==='pause')s.booking.paused=true
   if(d.value==='resume')s.booking.paused=false
   if(d.value==='topic')s.booking.topic=d.topic
   if(d.value==='help')s.booking.help=true
   if(d.value==='end'){
     s.booking.ended=true;s.booking.help=false;s.sessionsCompleted++
     s.report ||= report()
   }
   break
 case 'follow':
   s.follow={slot:d.slot,guide:s.exitFacilitators.find(g=>g.id===d.facilitatorId)}
   break
 case 'learn':s.learning=lesson(d);break
 case 'withdraw':
   s={...open('start'),closed:true,exitRequest:{person:s.me,guide:s.exitFacilitators.find(g=>g.id===d.facilitatorId),slot:d.slot,handled:false,caseId:1}}
   break
 case 'approve':s.approval=d.value;break
 case 'review':s.cases[0].people.find(p=>p.person.id===d.personId).learning.reviewed=true;break
 case 'reportConsent':{
   const choices=new Set(s.report.approvedFor)
   if(d.allowed)choices.add(d.target);else choices.delete(d.target)
   s.report.approvedFor=[...choices];s.report.releasedFor=[...choices];break
 }
 case 'report':
   s.cases[0].report={...report(),outlook:d.outlook,reasons:d.reasons,author:s.me}
   break
 default:throw {ar:'هذا الإجراء غير متاح في الجولة.',en:'This action is unavailable in the preview.'}
 }
 return save()
}
