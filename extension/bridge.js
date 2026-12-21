document.documentElement.dataset.orbitBridge='1'
addEventListener('message',async e=>{
 if(e.source!==window||e.origin!==location.origin||e.data?.channel!=='orbit-request')return
 const {action,url}=e.data
 let ok=false
 try{ok=await chrome.runtime.sendMessage({action,url})}catch{}
 window.postMessage({channel:'orbit-response',ok},location.origin)
})
