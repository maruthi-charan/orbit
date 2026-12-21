const assert=require('node:assert/strict')
const r=require('./dist/router')
const args={messages:[{role:'user',content:'Explain music'}],task:'Chat',signal:new AbortController().signal,progress(){},write(){}}
let responses=[],sent=[]
global.fetch=async (url,o)=>{
 if(url.endsWith('models'))return Response.json({data:['z-ai/glm-5.3:free','google/gemma-4-31b-it:free','openai/gpt-oss-20b:free'].map(id=>({id,pricing:{prompt:'0',completion:'0'}}))})
 sent.push(JSON.parse(o.body).model)
 return responses.shift()
}
const limited=(message,metadata={},headers={})=>Response.json({error:{message,metadata,code:429}},{status:429,headers})
async function check(response,match,expected){
 responses=[response];sent=[]
 await assert.rejects(r.ask(args),e=>match.test(e.message)&&!!e.retryAt===expected)
 assert.equal(sent.length,1)
}
async function main(){
 await check(limited('Rate limit exceeded'),/OpenRouter rate limit/,false)
 await check(limited('free-models-per-day',{headers:{'X-RateLimit-Reset':String(Date.now()+60000)}}),/Daily/,true)
 await check(limited('requests per minute',{}, {'retry-after':'15'}),/minute/,true)
 const success=()=>Response.json({choices:[{message:{content:'Success'}}]})
 responses=[limited('provider returned error',{provider_code:429},{'retry-after':'45'}),success()];sent=[]
 await r.ask(args)
 assert.deepEqual(sent,['z-ai/glm-5.3:free','google/gemma-4-31b-it:free'])
 responses=[success()];sent=[]
 await r.ask(args);assert.deepEqual(sent,['google/gemma-4-31b-it:free'])
 await check(new Response('data: {"choices":[{"delta":{"content":"some"}}]}\n\ndata: {"error":{"code":429,"message":"upstream"}}\n\n'),/provider busy/,false)
 responses=[limited('temporarily rate-limited upstream')];sent=[]
 await assert.rejects(r.ask(args),e=>e.provider&&/Earliest retry/.test(e.message))
 assert.equal(sent.length,1)
 await assert.rejects(r.ask(args),/Earliest retry/);assert.equal(sent.length,1)
 const now=Date.now
 Date.now=()=>now()+46000
 responses=[success()];sent=[]
 await r.ask(args);assert.deepEqual(sent,['z-ai/glm-5.3:free'])
 Date.now=now
 console.log('429 tests passed')
}
main().catch(e=>{console.error(e);process.exitCode=1})
