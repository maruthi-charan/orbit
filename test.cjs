const assert=require('node:assert/strict'),router=require('./dist/router')
const model=id=>({id,pricing:{prompt:'0',completion:'0'}})
const catalog=['google/gemma-4-26b-a4b-it:free','qwen/qwen3-coder:free','openai/gpt-oss-20b:free','x/paid'].map(model)
catalog.push({...model('google/gemma-4-31b-it:free'),pricing:{prompt:'0',completion:'0.15'}})
assert.equal(router.intent('Write Python for me'),'Code')
assert.equal(router.intent('Explain why the sky is blue'),'Reason')
assert.equal(router.intent('email draft'),'Chat')
assert.equal(router.intent('fix this','script.js'),'Code')
assert.equal(router.intent('Python','','Local only'),'Local only')
for(let [i,t] of ['Chat','Code','Reason'].entries()){
 assert.equal(router.rank(catalog,t,24)[0],catalog[i].id)
}
assert.deepEqual(router.rank(catalog.slice(3),'Chat',24),[])
const selectors=['scaledown/toolcall-fast:free','scaledown/toolcall:free','perplexity/pplx-decider-flash-v1.3:free','fake/chat-fast:free'].map(id=>({...model(id),architecture:{output_modalities:['text']}}))
for(const task of ['Chat','Code','Reason']){
 assert.deepEqual(router.rank(selectors,task,10),[])
 assert.deepEqual(router.rank([...selectors,...catalog],task,10),router.rank(catalog,task,10))
}
let requests=[],status=503
global.fetch=async(url,opts)=>{
 if(url.endsWith('models'))return Response.json({data:catalog})
 requests.push(JSON.parse(opts.body).model)
 if(requests.length===1)return new Response('',{status})
 return new Response('data: {"choices":[{"delta":{"content":"OK"}}]}\n\ndata: [DONE]\n')
}
async function run(){
 let output=''
 const args={messages:[],task:'Code',signal:new AbortController().signal,write:s=>output+=s,progress:()=>{}}
 await router.ask(args)
 assert.deepEqual(requests,['qwen/qwen3-coder:free','google/gemma-4-26b-a4b-it:free']);assert.equal(output,'OK')
 requests=[];status=429;await assert.rejects(router.ask(args),/rate limit/);assert.equal(requests.length,1)
 requests=[];await assert.rejects(router.ask({...args,signal:AbortSignal.abort()}));assert.equal(requests.length,0)
 console.log('Routing, pricing filters, stream, fallback, quota and cancellation passed.')
}
run().catch(e=>{console.error(e);process.exitCode=1})
