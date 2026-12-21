'use strict'
function files(){
 const status=pane('My files','Select a folder. Orbit searches filenames locally and reads a file only when you choose it. No folder is uploaded.')
 const pick=field('Choose folder','','file');pick.webkitdirectory=true;pick.multiple=true
 const q=field('Find by name or path'),list=el('div','',panel)
 pick.onchange=q.oninput=()=>{
 const results=Array.from(pick.files).filter(f=>(f.webkitRelativePath||f.name).toLowerCase().includes(q.value.toLowerCase()))
 status(results.length+' matches · Showing up to 60');list.replaceChildren()
 for(const f of results.slice(0,60)){
 let a=el('article',f.webkitRelativePath||f.name,list);el('br','',a)
 btn('Save copy',()=>saveBlob(f,f.name),a)
 action('Attach text',async()=>{const s=await readDoc(f);clearFile();attachment={name:f.name,s:s.slice(0,120000)};$('chip').hidden=false;$('chip').textContent=f.name;btn('×',clearFile,$('chip')).type='button';fill('summarize');hint('Attached locally. Up to 60 PDF pages or the first sheet.')},status,a)
 btn('Transfer',()=>transfer(f),a)
 }
 }
}
async function transfer(initial){
 const status=pane('File transfer','Open this tool on two trusted devices. The receiver creates a code. The sender enters it and selects a file up to 25 MB. Keep both tabs open.')
 para('Uses WebRTC and public PeerJS signaling. Network addresses may be visible to the peer. Compare the file details before accepting. Avoid confidential files.')
 let peer,conn,active=true,selected=initial,accepted=false
 const pick=field('File to send','','file');if(initial)el('small',initial.name,panel)
 pick.onchange=()=>selected=pick.files[0]
 const key=field('Receiver code');key.autocomplete='off'
 const bar=el('progress','',panel);bar.max=1;bar.value=0
 onLeave=()=>{active=false;conn?.close();peer?.destroy()}
 const init=async receiving=>{
 if(peer)throw Error('Reopen File transfer to start another session.')
 if(!receiving&&(!selected||!selected.size||selected.size>25*1024*1024))throw Error('Choose a non-empty file up to 25 MB.')
 let code=receiving?Array.from(crypto.getRandomValues(new Uint8Array(10)),n=>n.toString(16).padStart(2,'0')).join(''):key.value.trim().toLowerCase()
 if(!/^[a-f0-9]{20}$/.test(code))throw Error('Paste the 20-character receiver code.')
 const {Peer,QR}=await import('./lib/share.mjs');if(!active||peer)return
 const id='orbit-'+code
 const options={secure:true,config:{iceServers:[{urls:'stun:stun.l.google.com:19302'}]}}
 const sendFile=selected
 peer=receiving?new Peer(id,options):new Peer(options)
 status('Connecting to signaling service…')
 peer.on('error',e=>status('Peer connection failed. '+e.type+'. Reopen and retry on the same Wi-Fi.',true))
 const wire=c=>{
 if(conn){c.close();return}conn=c
 let info=null,chunks=[],received=0,sent=false
 c.on('error',()=>status('Transfer failed. Reopen and try again.',true))
 c.on('close',()=>{if(bar.value<1)status('Connection closed before completion.',true)})
 c.on('open',()=>{if(!receiving){c.send({name:sendFile.name,size:sendFile.size});status('Waiting for receiver approval…')}else status('Connected. Waiting for file details.')})
 c.on('data',async d=>{
 if(!active)return
 if(receiving&&!info&&typeof d?.name==='string'&&Number.isInteger(d.size)&&d.size>0&&d.size<=25*1024*1024){
 info={name:d.name.slice(0,200).replace(/[\\/]/g,'_'),size:d.size}
 status('Incoming: '+info.name+' · '+info.size+' bytes')
 const accept=btn('Accept file',()=>{accept.disabled=true;accepted=true;c.send('ready');status('Receiving…')})
 btn('Reject',()=>{c.close();modal.close()});return
 }
 if(!receiving&&d==='ready'&&!sent){
 sent=true;status('Sending…')
 try{for(let i=0;i<sendFile.size;i+=16384){
 while(c.open&&c.dataChannel.bufferedAmount>512000)await new Promise(r=>setTimeout(r,25))
 if(!c.open)return
 c.send(await sendFile.slice(i,i+16384).arrayBuffer());bar.value=Math.min(.99,(i+16384)/sendFile.size)
 }}catch{status('Transfer interrupted.',true)}
 }else if(receiving&&accepted&&d instanceof ArrayBuffer){
 if(received+d.byteLength>info.size||!d.byteLength){c.close();return}
 chunks.push(d);received+=d.byteLength;bar.value=received/info.size
 if(received===info.size){accepted=false;const blob=new Blob(chunks);chunks=[];c.send('done');status('File received. Save only if you trust the sender.');btn('Save '+info.name,()=>saveBlob(blob,info.name)).className='accent'}
 }else if(!receiving&&sent&&d==='done'){bar.value=1;status('Receiver confirmed delivery.')}
 })
 }
 peer.on('connection',c=>receiving?wire(c):c.close())
 peer.on('open',async()=>{
 if(!receiving){status('Connecting to receiver…');wire(peer.connect(id,{reliable:true}));return}
 key.value=code;key.readOnly=true;status('Share this one-time code privately with the sender.')
 btn('Copy code',()=>navigator.clipboard.writeText(code).catch(()=>key.select()))
 const qr=el('img','',panel);qr.className='qr';qr.alt='Receiver code';qr.src=await QR.toDataURL(code)
 })
 }
 action('Receive · Create code',()=>init(true),status);action('Send selected file',()=>init(false),status).className='accent'
}
let reminders=JSON.parse(local.orbitReminders||'[]')
function persistAlarms(){local.orbitReminders=JSON.stringify(reminders)}
function alarms(label='',at=Date.now()+3600000){
 const status=pane('Reminders','Orbit alerts require an open, awake tab. For a reliable phone alert, add the event to your calendar and set a notification.')
 const title=field('Reminder',label),dt=field('Local date and time',new Date(at-new Date(at).getTimezoneOffset()*60000).toISOString().slice(0,19),'datetime-local');dt.step='1'
 btn('Set reminder',()=>{const due=+new Date(dt.value);if(!title.value.trim()||!(due>Date.now()))return status('Enter a label and future time.',true)
 reminders.push({title:title.value,due,id:crypto.randomUUID()});persistAlarms();alarms()}).className='accent'
 btn('Add to Google Calendar',()=>{let d=+new Date(dt.value);if(!d)return status('Select a time.',true)
 let fmt=t=>new Date(t).toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'
 window.open('https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:title.value||'Reminder',dates:fmt(d)+'/'+fmt(d+900000)}),'_blank','noopener,noreferrer')})
 for(const r of reminders.sort((a,b)=>a.due-b.due)){let a=el('article',r.title+' · '+new Date(r.due).toLocaleString(),panel);btn('Remove',()=>{reminders=reminders.filter(x=>x.id!==r.id);persistAlarms();alarms()},a)}
}
function alertDue(){
 const b=$('banner');if(!b.hidden)return
 const r=reminders.find(r=>r.due<=Date.now());if(!r)return
 b.hidden=false;b.textContent='Reminder · '+r.title
 try{const ctx=new AudioContext(),osc=ctx.createOscillator(),gain=ctx.createGain();gain.gain.value=.08;osc.connect(gain).connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+.65);osc.onended=()=>ctx.close()}catch{}
 for(const text of ['Snooze 5 min','Dismiss'])btn(text,()=>{if(text==='Dismiss')reminders=reminders.filter(x=>x.id!==r.id);else r.due=Date.now()+300000;persistAlarms();b.hidden=true;b.replaceChildren()},b)
}
setInterval(alertDue,1000)
window.addEventListener('storage',e=>{if(e.key==='orbitReminders')reminders=JSON.parse(e.newValue||'[]')})
function bookings(){
 const status=pane('Bookings & payments','Choose seats, food, delivery details and the final price on the official service. Orbit does not place orders or store payment credentials.')
 for(const [label,url] of Object.entries({BookMyShow:'https://in.bookmyshow.com/',District:'https://www.district.in/',Swiggy:'https://www.swiggy.com/',Zomato:'https://www.zomato.com/',IRCTC:'https://www.irctc.co.in/'}))linkOut(label,url)
 el('h3','UPI handoff',panel);para('Verify the recipient in your payment app. Never enter a PIN, OTP or card number here. Nothing is sent automatically.')
 const vpa=field('UPI ID'),name=field('Recipient name'),amount=field('Amount in INR','','number')
 const result=el('div','',panel);for(const x of [vpa,name,amount])x.oninput=()=>result.replaceChildren()
 action('Review payment',async()=>{
 let v=vpa.value.trim(),n=name.value.trim(),a=amount.value
 if(!/^[\w.-]{2,128}@[\w.-]{2,64}$/.test(v)||!n||!/^\d{1,8}(\.\d{1,2})?$/.test(a)||+a<=0)throw Error('Check the UPI ID, name and positive amount.')
 const {QR}=await import('./lib/share.mjs')
 const uri='upi://pay?'+new URLSearchParams({pa:v,pn:n,am:Number(a).toFixed(2),cu:'INR'}).toString().replaceAll('+','%20')
 result.replaceChildren();el('p','Review ₹'+a+' to '+n+' · '+v,result)
 let img=el('img','',result);img.className='qr';img.alt='Payment QR';img.src=await QR.toDataURL(uri)
 el('br','',result);linkOut('Continue in UPI app',uri,result);status('QR generated locally. Payment has not been made.')
 },status)
}
let feedJobs,feedTime=0
function jobs(topic=''){
 const status=pane('Find jobs','Search remote listings by keyword. Remotive listings are delayed by 24 hours. Verify eligibility and fees with each employer.')
 linkOut('Source · Remotive','https://remotive.com/')
 const q=field('Role or skill',topic),region=opts('Location',['India or worldwide','All regions'])
 const results=el('div','',panel);let matches=[]
 const controls=el('div','',panel);panel.insertBefore(controls,results)
 action('Search Remotive',async()=>{
 status('Loading remote listings…')
 if(!feedJobs||Date.now()-feedTime>3600000){
 const r=await fetch('https://remotive.com/api/remote-jobs',{signal:AbortSignal.timeout(15000)})
 if(!r.ok)throw Error('Feed unavailable. Use a direct search instead.')
 feedJobs=(await r.json()).jobs;feedTime=Date.now()
 }
 const terms=q.value.toLowerCase().trim().split(/\s+/)
 matches=feedJobs.filter(j=>/^https:\/\/(www\.)?remotive.com\//.test(j.url)&&(!region.selectedIndex?/india|worldwide|anywhere|global/i.test(j.candidate_required_location):true)&&terms.every(t=>(j.title+' '+j.company_name+' '+(j.tags||[]).join(' ')).toLowerCase().includes(t)))
 results.replaceChildren();status(matches.length+' matching listings. Showing up to 40.')
 for(let j of matches.slice(0,40)){let a=el('article','',results);linkOut(j.title,j.url,a);el('small',[j.company_name,j.candidate_required_location,j.publication_date?.slice(0,10),'Remotive'].join(' · '),a)}
 },status,controls).className='accent'
 btn('LinkedIn · 24h',()=>openSearch(searches['linkedin jobs']+encodeURIComponent(q.value)),controls)
 btn('Google careers search',()=>openSearch(searches.google+encodeURIComponent(q.value+' fresher remote India jobs careers after:'+new Date(Date.now()-3*864e5).toISOString().slice(0,10))),controls)
 btn('Export results',()=>{if(!matches.length)return status('Search Remotive first.',true)
 office('Role\tCompany\tLocation\tPosted\tLink\tSource\n'+matches.map(j=>[j.title,j.company_name,j.candidate_required_location,j.publication_date?.slice(0,10),j.url,'Remotive'].map(x=>String(x).replace(/[\r\n\t]/g,' ')).join('\t')).join('\n'),'Remote jobs','Excel')},controls)
}
function connections(){
 const status=pane('Connected apps','Google account actions need a configured Google OAuth client. Other links open the official service for review.')
 linkOut('Download Orbit Desktop for Windows','./Orbit-Desktop.zip').download='Orbit-Desktop.zip';para('Optional Python companion for local chat, ComfyUI, Windows apps and GitHub CLI. Includes setup notes.')
 const google=linkOut('Google connection console ↗','./google.html');google.className='standalone'
 para('Read inbox previews, create a Drive text file or Google Sheet, and upload a private YouTube video in the console.')
 for(const k of ['photos','gmail','youtube studio','calendar','drive','maps','meet','slides','docs','sheets','contacts','keep'])linkOut(k,apps[k])
 el('h3','GitHub',panel)
 const repo=field('Repository name')
 btn('Prepare repository',()=>{if(!/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,99}$/.test(repo.value))return status('Enter a valid repository name.',true)
 window.open('https://github.com/new?name='+encodeURIComponent(repo.value),'_blank','noopener,noreferrer')})
 linkOut('Edit profile','https://github.com/settings/profile');linkOut('Repositories','https://github.com/dashboard')
 el('h3','Messaging',panel);para('Prepare text here and select a recipient on the service. Draft links can appear in browser history. Do not use private content.')
 const msg=field('Draft','','area')
 btn('Gmail draft',()=>window.open('https://mail.google.com/mail/?view=cm&fs=1&body='+encodeURIComponent(msg.value),'_blank','noopener,noreferrer'))
 btn('WhatsApp draft',()=>window.open('https://wa.me/?text='+encodeURIComponent(msg.value),'_blank','noopener,noreferrer'))
 btn('Share from device',async()=>{try{await navigator.share({text:msg.value})}catch{status('Sharing unavailable or cancelled.')}})
 for(let k of ['telegram','instagram','whatsapp','linkedin','canva','spotify'])linkOut(k,apps[k])
}
render()
