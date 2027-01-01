'use strict'
window.primePicker=function(options,apply){
 window.activePicker?.close()
 const d=document.createElement('div')
 d.className='pxPicker';d.setAttribute('role','dialog');d.setAttribute('aria-label','Color picker')
 d.innerHTML='<div class="pxHeading"><strong>Color</strong><button aria-label="Close">×</button></div><div class="pxModes"></div><div class="pxGradient"><div class="pxRamp"></div><div class="pxLine"><button title="Add stop">+</button><input aria-label="Stop position" type="number" min="0" max="100"><span>%</span><button title="Remove stop">−</button><button title="Reverse gradient">⇄</button></div><label class="pxAngle">Angle<input type="range" max="360"></label></div><div class="pxSat"><b></b></div><label>Hue<input class="pxHue" type="range" min="0" max="360"></label><label class="pxAlpha">Opacity<input type="range" max="100"><span></span></label><div class="pxLine"><div class="pxSample"></div><input aria-label="Hex color" maxlength="7"><button title="Copy CSS">Copy</button></div><div class="pxRecent"></div><button class="primary">Apply</button>'
 document.body.append(d)
 const q=s=>d.querySelector(s),sat=q('.pxSat'),hue=q('.pxHue'),hex=q('[aria-label="Hex color"]'),angle=q('.pxAngle input'),alpha=q('.pxAlpha input'),ramp=q('.pxRamp'),percent=q('[aria-label="Stop position"]')
 const limit=n=>Math.max(0,Math.min(n,1))
 const stops=options.stops?.length>1?structuredClone(options.stops):[{at:0,color:options.color||'#d4fb51',alpha:1},{at:1,color:options.second||'#aa98ff',alpha:1}]
 let active=stops[0],mode=options.mode||'Solid',s=1,v=1,css,dirty=false,closed=false
 angle.value=options.angle??90
 function result(){
  return {color:stops[0].color,second:stops.at(-1).color,angle:+angle.value,opacity:mode==='Solid'?+alpha.value/100:options.opacity??1,mode,css,active:stops.indexOf(active),stops:structuredClone(stops)}
 }
 function close(save=false){
  if(closed)return
  closed=true
  document.removeEventListener('pointerdown',outside,true)
  document.removeEventListener('keydown',keys,true)
  window.removeEventListener('resize',contain)
  d.remove();window.activePicker=null
  options.finish?.()
  if(save){
   localStorage.pxColors=JSON.stringify([...new Set([active.color,...recent])].slice(0,8))
   apply(result())
  }
 }
 function outside(e){
  if(!d.contains(e.target)&&!e.target.closest('[data-grad]'))close(dirty&&!!options.preview)
 }
 function keys(e){
  if(e.key==='Escape'){e.stopImmediatePropagation();close()}
 }
 function position(x,y){
  d.style.left=Math.max(6,Math.min(innerWidth-d.offsetWidth-6,x))+'px'
  d.style.top=Math.max(6,Math.min(innerHeight-d.offsetHeight-6,y))+'px'
 }
 function contain(){position(d.offsetLeft,d.offsetTop)}
 const head=q('.pxHeading')
 head.onpointerdown=e=>{
  if(e.target.closest('button'))return
  head.setPointerCapture(e.pointerId)
  const dx=e.clientX-d.offsetLeft,dy=e.clientY-d.offsetTop
  head.onpointermove=ev=>{if(head.hasPointerCapture(ev.pointerId))position(ev.clientX-dx,ev.clientY-dy)}
 }
 function sync(change=false){
  const [r,g,b]=active.color.slice(1).match(/../g).map(x=>parseInt(x,16)/255)
  v=Math.max(r,g,b);const diff=v-Math.min(r,g,b)
  s=v?diff/v:0
  hue.value=diff?((v===r?(g-b)/diff:v===g?2+(b-r)/diff:4+(r-g)/diff)*60+360)%360:0
  alpha.value=Math.round((mode==='Solid'?options.opacity??1:active.alpha??1)*100)
  update(false,change)
 }
 function update(convert=true,change=true){
  if(convert){
   const channel=n=>{const k=(n+Number(hue.value)/60)%6;return Math.round(255*v*(1-s*Math.max(0,Math.min(k,4-k,1)))).toString(16).padStart(2,'0')}
   active.color='#'+[5,3,1].map(channel).join('')
  }
  dirty||=change
  hex.value=active.color
  sat.style.setProperty('--h',hue.value);q('b').style.left=s*100+'%';q('b').style.top=(1-v)*100+'%'
  q('.pxAlpha span').textContent=alpha.value+'%'
  const rgba=(color,a)=>color+(a===1?'':Math.round(a*255).toString(16).padStart(2,'0'))
  const list=stops.map(p=>rgba(p.color,p.alpha??1)+' '+Math.round(p.at*100)+'%').join(',')
  css=mode==='Solid'?rgba(active.color,+alpha.value/100):mode==='Linear'?'linear-gradient('+angle.value+'deg,'+list+')':'radial-gradient(circle,'+list+')'
  q('.pxSample').style.background=css
  q('.pxAngle').hidden=mode!=='Linear';q('.pxGradient').hidden=mode==='Solid'
  ramp.style.background='linear-gradient(90deg,'+list+')'
  percent.value=Math.round(active.at*100)
  q('[title="Remove stop"]').disabled=stops.length<=2
  q('[title="Add stop"]').disabled=stops.length>=24
  for(const [i,b] of [...ramp.children].entries()){
   b.style.left=stops[i].at*100+'%';b.style.background=stops[i].color
   b.setAttribute('aria-pressed',stops[i]===active)
  }
  for(const b of q('.pxModes').children)b.setAttribute('aria-pressed',b.textContent===mode)
  contain();options.preview?.(result())
 }
 function move(stop,at){
  stop.at=limit(at);stops.sort((a,b)=>a.at-b.at)
  update(false)
 }
 function redrawStops(){
  ramp.replaceChildren()
  stops.forEach((_,i)=>{
   const b=document.createElement('button');b.title='Stop '+(i+1)
   b.onpointerdown=e=>{
    e.stopPropagation();active=stops[i];sync();b.setPointerCapture(e.pointerId)
    b.onpointermove=ev=>{if(b.hasPointerCapture(ev.pointerId))move(active,(ev.clientX-ramp.getBoundingClientRect().left)/ramp.clientWidth)}
   }
   b.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){active=stops[i];sync()}}
   ramp.append(b)
  })
 }
 function add(at){
  if(stops.length>=24)return
  if(at==null){
   const gaps=stops.slice(1).map((p,i)=>p.at-stops[i].at)
   const i=gaps.indexOf(Math.max(...gaps));at=(stops[i].at+stops[i+1].at)/2
  }
  const left=stops.findLast(p=>p.at<=at)||stops[0],right=stops.find(p=>p.at>=at)||stops.at(-1)
  const t=limit((at-left.at)/(right.at-left.at||1))
  const mix=(a,b)=>a+(b-a)*t
  const color='#'+[1,3,5].map(i=>{
   const channel=p=>parseInt(p.color.slice(i,i+2),16)
   return Math.round(mix(channel(left),channel(right))).toString(16).padStart(2,'0')
  }).join('')
  active={at:limit(at),color,alpha:mix(left.alpha,right.alpha)}
  stops.push(active);stops.sort((a,b)=>a.at-b.at);redrawStops();sync(true)
 }
 q('[title="Add stop"]').onclick=()=>add()
 ramp.onpointerdown=e=>add((e.clientX-ramp.getBoundingClientRect().left)/ramp.clientWidth)
 q('[title="Remove stop"]').onclick=()=>{if(stops.length>2){stops.splice(stops.indexOf(active),1);active=stops[0];redrawStops();sync(true)}}
 q('[title="Reverse gradient"]').onclick=()=>{stops.reverse();for(const p of stops)p.at=1-p.at;update(false)}
 percent.onchange=()=>move(active,+percent.value/100)
 if(options.gradients)for(const m of ['Solid','Linear','Radial']){
  const b=document.createElement('button');b.textContent=m;b.onclick=()=>{mode=m;active=stops[0];sync(true)};q('.pxModes').append(b)
 }
 q('.pxAlpha').hidden=options.alpha===false
 const pick=e=>{const r=sat.getBoundingClientRect();s=limit((e.clientX-r.x)/r.width);v=limit(1-(e.clientY-r.y)/r.height);update()}
 sat.onpointerdown=e=>{sat.setPointerCapture(e.pointerId);pick(e)}
 sat.onpointermove=e=>{if(sat.hasPointerCapture(e.pointerId))pick(e)}
 hue.oninput=()=>update()
 angle.oninput=()=>{options.rotate?.(+angle.value);update(false)}
 alpha.oninput=()=>{if(mode==='Solid')options.opacity=+alpha.value/100;else active.alpha=+alpha.value/100;update(false)}
 hex.oninput=()=>{if(/^#?[a-f0-9]{6}$/i.test(hex.value)){active.color='#'+hex.value.slice(-6);sync(true)}}
 q('[title="Copy CSS"]').onclick=async e=>{await navigator.clipboard.writeText(css);e.target.textContent='Copied'}
 const recent=JSON.parse(localStorage.pxColors||'[]')
 for(const c of [...new Set([...recent,'#d4fb51','#ffe483','#ffac98','#bda9ff','#94dcff','#8ce4bf','#fafaf5','#292c2a'])].slice(0,8)){
  const b=document.createElement('button');b.title=c;b.style.background=c;b.onclick=()=>{active.color=c;sync(true)};q('.pxRecent').append(b)
 }
 q('.primary').hidden=!!options.preview
 q('.primary').textContent=options.label||'Apply'
 q('.primary').onclick=()=>close(true)
 if(window.EyeDropper){
  const b=document.createElement('button');b.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m14 6 4-4a3 3 0 0 1 4 4l-4 4m-7-5 8 8m-6-6L3 17l-1 5 5-1 10-10"/></svg>Sample'
  b.onclick=async()=>{try{const c=await new EyeDropper().open();active.color=c.sRGBHex;sync(true)}catch{}}
  q('.pxHeading strong').after(b)
 }
 q('.pxHeading button:last-child').onclick=()=>close(!!options.preview&&dirty)
 document.addEventListener('pointerdown',outside,true)
 document.addEventListener('keydown',keys,true)
 window.addEventListener('resize',contain)
 window.activePicker={close,add,select(i){active=stops[i];sync()},move(at){move(active,at)},changeAngle(n){angle.value=n;update(false)}}
 redrawStops();sync()
 const r=options.anchor?.getBoundingClientRect()
 if(options.preview&&innerWidth<=680){
  d.classList.add('compactPicker')
  position((innerWidth-d.offsetWidth)/2,innerHeight-d.offsetHeight-8)
  return
 }
 position(r&&r.left>d.offsetWidth+24?r.left-d.offsetWidth-14:innerWidth-d.offsetWidth-18,r?r.top:80)
}

for(const input of document.querySelectorAll('#pens input[type=color],.boardTools input[type=color]')){
 const b=document.createElement('button')
 b.className='pxInk';b.title=input.getAttribute('aria-label')||'Ink color';b.style.setProperty('--inkColor',input.value)
 input.hidden=true;input.after(b)
 b.onclick=()=>primePicker({anchor:b,color:input.value,alpha:false},p=>{input.value=p.color;b.style.setProperty('--inkColor',p.color);input.dispatchEvent(new Event('input',{bubbles:true}))})
}
