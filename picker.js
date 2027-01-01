'use strict'
window.primePicker=function(options,apply){
 const d=document.createElement('dialog')
 d.className='pxPicker'
 d.innerHTML='<div class="pxHeading"><strong>Color</strong><button aria-label="Close">×</button></div><div class="pxModes"></div><div class="pxStops"></div><div class="pxSat"><b></b></div><label>Hue<input class="pxHue" type="range" min="0" max="360"></label><label class="pxAngle">Angle<input type="range" max="360"></label><label class="pxAlpha">Opacity<input type="range" max="100"><span></span></label><div class="pxLine"><div class="pxSample"></div><input aria-label="Hex color" maxlength="7"><button title="Copy CSS">Copy</button></div><div class="pxRecent"></div><button class="primary">Apply</button>'
 document.body.append(d)
 const q=s=>d.querySelector(s),sat=q('.pxSat'),hue=q('.pxHue'),hex=q('.pxLine input'),angle=q('.pxAngle input'),alpha=q('.pxAlpha input')
 let colors=[options.color||'#d4fb51',options.second||'#aa98ff'],index=0,mode=options.mode||'Solid',s=1,v=1,css
 angle.value=options.angle??90;alpha.value=Math.round((options.opacity??1)*100)
 function sync(){
  const [r,g,b]=colors[index].slice(1).match(/../g).map(x=>parseInt(x,16)/255)
  v=Math.max(r,g,b);const diff=v-Math.min(r,g,b)
  s=v?diff/v:0
  hue.value=diff?((v===r?(g-b)/diff:v===g?2+(b-r)/diff:4+(r-g)/diff)*60+360)%360:0
  update(false)
 }
 function update(convert=true){
  if(convert){
   const channel=n=>{const k=(n+Number(hue.value)/60)%6;return Math.round(255*v*(1-s*Math.max(0,Math.min(k,4-k,1)))).toString(16).padStart(2,'0')}
   colors[index]='#'+[5,3,1].map(channel).join('')
  }
  hex.value=colors[index]
  sat.style.setProperty('--h',hue.value);q('b').style.left=s*100+'%';q('b').style.top=(1-v)*100+'%'
  q('.pxAlpha span').textContent=alpha.value+'%'
  const pair=colors.map(c=>c+(alpha.value==100?'':Math.round(alpha.value*2.55).toString(16).padStart(2,'0')))
  css=mode==='Solid'?pair[0]:mode==='Linear'?'linear-gradient('+angle.value+'deg,'+pair.join(',')+')':'radial-gradient(circle,'+pair.join(',')+')'
  q('.pxSample').style.background=css
  q('.pxAngle').hidden=mode!=='Linear';q('.pxStops').hidden=mode==='Solid'
  for(const [i,b] of [...q('.pxStops').children].entries()){b.style.background=colors[i];b.setAttribute('aria-pressed',i===index)}
  for(const b of q('.pxModes').children)b.setAttribute('aria-pressed',b.textContent===mode)
 }
 if(options.gradients)for(const m of ['Solid','Linear','Radial']){
  const b=document.createElement('button');b.textContent=m;b.onclick=()=>{mode=m;index=0;sync()};q('.pxModes').append(b)
 }
 for(const i of [0,1]){
  const b=document.createElement('button');b.title='Stop '+(i+1);b.onclick=()=>{index=i;sync()};q('.pxStops').append(b)
 }
 q('.pxAlpha').hidden=options.alpha===false
 const pick=e=>{const r=sat.getBoundingClientRect();s=Math.min(1,Math.max(0,(e.clientX-r.x)/r.width));v=Math.min(1,Math.max(0,1-(e.clientY-r.y)/r.height));update()}
 sat.onpointerdown=e=>{sat.setPointerCapture(e.pointerId);pick(e)}
 sat.onpointermove=e=>{if(sat.hasPointerCapture(e.pointerId))pick(e)}
 hue.oninput=()=>update();angle.oninput=alpha.oninput=()=>update(false)
 hex.oninput=()=>{if(/^#?[a-f0-9]{6}$/i.test(hex.value)){colors[index]='#'+hex.value.slice(-6);sync()}}
 q('.pxLine button').onclick=async e=>{await navigator.clipboard.writeText(css);e.target.textContent='Copied'}
 const recent=JSON.parse(localStorage.pxColors||'[]')
 for(const c of [...new Set([...recent,'#d4fb51','#ffe483','#ffac98','#bda9ff','#94dcff','#8ce4bf','#fafaf5','#292c2a'])].slice(0,8)){
  const b=document.createElement('button');b.title=c;b.style.background=c;b.onclick=()=>{colors[index]=c;sync()};q('.pxRecent').append(b)
 }
 q('.primary').textContent=options.label||'Apply'
 q('.primary').onclick=()=>{
  localStorage.pxColors=JSON.stringify([...new Set([...colors.slice(0,mode==='Solid'?1:2),...recent])].slice(0,6))
  d.close();apply({color:colors[0],second:colors[1],angle:+angle.value,opacity:+alpha.value/100,mode,css})
 }
 if(window.EyeDropper){
  const b=document.createElement('button');b.textContent='Sample'
  b.onclick=async()=>{try{const c=await new EyeDropper().open();colors[index]=c.sRGBHex;sync()}catch{}}
  q('.pxHeading strong').after(b)
 }
 q('.pxHeading button:last-child').onclick=()=>d.close()
 d.onclick=e=>{if(e.target===d)d.close()}
 d.onclose=()=>d.remove()
 sync();d.showModal()
}
for(const input of document.querySelectorAll('#pens input[type=color],.boardTools input[type=color]')){
 const b=document.createElement('button')
 b.className='pxInk';b.title=input.getAttribute('aria-label')||'Ink color';b.style.setProperty('--inkColor',input.value)
 input.hidden=true;input.after(b)
 b.onclick=()=>primePicker({color:input.value,alpha:false},p=>{input.value=p.color;b.style.setProperty('--inkColor',p.color);input.dispatchEvent(new Event('input',{bubbles:true}))})
}
