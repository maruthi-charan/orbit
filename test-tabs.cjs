const vm=require('node:vm'),assert=require('node:assert/strict')
let update
const chrome={runtime:{onMessage:{addListener(){}}},windows:{get:async()=>({focused:true})},tabs:{query:async()=>[{id:1,active:true},{id:2}],update:async i=>update=i}}
const ctx={chrome,URL}
vm.runInNewContext(require('fs').readFileSync('extension/tabs.js','utf8'),ctx)
;(async()=>{
 const sender={origin:'https://maruthi-orbit.bravestoat16384.chatgpt.site',tab:{id:1,windowId:1},frameId:0}
 assert.equal(await ctx.act({action:'next tab'},sender),true)
 assert.equal(update,2)
 assert.equal(await ctx.act({action:'next tab'},{...sender,origin:'https://example.com'}),false)
 assert.equal(await ctx.act({action:'open',url:'https://example.com'},sender),false)
 console.log('Tabs tests passed')
})()
