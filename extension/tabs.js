const origin='https://maruthi-orbit.bravestoat16384.chatgpt.site'
const allowed=['www.youtube.com','mail.google.com','drive.google.com','www.google.com','www.linkedin.com','open.spotify.com','github.com','www.canva.com','www.instagram.com','web.whatsapp.com','web.telegram.org','studio.youtube.com','photos.google.com','sheets.google.com','docs.google.com','slides.google.com','calendar.google.com','maps.google.com','meet.google.com','contacts.google.com','keep.google.com','facebook.com']
async function act({action,url},sender){
 if(sender.origin!==origin||sender.frameId!==0||!sender.tab)return false
 const windowId=sender.tab.windowId,tabs=await chrome.tabs.query({windowId})
 const i=tabs.findIndex(t=>t.active&&t.id===sender.tab.id)
 if(i<0||!(await chrome.windows.get(windowId)).focused)return false
 if(action==='open'){
 const u=new URL(url)
 if(u.protocol!=='https:'||!allowed.includes(u.host)||u.username||u.password)return false
 await chrome.tabs.create({url:u.href,windowId})
 }else if(action==='new tab')await chrome.tabs.create({windowId})
 else if(['previous tab','next tab'].includes(action)&&tabs.length>1)await chrome.tabs.update(tabs[(i+tabs.length+(action==='next tab'?1:-1))%tabs.length].id,{active:true})
 else return false
 return true
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{act(m,s).then(reply,()=>reply(false));return true})
