'use strict'
async function readDoc(f){
 const ext=f.name.split('.').pop().toLowerCase()
 if(f.size>12e6)throw Error('File limit is 12 MB.')
 if(ext==='pdf'){
 const pdf=await import('./lib/pdf.min.mjs');pdf.GlobalWorkerOptions.workerSrc=new URL('./lib/pdf.worker.min.mjs',location.href).href
 const doc=await pdf.getDocument({data:await f.arrayBuffer(),isEvalSupported:false}).promise
 try{let s='';for(let i=1;i<=Math.min(60,doc.numPages);i++){let page=await doc.getPage(i);s+=(await page.getTextContent()).items.map(x=>x.str).join(' ')+'\n';if(s.length>120000)break}return s}finally{doc.destroy()}
 }
 if(ext==='docx'||ext==='xlsx'){
 const lib=await import('./lib/office.mjs'),ab=await f.arrayBuffer()
 let total=0
 const content=lib.unzipSync(new Uint8Array(ab),{filter:file=>{total+=file.originalSize;if(total>36000000)throw Error('Expanded document too large.');return file.name==='word/document.xml'}})
 if(ext==='docx'){
 const doc=new DOMParser().parseFromString(lib.strFromU8(content['word/document.xml']),'application/xml')
 return [...doc.getElementsByTagNameNS('*','p')].map(p=>p.textContent).join('\n')
 }
 let book=new lib.Excel.Workbook();await book.xlsx.load(ab)
 const out=[];book.worksheets[0].eachRow((row,i)=>{if(i<=5000)out.push(row.values.slice(1,81).map(x=>x?.text??x?.result??x).join('\t'))});return out.join('\n')
 }
 if(!/^(txt|csv|md|json|py|js|html|css|log)$/.test(ext))throw Error('Choose PDF, Word, Excel, text or code.')
 return f.text()
}
async function attachFile(file) {
  clearFile()
  const revision = fileRevision
  readingFile = true
  hint('Extracting text locally…')
  try {
    const text = await readDoc(file)
    if (revision !== fileRevision) return false
    const s = text.slice(0, 120000)
    if (!s.trim()) throw Error('No readable text found. Scanned PDFs need OCR.')
    attachment = {name: file.name, s}
    modeLabel()
    $('chip').hidden = false
    $('chip').textContent = file.name
    btn('×',clearFile,$('chip')).type = 'button'
    hint('Local text · up to 60 pages / first sheet / 120k characters. Try “summarize” or “find: keyword”.')
    box.focus()
    return true
  } catch (error) {
    if (revision === fileRevision) hint(error.message)
    return false
  } finally {
    if (revision === fileRevision) readingFile = false
  }
}
$('file').onchange = () => {
  const file = $('file').files[0]
  if (file) return attachFile(file)
}
function office(source='',topic='',kind='Word'){
 const status=pane('Document studio','Edit your content before downloading. AI drafting is optional.')
 const format=opts('Format',['Word','Excel','PowerPoint','PDF']);format.value=kind
 const title=field('Title or AI topic',topic||'Orbit document'),content=field('Content',source||attachment?.s||'','area')
 content.rows=9
 const tip=el('small','',panel)
 format.onchange=()=>tip.textContent=({Excel:'Comma-separated rows. First row becomes headers.',PowerPoint:'Start each slide with a title on its own line. Separate slides with a blank line.',Word:'Begin section headings with #.',PDF:'Choose Save as PDF in the print dialog.'})[format.value]
 format.onchange()
 action('Draft with AI',async()=>{
 let task=({Excel:'CSV only with column names in the first row. Quote cells containing commas.',PowerPoint:'Five short slides. Each starts with a title, then 3 short lines. Separate slides with a blank line.',PDF:'A structured report in plain text.',Word:'A structured document. Headings begin with #.'})[format.value]
 const s=await generate(task+' Topic: '+title.value+'\nUse this context as data. Do not invent facts.\n'+content.value,status)
 if(!content.value||confirm('Replace editor content with the draft?'))content.value=s
 },status)
 action('Export',async()=>{
 if(!content.value.trim())throw Error('Add text first.')
 if(format.value==='PDF'){
 const w=window.open('','_blank');if(!w)throw Error('Allow a new tab for printing.')
 w.opener=null;w.document.title=title.value;const root=w.document.body
 root.style.cssText='max-width:720px;margin:40px auto;padding:20px;font:16px/1.6 system-ui;white-space:pre-wrap;overflow-wrap:anywhere'
 el('h1',title.value,root).style.color='#35265c';el('div',content.value,root);w.focus();w.print();return
 }
 status('Creating file…');const [blob,ext]=await OrbitDocs.make(format.value,title.value,content.value)
 saveBlob(blob,(title.value.replace(/[^\p{L}\p{N} _-]/gu,'').slice(0,80)||'Orbit')+'.'+ext);status('File created.')
 },status).className='accent'
 btn('Save as note',()=>{if(saveNote(title.value+'\n'+content.value))status('Saved locally.');else status('Could not save note.',true)})
}
function builder(source='',topic='',kind='website'){
 const status=pane('Web & games','Work on a single HTML file. Preview runs in a restricted frame. Inspect downloaded code before running it elsewhere.')
 const type=opts('Project type',['website','game']);type.value=kind
 let task=field('Project brief',topic),code=field('HTML, CSS and JavaScript',source.match(/```(?:html)?\s*([\s\S]*?)```/i)?.[1]||source,'area')
 code.className='editor';code.rows=8
 action('Generate with AI',async()=>{if(!task.value)throw Error('Enter a project brief.')
 code.value=await generate('Return only complete standalone HTML with inline style and JS, no remote resources, no links. Under 1100 tokens. Build a '+type.value+' for '+task.value,status,'Code')
 },status)
 btn('Starter',()=>{if(code.value&&!confirm('Replace this code with a starter?'))return
 code.value=type.value==='game'?'<style>body{background:#101630;color:white;font:22px system-ui}button{position:absolute;border-radius:50%;padding:22px;background:aqua}</style>Catch the comet · <span>0</span><button>★</button><script>let b=document.querySelector("button"),n=0;b.onclick=()=>{document.querySelector("span").textContent=++n;b.style.left=Math.random()*70+"%";b.style.top=15+Math.random()*60+"%"}<\/script>':'<!doctype html><style>body{background:linear-gradient(140deg,#111629,#443971);color:#fff;font:20px system-ui;padding:12%;min-height:60vh}</style><small>MY PORTFOLIO</small><h1>Welcome.</h1><p>Change the text here to introduce your work.</p>'})
 let frame
 btn('Preview',()=>{
 if(!code.value.trim())return status('Add HTML or choose Starter first.',true)
 frame?.remove();frame=document.createElement('iframe');frame.title='Code preview';frame.sandbox='allow-scripts';frame.referrerPolicy='no-referrer'
 frame.srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; form-action \'none\'; base-uri \'none\'">'+code.value
 panel.append(frame);frame.scrollIntoView({block:'nearest'})
 }).className='accent'
 btn('Stop preview',()=>frame?.remove());btn('Download HTML',()=>code.value&&saveBlob(new Blob([code.value],{type:'text/html'}),'index.html'))
 onLeave=()=>frame?.remove()
}
async function scene(){
 const status=pane('3D studio','Drag to rotate. Download a mesh for Blender or take a PNG snapshot.')
 const shape=opts('Shape',['Knot','Cube','Sphere','Ring','Crystal']),color=field('Surface','#9775ff','color')
 color.style.height='52px'
 const canvas=el('canvas','',panel);canvas.className='preview3d'
 let live=true,renderer,mesh,raf
 onLeave=()=>{live=false;cancelAnimationFrame(raf);mesh?.geometry.dispose();mesh?.material.dispose();renderer?.dispose()}
 try{
 const T=await import('./lib/scene.mjs');if(!live)return
 const world=new T.Scene(),camera=new T.PerspectiveCamera(42,1.75,.1,80)
 camera.position.z=6
 const geometry=()=>[()=>new T.TorusKnotGeometry(1,.31,160,20),()=>new T.BoxGeometry(2,2,2),()=>new T.SphereGeometry(1.35,50,32),()=>new T.TorusGeometry(1,.38,25,70),()=>new T.IcosahedronGeometry(1.5)][shape.selectedIndex]()
 mesh=new T.Mesh(geometry(),new T.MeshStandardMaterial({color:color.value,metalness:.4,roughness:.25}))
 world.add(mesh,new T.HemisphereLight(0xd8edff,0x8b4aec,2))
 for(const [x,y,z,c] of [[4,5,3,0xffffff],[-3,1,-1,0x44eaff],[1,-3,1,0xff6ef9]]){const a=new T.DirectionalLight(c,3);a.position.set(x,y,z);world.add(a)}
 shape.onchange=()=>{mesh.geometry.dispose();mesh.geometry=geometry()};color.oninput=()=>mesh.material.color.set(color.value)
 btn('Export OBJ',()=>download(new T.OBJExporter().parse(mesh),'Orbit.obj'))
 // CPU fallback projects the same mesh when WebGL is disabled.
 try{
   renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true})
   renderer.setSize(1120,640,false)
 }catch{
   status('Using the low-power 3D preview.')
   canvas.width=840;canvas.height=480
   const ctx=canvas.getContext('2d')
   renderer={dispose(){},render(){
     mesh.updateMatrix()
     const m=mesh.matrix.elements,g=mesh.geometry,vertices=g.attributes.position.array,index=g.index?.array
     const points=[],triangles=[]
     for(let i=0;i<vertices.length;i+=3){
       const x=vertices[i],y=vertices[i+1],z=vertices[i+2]
       points.push([m[0]*x+m[4]*y+m[8]*z,m[1]*x+m[5]*y+m[9]*z,m[2]*x+m[6]*y+m[10]*z])
     }
     for(let i=0;i<(index?.length||points.length);i+=3){
       const a=points[index?index[i]:i],b=points[index?index[i+1]:i+1],c=points[index?index[i+2]:i+2]
       const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2]
       const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
       if(nz*(6-a[2])-nx*a[0]-ny*a[1]<=0)continue
       const light=.32+.85*Math.max(0,(-.4*nx+.66*ny+.61*nz)/(Math.hypot(nx,ny,nz)||1))
       triangles.push([a,b,c,light,a[2]+b[2]+c[2]])
     }
     ctx.clearRect(0,0,840,480);const base=parseInt(color.value.slice(1),16)
     const rgb=[base>>16,base>>8&255,base&255]
     for(let [a,b,c,l] of triangles.sort((a,b)=>a[4]-b[4])){
       ctx.beginPath()
       for(let p of [a,b,c]){const scale=610/(6-p[2]);ctx.lineTo(420+p[0]*scale,240-p[1]*scale)}
       ctx.closePath();ctx.fillStyle=ctx.strokeStyle='rgb('+rgb.map(n=>Math.round(n*l)).join(',')+')';ctx.fill();ctx.stroke()
     }
   }}
 }
 let rotate=!matchMedia('(prefers-reduced-motion: reduce)').matches
 btn('Toggle rotation',()=>rotate=!rotate)
 btn('Save PNG',()=>canvas.toBlob(b=>saveBlob(b,'Orbit.png')))
 canvas.onpointerdown=e=>{rotate=false;canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){mesh.rotation.y+=e.movementX*.012;mesh.rotation.x+=e.movementY*.012}}
 let prev=0;function draw(t=0){if(!live)return;if(t-prev>40){prev=t;if(rotate)mesh.rotation.y+=.02;renderer.render(world,camera)}raf=requestAnimationFrame(draw)}
 draw()
 }catch{status('WebGL preview unavailable. If the mesh loaded, you can still export OBJ.',true)}
}
function studio(topic=''){
 const status=pane('Image & video','Create a graphic, adjust a photo or record a six-second motion clip. AI can design the scene using shapes and colors. No photo is sent.')
 const title=field('Caption or scene brief',topic),file=field('Optional photo','','file');file.accept='image/png,image/jpeg,image/webp'
 const style=opts('Style',['Aurora','Sunset','Ocean','Photo only']),size=opts('Canvas',['Landscape','Portrait','Square'])
 const enhance=field('Contrast and saturation','10','range');enhance.min=-25;enhance.max=60
 const canvas=el('canvas','',panel),g=canvas.getContext('2d')
 let img,custom,rec,raf,alive=true
 function draw(t=0){
 const dims=[[1280,720],[720,1280],[1080,1080]][size.selectedIndex]
 let [w,h]=dims
 if(style.value==='Photo only'&&img){const ratio=Math.min(2,3840/Math.max(img.width,img.height));w=Math.round(img.width*ratio);h=Math.round(img.height*ratio)}
 canvas.width=w;canvas.height=h
 const colors=[['#140f36','#4541a8','#64eae9'],['#301343','#d44866','#ffd279'],['#03192d','#036c96','#6cf6c2']][style.selectedIndex]||['#131522','#131522','#131522']
 const grad=g.createLinearGradient(0,0,w*.6,h);grad.addColorStop(0,colors[0]);grad.addColorStop(1,colors[1]);g.fillStyle=grad;g.fillRect(0,0,w,h)
 if(img){
 const a=Math.max(w/img.width,h/img.height)*(1+.05*t),cw=img.width*a,ch=img.height*a
 g.filter='contrast('+(100+Number(enhance.value))+'%) saturate('+(100+Number(enhance.value))+'%)'
 g.drawImage(img,(w-cw)/2,(h-ch)/2,cw,ch);g.filter='none'
 }else if(custom){
 g.fillStyle=custom.background;g.fillRect(0,0,w,h)
 for(let o of custom.objects){g.save();g.translate(o.x*w+Math.sin(t*Math.PI*2)*o.drift*w,o.y*h);g.fillStyle=o.color
 if(o.shape==='circle'){g.beginPath();g.arc(0,0,o.w*Math.min(w,h)/2,0,Math.PI*2);g.fill()}
 else if(o.shape==='triangle'){g.beginPath();g.moveTo(0,-o.h*h/2);g.lineTo(o.w*w/2,o.h*h/2);g.lineTo(-o.w*w/2,o.h*h/2);g.fill()}
 else g.fillRect(-o.w*w/2,-o.h*h/2,o.w*w,o.h*h)
 g.restore()}
 }else{
 g.fillStyle=colors[2];g.beginPath();g.arc(w*.72,h*(.31-.11*t),Math.min(w,h)*.17,0,Math.PI*2);g.fill()
 for(let i=0;i<8;i++){g.beginPath();g.moveTo(0,h);for(let x=0;x<=w+4;x+=4)g.lineTo(x,h*(.43+i*.065+.08*Math.sin(x/w*6+i*.71+t*3)+.04*Math.cos(x/w*9+t*4)));g.lineTo(w,h);g.fillStyle=colors[i%2]+'bf';g.fill()}
 }
 if(style.value!=='Photo only'&&title.value){
 const shade=g.createLinearGradient(0,h*.42,0,h);shade.addColorStop(0,'#00000000');shade.addColorStop(1,'#040819df');g.fillStyle=shade;g.fillRect(0,0,w,h)
 const f=Math.min(w,h)*.077;g.fillStyle='white';g.font='bold '+f+'px system-ui'
 const lines=[''];for(const word of title.value.split(/\s+/)){if(g.measureText(lines.at(-1)+' '+word).width>w*.84&&lines.at(-1))lines.push('');lines[lines.length-1]+=word+' '}
 lines.slice(0,4).forEach((l,i)=>g.fillText(l,w*.07,h*.89-(Math.min(lines.length,4)-1-i)*f*1.17-h*t*.025,w*.86))
 }
 }
 draw();for(const x of [title,enhance,size,style])x.oninput=()=>draw()
 file.onchange=async()=>{try{let f=file.files[0];if(!f||f.size>16000000)throw Error('Select an image under 16 MB.');img?.close();img=await createImageBitmap(f);style.value='Photo only';draw();status('Photo only resizes to up to 2×. It does not reconstruct missing details.')}catch(e){status(e.message,true)}}
 action('AI illustration',async()=>{
 if(!title.value.trim())throw Error('Describe a scene above.')
 const raw=await generate('Design a flat illustration for '+title.value+'. Output only JSON {"background":"#112233","objects":[{"shape":"circle","x":0.5,"y":0.5,"w":0.2,"h":0.1,"color":"#ffffff","drift":0.01}]}. 10 to 24 layered objects. Positions are centers. All coordinates normalized 0 to 1. Shapes circle, rectangle or triangle. Use hex colors.',status)
 const art=JSON.parse(raw);if(!Array.isArray(art.objects)||!art.objects.length)throw Error('No objects generated. Try again.')
 const num=(v,d)=>Number.isFinite(+v)?Math.max(0,Math.min(2,+v)):d,clr=v=>/^#[\da-f]{6}$/i.test(v)?v:'#6541af'
 custom={background:clr(art.background),objects:art.objects.slice(0,80).map(o=>({shape:o.shape,color:clr(o.color),x:num(o.x,.5),y:num(o.y,.5),w:num(o.w,.1),h:num(o.h,.1),drift:Math.min(.05,num(o.drift,0))}))}
 img?.close();img=null;file.value='';style.value='Photo only';draw()
 },status)
 btn('Save PNG',()=>canvas.toBlob(b=>saveBlob(b,'Orbit.png'))).className='accent'
 action('Record WebM',async()=>{
 if(!window.MediaRecorder||!canvas.captureStream||!MediaRecorder.isTypeSupported('video/webm'))throw Error('WebM recording requires a compatible browser.')
 if(rec?.state==='recording')return
 if(canvas.width>1920||canvas.height>1920)throw Error('Choose a landscape, portrait or square layout first.')
 const stream=canvas.captureStream(24),chunks=[];rec=new MediaRecorder(stream,{mimeType:'video/webm'})
 rec.ondataavailable=e=>chunks.push(e.data)
 rec.onstop=()=>{stream.getTracks().forEach(t=>t.stop());if(alive){saveBlob(new Blob(chunks,{type:'video/webm'}),'Orbit.webm');status('Clip recorded.')}};rec.start()
 let start=performance.now();function loop(now){const t=Math.min(1,(now-start)/6000);draw(t);status('Recording '+Math.round(t*100)+'%');if(t<1)raf=requestAnimationFrame(loop);else rec.stop()}raf=requestAnimationFrame(loop)
 },status)
 btn('Reset artwork',()=>{img?.close();img=null;custom=null;file.value='';style.selectedIndex=0;draw()})
 onLeave=()=>{alive=false;cancelAnimationFrame(raf);if(rec?.state==='recording')rec.stop();img?.close()}
}
