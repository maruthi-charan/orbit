'use strict'
const $=id=>document.getElementById(id),statusMsg=s=>$('status').textContent=s
$('origin').textContent=location.origin
let clientId=''
$('load').onclick=()=>{
 const id=$('client').value.trim()
 if(!/^\d+-[a-z\d_-]+\.apps\.googleusercontent\.com$/i.test(id))return statusMsg('Enter a public web client ID from Google Cloud.')
 clientId=id
 const script=document.createElement('script')
 script.src='https://accounts.google.com/gsi/client'
 script.onload=()=>{$('tools').hidden=false;statusMsg('Ready. Choose an action below.');$('client').disabled=$('load').disabled=true}
 script.onerror=()=>statusMsg('Could not load Google sign-in. Open this page in Chrome.')
 document.head.append(script)
}
function result(label,href){
 const a=document.createElement('a');a.textContent=label;a.href=href;a.target='_blank';a.rel='noopener noreferrer';$('result').replaceChildren(a);a.scrollIntoView()
}
function multi(meta,f){
 const boundary='orbit'+crypto.randomUUID()
 return new Blob(['--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n',JSON.stringify(meta),'\r\n--'+boundary+'\r\nContent-Type: '+f.type+'\r\n\r\n',f,'\r\n--'+boundary+'--\r\n'],{type:'multipart/related; boundary='+boundary})
}
function action(id,scope,fn){
 $(id).onclick=()=>{
 const title=$('title').value.trim(),text=$('data').value,file=$('video').files[0]
 if(id!=='inbox'&&!title)return statusMsg('Enter a title first.')
 if(id==='upload'&&(!file||!file.type.startsWith('video/')||file.size>100*1024*1024))return statusMsg('Choose a video up to 100 MB.')
 if(id!=='inbox'&&!confirm(id==='upload'?'Upload '+file.name+' as a private YouTube video titled '+title+'?':'Create '+title+' in your Google account?'))return
 statusMsg('Waiting for Google authorization…')
 const auth=google.accounts.oauth2.initTokenClient({client_id:clientId,scope:'https://www.googleapis.com/auth/'+scope,include_granted_scopes:false,
 error_callback:()=>statusMsg('Authorization closed or blocked. Check popup permission.'),
 callback:async res=>{
 if(!res.access_token)return statusMsg('Google authorization was not granted.')
 async function api(url,body){
 const h={Authorization:'Bearer '+res.access_token}
 if(body&&!(body instanceof Blob)){h['Content-Type']='application/json';body=JSON.stringify(body)}
 const r=await fetch(url,{method:body?'POST':'GET',headers:h,body})
 if(!r.ok)throw Error('Google request failed ('+r.status+'). Check API permissions and client setup.')
 return r.json()
 }
 try{statusMsg('Working…');await fn(api,title,text,file);statusMsg('Completed.')}catch(e){statusMsg(e.message)}
 }})
 auth.requestAccessToken()
 }
}
$('clear').onclick=()=>$('mail').textContent=''
action('inbox','gmail.readonly',async api=>{
 const base='https://gmail.googleapis.com/gmail/v1/users/me/messages'
 const ids=(await api(base+'?labelIds=INBOX&maxResults=10')).messages||[]
 const list=await Promise.all(ids.map(m=>api(base+'/'+encodeURIComponent(m.id)+'?format=full&fields=snippet,labelIds,payload(headers)')))
 $('mail').textContent=list.filter(m=>m.labelIds?.includes('UNREAD')).length+' unread in the last '+list.length+' messages.\n\n'+list.map(m=>['From','Subject'].map(k=>m.payload?.headers?.find(h=>h.name===k)?.value).join('\n')+'\n'+m.snippet).join('\n\n')
})
action('drive','drive.file',async(api,title,text)=>{
 let d=await api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',multi({name:title+'.txt'},new Blob([text],{type:'text/plain'})))
 result('View Drive file','https://drive.google.com/open?id='+encodeURIComponent(d.id))
})
action('sheet','drive.file',async(api,title,text)=>{
 const rows=text.split('\n').map(line=>({values:line.split('\t').map(stringValue=>({userEnteredValue:{stringValue}}))}))
 const d=await api('https://sheets.googleapis.com/v4/spreadsheets',{properties:{title},sheets:[{data:[{rowData:rows}]}]})
 result('View Sheet','https://docs.google.com/spreadsheets/d/'+encodeURIComponent(d.spreadsheetId))
})
action('upload','youtube.upload',async(api,title,description,file)=>{
 const d=await api('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=multipart&part=snippet,status',multi({snippet:{title,description},status:{privacyStatus:'private'}},file))
 result('Review in Studio','https://studio.youtube.com/video/'+encodeURIComponent(d.id)+'/edit')
})
