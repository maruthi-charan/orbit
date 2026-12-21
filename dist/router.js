const OrbitRouter = (()=>{
  // Output modality alone is insufficient. Some tool selectors also report text.
  const chatModels=[
    'google/gemma-4-26b-a4b-it:free','google/gemma-4-31b-it:free',
    'nvidia/nemotron-3.5-lightning:free','nvidia/nemotron-3.5-super-vl:free',
    'z-ai/glm-5.3:free','nvidia/nemotron-3-ultra-550b-a55b:free',
    'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
    'meta-llama/llama-3.3-70b-instruct:free','openai/gpt-oss-20b:free',
    'qwen/qwen3-coder:free','openai/gpt-oss-120b:free','qwen/qwen3-4b:free'
  ]
  let cache,expires=0
  function intent(text,filename='',mode='Auto'){
    if(mode!=='Auto')return mode
    if(/\.(js|py|css|html|ts|jsx|tsx)$/i.test(filename)||/\b(code|coding|programming|program|debug|python|java|javascript|typescript|sql|css|html|react|nodejs|git|regex|algorithm|compiler|function|traceback|stack trace|website|flutter|kotlin|api|rust|golang)\b|c\+\+|\x60\x60\x60/i.test(text))return 'Code'
    if(/\b(analy[sz]e|reasoning|solve|derive|prove|proof|compare|tradeoffs?|explain why|calculate|equation|math|logic|probability|step.by.step|endhuku|enduku|difference)\b/i.test(text))return 'Reason'
    return 'Chat'
  }
  function rank(models,task,length){
    const valid=models.filter(m=>chatModels.includes(m?.id)&&
      (!m.architecture?.input_modalities||m.architecture.input_modalities.includes('text'))&&
      ['prompt','completion'].every(k=>['0',0,'0.0'].includes(m.pricing?.[k]))&&
      (!m.context_length||m.context_length>=length+1400)&&
      (!m.architecture?.output_modalities||m.architecture.output_modalities.includes('text')))
    function score(m){
      const s=(m.id+' '+(m.name||'')).toLowerCase(),desc=m.description||''
      const reason=m.supported_parameters?.includes('reasoning')||/reason|think|deepseek-r1|qwq/.test(s)
      const code=/coder|codestral|devstral|codegen|coding|code-/.test(s)
      let n=0
      if(task==='Code')n=(code?20:0)+(/coding|programming|code generation/i.test(desc)?6:0)
      if(task==='Reason')n=(reason?20:0)+(/reasoning|mathematics/i.test(desc)?5:0)
      if(task==='Chat')n=(/flash|fast|mini|small|lite|instruct/.test(s)?8:0)-(reason?6:0)-(code?4:0)
      if(task==='Chat'&&/gemma-4-26b|lightning/.test(s))n+=10
      if(task==='Code'&&/glm-5/.test(s))n+=10
      if(task==='Reason'&&/gpt-oss|ultra/.test(s))n+=10
      return n
    }
    return [...new Set(valid.sort((a,b)=>score(b)-score(a)).map(m=>m.id))]
  }
  async function routes(task,length,signal){
    if(Date.now()>expires){
      try{
        const r=await fetch('https://openrouter.ai/api/v1/models',{signal:AbortSignal.any([signal,AbortSignal.timeout(2600)])})
        if(!r.ok)throw Error()
        const {data}=await r.json()
        if(!Array.isArray(data))throw Error()
        cache=data;expires=Date.now()+600000
      }catch{signal.throwIfAborted();cache=[];expires=Date.now()+30000}
    }
    const ids=rank(cache,task,length)
    if(ids.length)return ids
    // Catalog unavailable: request explicit free chat IDs, never a random router.
    const fallback=chatModels.filter(id=>!cache.some(m=>m?.id===id))
    if(!fallback.length)throw Error('No compatible free text model available.')
    return fallback
  }
  const busyUntil=new Map()
  try{
    for(const [id,until] of JSON.parse(sessionStorage.orbitBusyModels||'[]')){
      if(chatModels.includes(id)&&Number.isFinite(until)&&until>Date.now())busyUntil.set(id,until)
    }
  }catch{}
  function cooldown(id,until){
    busyUntil.set(id,until||Date.now()+60000)
    try{sessionStorage.orbitBusyModels=JSON.stringify([...busyUntil])}catch{}
  }
  function allBusy(ids){
    const first=Math.min(...ids.map(id=>busyUntil.get(id)))
    const time=new Date(first).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'medium'})
    return Object.assign(Error('Available free models are busy. Earliest retry: '+time+' (device time).'),{provider:true,rateLimited:true,retryAt:first})
  }
  function limitError(error,headers,id){
    const meta=error?.metadata||{}
    const field=name=>headers?.get(name)??Object.entries(meta.headers||{}).find(([k])=>k.toLowerCase()===name)?.[1]
    const now=Date.now()
    const after=field('retry-after')
    const delay=after==null?0:/^\d+$/.test(after)?now+Number(after)*1000:Date.parse(after)
    const raw=Number(field('x-ratelimit-reset'))
    const reset=raw<1e11?raw*1000:raw
    const until=Math.max(...[delay,reset].filter(x=>Number.isFinite(x)&&x>now&&x<now+32*86400000),0)
    const message=String(error?.message||error||'')
    const daily=/daily|per[ _-]?day|free-models-per-day|\brpd\b|24 hours/i.test(message)
    const minute=/per[ _-]?minute|\brpm\b/i.test(message)
    const provider=!!(meta.provider_code||meta.provider_name||/upstream|provider returned|at capacity/i.test(message))&&
      !daily&&!minute&&!field('x-ratelimit-limit')&&!/account|per[ -]?ip|quota|credits|billing|key limit/i.test(message)
    const scope=daily?'Daily free request limit':minute?'Per-minute request limit':provider?'Model provider busy ('+id+')':'OpenRouter rate limit'
    const wait=until?'Retry after '+new Date(until).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'medium'})+' (device time).':'No reset time supplied. Wait before retrying.'
    const e=Error(scope+' · 429. '+wait)
    e.retryAt=until;e.provider=provider;e.rateLimited=true
    return e
  }
  function failure(code,error,id){
    const message=typeof error==='string'?error:error?.message
    const reason=String(message||'').replace(/(?:Bearer\s+|sk-)[^\s"']+/gi,'[redacted]').replace(/[\r\n]+/g,' ').slice(0,200)
    const fixed={401:'Reconnect OpenRouter to continue.',402:'Free access unavailable. No paid model was requested.',403:'Request denied. Review OpenRouter permissions.'}
    const detail=reason||'Request rejected. Edit the prompt or try a new chat.'
    return Error(fixed[code]||('OpenRouter '+code+' · '+id+' — '+detail))
  }
  function canRetry(code,error){
    if([404,408,500,502,503,504].includes(code))return true
    return [400,422].includes(code)&&!/moderation|safety|policy|privacy|restricted|permission|account|billing|quota|credits|verification|api key|rate limit|not allowed|guardrail/i.test(error?.message||error||'')
  }
  function compatible(messages){
    const last=messages.at(-1)
    const prior=messages.slice(0,-1).filter(m=>m.role!=='system'&&m.content?.trim())
    const parts=[]
    for(let i=prior.length-1;i>0;i-=2){
      const a=prior[i-1],b=prior[i]
      if(a.role!=='user'||b.role!=='assistant')break
      parts.unshift(a,b)
    }
    const context=parts.map(m=>m.role+': '+m.content).join('\n')
    return [{role:'user',content:(context?'Recent conversation:\n'+context.slice(-3500)+'\n\nCurrent question:\n':'')+(last?.content||'')}]
  }
  async function ask({messages,task,token,signal,progress,write}){
    const ids=await routes(task,messages.reduce((n,m)=>n+m.content.length,0),signal)
    const ready=ids.filter(id=>!(busyUntil.get(id)>Date.now()))
    if(!ready.length)throw allBusy(ids)
    const attempts=ready.slice(0,3).map(id=>({id,simple:false}))
    let lastError
    for(const [index,{id,simple}] of attempts.entries()){
      signal.throwIfAborted()
      const ctrl=new AbortController()
      let timer,started=false,model=id
      function arm(){clearTimeout(timer);timer=setTimeout(()=>ctrl.abort(),started||simple?35000:18000)}
      function retry(code,error,headers){
        if(code===429){
          const e=limitError(error,headers,id)
          if(!e.provider)throw e
          cooldown(id,e.retryAt)
          if(started)throw e
          if(index>=attempts.length-1){
            if(ids.every(x=>busyUntil.get(x)>Date.now()))throw allBusy(ids)
            throw e
          }
          lastError=e
          return
        }
        lastError=failure(code,error,id)
        if(!canRetry(code,error)||started)throw lastError
        if(!simple&&[400,422].includes(code)){
          const next=attempts[index+1]?.id||id
          if(/toolcall|tool choice|non-empty .?tools/i.test(error?.message||'')){
            if(next===id)throw lastError
            return
          }
          attempts.splice(index+1,attempts.length,{id:next,simple:true})
        }else if(index===attempts.length-1)throw lastError
      }
      progress(index,id,simple);arm()
      try{
        const payload=simple?{model:id,messages:compatible(messages)}:{model:id,stream:true,max_tokens:1400,messages}
        const response=await fetch('https://openrouter.ai/api/v1/chat/completions',{
          method:'POST',signal:AbortSignal.any([ctrl.signal,signal]),
          headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
          body:JSON.stringify(payload)
        })
        if(!response.ok){
          const body=await response.json().catch(()=>null)
          retry(response.status,body?.error||body?.message,response.headers)
          continue
        }
        if(simple||response.headers.get('content-type')?.includes('application/json')){
          const data=await response.json()
          if(data.error){retry(Number(data.error.code)||500,data.error,response.headers);continue}
          const text=data.choices?.[0]?.message?.content
          if(typeof text!=='string'||!text.trim())continue
          model=data.model||id
          write(text,model)
          return model
        }
        const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
        let buffer=''
        outer:while(true){
          const {value,done}=await reader.read()
          buffer+=value||''
          const lines=buffer.split('\n');buffer=done?'':lines.pop()
          for(const line of lines){
            if(!line.startsWith('data:'))continue
            const data=line.slice(5).trim()
            if(data==='[DONE]')break outer
            if(!data)continue
            const event=JSON.parse(data)
            if(event.error){
              retry(Number(event.error.code)||500,event.error,response.headers);break outer
            }
            if(event.model)model=event.model
            const piece=event.choices?.[0]?.delta?.content
            if(typeof piece==='string'&&piece){started=true;arm();write(piece,model)}
          }
          if(done)break
        }
        if(started)return model
      }catch(e){
        signal.throwIfAborted()
        if(ctrl.signal.aborted&&!started)continue
        if(ctrl.signal.aborted)throw Error('Response timed out. Partial text kept.')
        throw e
      }finally{clearTimeout(timer);ctrl.abort()}
    }
    throw lastError||Error('No free model answered. Retry later.')
  }
  return {intent,rank,ask}
})()
if(typeof module!=='undefined')module.exports=OrbitRouter
