const assert=require('node:assert/strict')
const router=require('./dist/router')
const input={task:'Chat',token:'dummy',signal:new AbortController().signal,progress(){},messages:[{role:'system',content:'Instructions'},{role:'user',content:'What is a star?'}]}
const error=message=>Response.json({error:{message,code:400}},{status:400})
async function test(){
 const calls=[]
 let reply,queue=[]
 global.fetch=async(url,options)=>{
   if(url.endsWith('/models'))return Response.json({data:[{id:'scaledown/toolcall-fast:free',pricing:{prompt:'0',completion:'0'}}]})
   calls.push(JSON.parse(options.body))
   return queue.shift()
 }
 const ask=()=>router.ask({...input,write:text=>reply=text})
 const ok=()=>Response.json({model:'test/free',choices:[{message:{content:'Success'}}]})
 for(const first of [error('Unsupported role'),new Response('data: {"error":{"code":400,"message":"unsupported parameter"}}\n\n'),Response.json({error:{code:400,message:'Invalid stream'}})]){
   calls.length=0;reply=null;queue=[first,ok()]
   await ask()
   assert.equal(reply,'Success')
   assert.equal(calls.length,2)
   assert.deepEqual(calls[1],{model:'google/gemma-4-31b-it:free',messages:[input.messages[1]]})
 }
 calls.length=0;queue=[error("The toolcall model requires a non-empty 'tools' array; it can only respond with a tool choice"),ok()]
 await ask()
 assert.deepEqual(calls.map(c=>c.model),['google/gemma-4-26b-a4b-it:free','google/gemma-4-31b-it:free'])
 assert.ok(calls.every(c=>!c.tools))
 calls.length=0;queue=[error('Bad input'),error('Message too long sk-123secret')]
 await assert.rejects(ask(),e=>e.message.includes('Message too long')&&!e.message.includes('123secret'))
 assert.equal(calls.length,2)
 calls.length=0;queue=[error('Account verification required')]
 await assert.rejects(ask(),/verification/)
 assert.equal(calls.length,1)
 calls.length=0;queue=[new Response('data: {"choices":[{"delta":{"content":"partial"}}]}\n\ndata: {"error":{"code":400,"message":"Bad input"}}\n\n')]
 await assert.rejects(ask(),/Bad input/);assert.equal(calls.length,1)
 console.log('HTTP, JSON, stream, redaction, retry limits and policy tests passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})
