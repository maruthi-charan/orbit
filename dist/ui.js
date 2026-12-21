const $=id=>document.getElementById(id)
const paths={chat:'M4 4h16v13H9l-5 4z',plus:'M12 4v16M4 12h16',note:'M5 3h14v14l-4 4H5z M8 8h8M8 12h6M14 21v-5h5',menu:'M3 5h18v14H3z M10 5v14',up:'M12 20V4m-7 7 7-7 7 7',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',gear:'M4 7h16M4 17h16M9 4v6M15 14v6',share:'M9 13l6-3M9 14l6 4M7 10a3 3 0 1 0 .01 6A3 3 0 0 0 7 10M18 4a3 3 0 1 0 .01 6A3 3 0 0 0 18 4M18 15a3 3 0 1 0 .01 6A3 3 0 0 0 18 15',clip:'M9 13l6-6a2 2 0 0 1 3 3l-8 8a4 4 0 0 1-6-6l9-9a6 6 0 0 1 8 8L11 21',spark:'M10 4Q10 13 2 13Q10 13 10 22Q10 13 18 13Q10 13 10 4M19 2v6m-3-3h6',mic:'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3',brief:'M3 7h18v13H3zM9 7V4h6v3M3 12h18M12 11v3',play:'M3 6h18v12H3zM10 9l5 3-5 3z',music:'M9 18V6l11-2v12M9 18a3 3 0 1 0-6 0 3 3 0 0 0 6 0M20 16a3 3 0 1 0-6 0 3 3 0 0 0 6 0',x:'M6 6l12 12M6 18L18 6'}
function icon(el,k){el.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'+el.textContent}
document.querySelectorAll('[data-icon]').forEach(el=>icon(el,el.dataset.icon))

// A unit sphere and satellites in camera space. Project onto the 2D canvas
// so the animation works without a WebGL driver or an external renderer.
;(() => {
 const view=document.querySelector('canvas'), pen=view.getContext('2d')
 if(!pen)return
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const mobile=matchMedia('(max-width:800px)')
 const {sin,cos,PI}=Math, tau=PI*2
 let px=0,py=0,yaw=0,pitch=0,time=0,last=0,frame=0,inside=true,boost=0
 const dots=Array.from({length:112},(_,i)=>({
   a:i*2.399963,r:1.25+.84*(i*17%47)/47,h:1-2*i/111
 }))
 function circle(x,y,r,style){
   pen.fillStyle=style;pen.beginPath();pen.arc(x,y,r,0,tau);pen.fill()
 }
 function glow(x,y,r,color){
   let g=pen.createRadialGradient(x,y,0,x,y,r)
   g.addColorStop(0,color);g.addColorStop(1,'transparent');circle(x,y,r,g)
 }
 function draw(){
   const t=time, tilt=-.33+.09*sin(t*.52)+pitch*.52
   const ct=cos(tilt),st=sin(tilt),u=yaw+.12*sin(t*.7),cu=cos(u),su=sin(u)
   const size=139+3*sin(t*1.45)+boost*5
   pen.setTransform(1,0,0,1,420,242)
   pen.clearRect(-420,-242,840,490)
   glow(0,0,243,'#714adf99')
   function project(x,y,z){
     const X=x*cu+z*su,Z=z*cu-x*su,k=5.8/(5.8-Z)*size
     return [(X*ct-y*st)*k,(X*st+y*ct)*k,Z]
   }
   for(const {a,r,h} of dots){
     const b=a+t*.08,s=r*Math.sqrt(1-h*h)
     const [x,y,z]=project(s*cos(b),h*r*.61,s*sin(b))
     circle(x,y,1.2+z*.4,'rgba(161,178,255,'+(.32+.18*sin(a+t))+')')
   }
   // Draw each ring in two passes for proper occlusion by the sphere.
   function rings(front){
     for(let i=0;i<2;i++){
       const radius=1.84+i*.23,inc=.23+.08*sin(t*.52+i)-i*.32+pitch*.19
       const angle=t*(i?-.54:.79)+i*2.9
       const orbit=a=>project(radius*cos(a),radius*sin(a)*sin(inc),radius*sin(a)*cos(inc))
       const color=i?'#ba94ff':'#78edff'
       let prev=false
       pen.beginPath()
       for(let n=0;n<=180;n++){
         let [x,y,z]=orbit(n*tau/180)
         if((z>=0)!==front){prev=false;continue}
         if(prev)pen.lineTo(x,y);else pen.moveTo(x,y)
         prev=true
       }
       pen.lineWidth=1.4;pen.strokeStyle=color+(front?'90':'48');pen.stroke()
       for(let j=26;j>=0;j--){
         let [x,y,z]=orbit(angle-(i?-1:1)*j*.009)
         if((z>=0)!==front)continue
         if(!j)glow(x,y,24,color)
         pen.globalAlpha=1-j/27
         circle(x,y,j?2.1:5+z*.65,j?color:'#ffffff')
       }
       pen.globalAlpha=1
     }
   }
   rings(false)
   const R=size*1.015
   let core=pen.createRadialGradient(0,0,0,0,0,R)
   ;['#171032','#17183f','#212065','#5531af','#af9bff'].forEach((c,i)=>core.addColorStop([0,.51,.85,.975,1][i],c))
   circle(0,0,R,core)
   pen.globalCompositeOperation='lighter'
   glow(-60,-68,110,'#2364bb88');glow(72,65,100,'#981ce866')
   const rows=mobile.matches?46:66,cols=mobile.matches?86:122
   const ax=.25+.24*cos(t*.64)+pitch,ca=cos(ax),sa=sin(ax)
   for(let j=1;j<rows;j++){
     let lat=PI*(j/rows-.5),cl=cos(lat)
     let gradient=pen.createLinearGradient(-140,-95,135,88)
     gradient.addColorStop(0,'#45eaff');gradient.addColorStop(.5,'#6766ff');gradient.addColorStop(1,'#ed72ff')
     pen.beginPath()
     for(let i=0;i<=cols;i++){
       let a=i*tau/cols+t*.29
       let wave=sin(a*3+t*.75+lat*4)+.47*sin(5*a-lat*5-t)
       let b=lat+cl*.16*wave,r=.975+.049*wave*cl
       let x=r*cos(b)*cos(a),y=r*sin(b),z=r*cos(b)*sin(a)
       let [X,Y,Z]=project(x,y*ca-z*sa,y*sa+z*ca)
       if(Z<-.08){pen.moveTo(X,Y);continue}
       pen.lineTo(X,Y)
       if(i%3===0){pen.lineTo(X+.7,Y+1.6);pen.moveTo(X,Y)}
     }
     pen.strokeStyle=gradient;pen.globalAlpha=.55+.24*sin(lat*9+t);pen.lineWidth=1.45;pen.stroke();pen.globalAlpha=1
   }
   pen.globalCompositeOperation='source-over'
   rings(true)
 }
 function tick(now){
   const dt=Math.min(64,now-last)
   if(dt>=(mobile.matches?32:22)){
     last=now;time+=dt*.001*(1+boost*2);boost*=Math.exp(-dt*.002)
     yaw+=(px-yaw)*.1;pitch+=(py-pitch)*.1;draw()
   }
   frame=requestAnimationFrame(tick)
 }
 function refresh(){
   cancelAnimationFrame(frame)
   if(!inside||document.hidden||document.body.classList.contains('conversation'))return
   draw();last=performance.now()
   if(!reduced.matches)frame=requestAnimationFrame(tick)
 }
 view.addEventListener('pointermove',e=>{
   const rect=view.getBoundingClientRect()
   px=(.5-(e.clientX-rect.left)/rect.width)*1.1
   py=((e.clientY-rect.top)/rect.height-.5)*.68
 })
 view.addEventListener('pointerleave',()=>{px=py=0})
 view.addEventListener('pointerdown',()=>{boost=1.5})
 document.addEventListener('visibilitychange',refresh)
 reduced.addEventListener('change',refresh)
 new MutationObserver(refresh).observe(document.body,{attributes:true,attributeFilter:['class']})
 new IntersectionObserver(([entry])=>{inside=entry.isIntersecting;refresh()}).observe(view)
 refresh()
})()
