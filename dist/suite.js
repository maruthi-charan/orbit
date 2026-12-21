'use strict'
const linkOut=(label,url,p=panel)=>{let a=el('a',label,p);a.href=url;a.rel='noopener noreferrer';a.target='_blank';return a}
const para=s=>el('p',s,panel)
function field(label,value='',type='text'){
 const l=el('label',label,panel),x=el(type==='area'?'textarea':'input','',panel)
 x.setAttribute('aria-label',label);if(type==='area')x.rows=6;else x.type=type
 x.value=value;l.htmlFor=x.id='field'+panel.children.length;return x
}
function opts(label,values){let x=el('select','',panel);x.ariaLabel=label;for(const v of values)el('option',v,x);return x}
function saveBlob(blob,name){let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
let onLeave=()=>{}
function leave(){const fn=onLeave;onLeave=()=>{};fn()}
modal.addEventListener('close',()=>{if(!modal.open)leave()})
function pane(title,desc){
 leave();openPanel(title);modal.classList.add('wide');modal.scrollTop=0
 btn('‹ Workspace',workspace).className='back'
 if(desc)para(desc)
 const s=el('small','',panel);s.className='notice';s.role='status'
 return (txt,bad=false)=>{s.textContent=txt;s.classList.toggle('error',bad)}
}
function action(label,fn,status,p=panel){
 const b=btn(label,async()=>{b.disabled=true;try{await fn()}catch(e){status(e.message||String(e),true)}finally{b.disabled=false}},p);return b
}
function workspace(){
 leave();openPanel('Workspace');modal.classList.add('wide');modal.scrollTop=0
 const grid=el('div','',panel);grid.className='tiles'
 const items=[
 ['spark','Research','Wikipedia, GitHub & citations',()=>research()],['gear','Private archive','Encrypted chat backups',vault],
 ['note','Documents','Word, Excel, PPT & print to PDF',()=>office()],
 ['play','Image & video','Photo editor, graphics & motion clips',()=>studio()],
 ['spark','3D studio','Rotate, customize & export OBJ',scene],
 ['grid','Web & games','Generate HTML, preview & download',()=>builder()],
 ['brief','Find jobs','Live job feeds & Excel shortlist',()=>jobs()],
 ['chat','Connected apps','Google tools, GitHub & messaging',connections],
 ['mic','Voice assistant','Wake phrase & spoken replies',voicePanel],
 ['share','File transfer','Pair a phone and laptop',()=>transfer()],
 ['clip','My files','Search a selected folder',files],
 ['gear','Browser controls','Tabs & Chrome extension',browserTools],
 ['plus','Reminders','Alarms & calendar events',()=>alarms()],
 ['grid','Bookings & UPI','Open services and review payments',bookings],
 ['note','Notes','Read, save & download',$('notes').onclick],
 ['spark','Quick actions','Apps and searches',actions],
 ['gear','Settings','Language, chat & AI access',$('setup').onclick]]
 for(let [k,title,desc,fn] of items){const b=btn('',fn,grid);icon(b,k);el('strong',title,b);el('small',desc,b)}
}
$('desk').onclick=$('toolsTop').onclick=workspace
function answerTools(a,s){
 let d=el('div','',a);d.className='utilities'
 btn('Speak',()=>speak(s),d);btn('Export',()=>office(s),d)
 btn('Save note',e=>{e.currentTarget.textContent=saveNote(s)?'Saved':'Save failed'},d)
 btn('Copy',async e=>{const b=e.currentTarget;try{await navigator.clipboard.writeText(s);b.textContent='Copied'}catch{download(s,'Reply.txt')}},d)
 if(/<html|<!doctype html/i.test(s))btn('Preview HTML',()=>builder(s),d)
}
async function generate(prompt,status,task='Chat'){
 if(mode==='Local only')throw Error('Switch from Local only to Auto first.')
 if(!token)throw Error('Choose Connect AI on the home screen first. Save your draft before connecting.')
 if(Number(session.orbitRetryAt)>Date.now())throw Error('OpenRouter paused until '+new Date(+session.orbitRetryAt).toLocaleString())
 if(controller)throw Error('Finish the current chat request first.')
 if(!confirm('Send this request and the editor content to OpenRouter and its free model providers?'))throw Error('Kept on your device.')
 let result='',ctrl=new AbortController(),old=onLeave
 onLeave=()=>{ctrl.abort();old()}
 try{
 await OrbitRouter.ask({messages:[{role:'user',content:prompt.slice(0,16000)}],task,token,signal:ctrl.signal,progress:(i,id)=>status('Connecting to '+id),write:s=>{result+=s;status('Writing… '+result.length+' characters')}})
 status('Ready. Review before exporting.');return result.trim().replace(/^```\w*\s*/,'').replace(/\s*```$/,'')
 }finally{if(!ctrl.signal.aborted)onLeave=old}
}
Object.assign(apps,{'google photos':'https://photos.google.com/',photos:'https://photos.google.com/',sheets:'https://sheets.google.com/',calendar:'https://calendar.google.com/',docs:'https://docs.google.com/',slides:'https://slides.google.com/',maps:'https://maps.google.com/',meet:'https://meet.google.com/',contacts:'https://contacts.google.com/',keep:'https://keep.google.com/',google:'https://www.google.com/',facebook:'https://facebook.com/', 'google drive':'https://drive.google.com/'})
function runCommand(text){
 let q=text.replace(/^hey[, ]+(orbit|jarvis)[, ]+/i,'').replace(/[.!?]+$/,'').trim(),k=q.toLowerCase()
 if(/^(?:pay\b|send money\b|make (?:a )?payment\b|transfer money\b|upi\b)/i.test(q)){bookings();return true}
 if(/\bwhats\s?app\b/i.test(q)&&!/^open whatsapp$/i.test(q)||/^(read|check|summarize|send|compose|show|upload)\b.*\b(gmail|emails?|inbox|youtube|telegram)\b/i.test(q)){connections();return true}
 const menus={workspace,research:()=>research(),archive:vault,tools:workspace,'my files':files,'file transfer':()=>transfer(),'3d studio':scene,'image studio':()=>studio(),'video studio':()=>studio(),notes:$('notes').onclick,reminders:()=>alarms(),payments:bookings,bookings,'browser controls':browserTools,'voice assistant':voicePanel,'connected apps':connections,'job search':()=>jobs(),documents:()=>office()}
 if(/^research[: ]/i.test(q)){research(q.replace(/^research[: ]+/i,''));return true}
 let key=k.replace(/^open /,'')
 if(Object.hasOwn(menus,key)){menus[key]();return true}
 if(['next tab','previous tab','new tab'].includes(k)){tabCommand(k);return true}
 let m=q.match(/^(?:search |find )?(?:jobs for|find jobs|search jobs|jobs:)\s*(.+)/i)
 if(m){jobs(m[1]);return true}
 m=q.match(/^(?:create |make |build |generate |write )?(?:a |an )?(pptx?|powerpoint|presentation|word document|docx|pdf|excel|xlsx|spreadsheet|website|game|image|video|poster)(?:\s+(?:about |on |for |of )?|:\s*)(.*)$/i)
 if(m){let t=m[1].toLowerCase(),topic=m[2]
 if(/website|game/.test(t))builder('',topic,t)
 else if(/image|video|poster/.test(t))studio(topic)
 else office('',topic,/ppt|presentation|powerpoint/.test(t)?'PowerPoint':/excel|xlsx|spreadsheet/.test(t)?'Excel':t==='pdf'?'PDF':'Word')
 return true}
 m=q.match(/^(?:remind me in|set (?:an )?(?:alarm|timer) (?:for|in)) (\d+) (minutes?|hours?|seconds?)(?: to)?\s*(.*)/i)
 if(m){alarms(m[3]||'Timer',Date.now()+Number(m[1])*({s:1000,m:60000,h:3600000}[m[2][0].toLowerCase()]));return true}
 m=q.match(/^(?:set (?:an )?alarm (?:for |at )?|alarm )(\d{1,2})(?::(\d\d))?\s*(am|pm)?$/i)
 if(m){let h=+m[1],mm=+m[2]||0;if(h>23||mm>59||m[3]&&(h<1||h>12)){hint('Check the time.');return true}
 if(m[3])h=h%12+(/pm/i.test(m[3])?12:0)
 let d=new Date();d.setHours(h,mm,0,0);if(d<=new Date())d.setDate(d.getDate()+1);alarms('Alarm',+d);return true}
 m=q.match(/^search (youtube|google|github|spotify) (?:for )?(.+)/i)||q.match(/^(?:search |play )(.+?) on (youtube|spotify|google|github)$/i)
 if(m){let [site,term]=/^search (youtube|google|github|spotify) /i.test(q)?[m[1],m[2]]:[m[2],m[1]];const u=searches[site.toLowerCase()]+encodeURIComponent(term);openSearch(u);return true}
 return false
}
function openSearch(u){
 if(hasBridge())sendBridge('open',u);else{window.open(u,'_blank','noopener,noreferrer');hint('If the tab is blocked, ');linkOut('open results ↗',u,$('hint'))}
}
let listening=false,voiceTimer,readAloud=false
function speak(s){
 if(!window.speechSynthesis)return hint('Speech unavailable on this browser.')
 speechSynthesis.cancel();let msg=new SpeechSynthesisUtterance(s.slice(0,3500));msg.lang=/[\u0c00-\u0c7F]/.test(s)?'te-IN':/[\u0900-\u097f]/.test(s)?'hi-IN':'en-IN'
 msg.onerror=()=>hint('Unable to play this voice. Check device language settings.');speechSynthesis.speak(msg)
 $('mic').title='Click to stop speech'
}
function sayReply(s){if(readAloud)speak(s)}
function stopVoice(msg='Voice off'){
 listening=false;clearTimeout(voiceTimer);if(recognition){recognition.onend=null;recognition.onresult=null;recognition.onerror=null;recognition.abort();recognition=null}
 window.speechSynthesis?.cancel();$('mic').classList.remove('talking');$('mic').title='Voice input';hint(msg)
}
function listen(){
 const R=window.SpeechRecognition||window.webkitSpeechRecognition
 if(!R)return stopVoice('Speech input unsupported. Try desktop Chrome.')
 if(document.hidden)return stopVoice()
 if(listening&&(controller||modal.open||window.speechSynthesis?.speaking)){voiceTimer=setTimeout(listen,500);return}
 let rec=recognition=new R();rec.lang=local.voice||'en-IN';rec.interimResults=false
 rec.onstart=()=>{$('mic').classList.add('talking');hint(listening?'Listening for “Hey Orbit” · Tap mic to stop':'Listening…')}
 rec.onresult=e=>{
 let s=e.results[0][0].transcript.trim()
 if(listening){
 if(!/^hey[, ]+(orbit|jarvis)\b/i.test(s))return
 s=s.replace(/^hey[, ]+(orbit|jarvis)[, .]*/i,'').replace(/[.!?]+$/,'')
 if(/^stop listening$/i.test(s))return stopVoice()
 if(!s)return hint('Say the wake phrase and command together.')
 if(box.value.trim()||attachment||modal.open||controller)return stopVoice('Draft preserved. Finish editing first.')
 }
 box.value=s;modeLabel()
 if(listening&&/^(?:open |(?:next|previous|new) tab$|(?:take a )?note[: ]|time$|date$|set (?:an )?(?:alarm|timer)|remind me in |search (?:google|youtube|github|spotify) |play .+ on (?:spotify|youtube)$)/i.test(s)){
 const handled=runCommand(s)
 if(handled){box.value='';modeLabel();return}
 if(/^open /i.test(s)&&!Object.hasOwn(apps,s.toLowerCase().slice(5)))return stopVoice('Review this request and press Send.')
 if(!/^(open |(?:take a )?note[: ]|time$|date$)/i.test(s))return stopVoice('Review and press Send.')
 $('composer').requestSubmit()
 }else stopVoice('Review the transcript, then press Send.')
 }
 rec.onerror=e=>{if(e.error!=='no-speech'||!listening)stopVoice('Voice input: '+e.error+'. Check microphone permission.')}
 rec.onend=()=>{recognition=null;if(listening)voiceTimer=setTimeout(listen,500);else $('mic').classList.remove('talking')}
 try{rec.start()}catch{stopVoice('Allow microphone access and try again.')}
}
$('mic').onclick=()=>{if(recognition||listening||window.speechSynthesis?.speaking)return stopVoice();listen()}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&(listening||recognition))stopVoice()})
function voicePanel(){
 pane('Voice assistant','Keep this tab visible. Say “Hey Orbit, open YouTube” or “Hey Jarvis, note buy milk”. Other questions stay in the input for review. Tap the mic to stop.')
 para('Your browser may process audio online. Only start in a private place. Set the speech language in Settings. Wake commands use English.')
 btn(listening?'Stop listening':'Start hands-free',()=>{modal.close();if(listening)return stopVoice();stopVoice();listening=true;$('mic').classList.add('talking');listen()}).className='accent'
 btn('Stop audio',()=>stopVoice())
 const l=el('label','',panel);l.className='check';let check=el('input','',l);check.type='checkbox';check.checked=readAloud;check.onchange=()=>readAloud=check.checked;el('span','Read replies aloud in this tab',l)
 btn('Test speaker',()=>speak('Orbit is ready.'))
}
$('voice').onclick=voicePanel
function hasBridge(){return document.documentElement.dataset.orbitBridge==='1'}
function sendBridge(action,url=''){window.postMessage({channel:'orbit-request',action,url},location.origin)}
window.addEventListener('message',e=>{if(e.source===window&&e.origin===location.origin&&e.data?.channel==='orbit-response')hint(e.data.ok?'Chrome action complete.':'Chrome action unavailable.')})
function tabCommand(k){if(hasBridge())sendBridge(k);else browserTools()}
function browserTools(){
 pane('Browser controls',hasBridge()?'Extension connected. Use a command below or type it in chat.':'Desktop Chrome extension needed for switching tabs. App searches already work without it.')
 if(hasBridge())for(const k of ['previous tab','next tab','new tab'])btn(k,()=>{modal.close();tabCommand(k)})
 else{linkOut('Download Orbit Chrome extension','./Orbit-Chrome.zip').download='Orbit-Chrome.zip';para('Extract the ZIP. Open chrome://extensions, turn on Developer mode, select Load unpacked and choose the extracted folder containing manifest.json. Reload Orbit in its own Chrome tab.')}
 para('The extension only runs on this Orbit site. It can open supported destinations and switch tabs. It does not read messages, passwords or page contents.')
 btn('Open quick actions',actions)
}
