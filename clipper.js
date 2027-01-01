'use strict'
const $=s=>document.querySelector(s),ui={},source=$('body>video'),cv=$('canvas'),ctx=cv.getContext('2d'),modal=$('dialog')
document.body.classList.toggle('light',JSON.parse(localStorage.primex||'{}').dark===false)
const ac=new AudioContext(),gain=ac.createGain(),mix=ac.createMediaStreamDestination()
ac.createMediaElementSource(source).connect(gain);gain.connect(ac.destination);gain.connect(mix)
let savedUrls=[],t=0,duration=0,rec,clip,segments=[],file
function el(tag,p,text=''){const n=document.createElement(tag);n.textContent=text;p.append(n);return n}
function row(p){const n=el('div',p);n.className='row';return n}
function btn(p,title,ico,fn,show=false){
 const b=el('button',p);b.title=title;b.setAttribute('aria-label',title)
 if(icons[ico])b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">'+icons[ico]+'</svg>'
 if(!icons[ico]||show)el('span',b,title)
 b.onclick=fn;return b
}
function dialog(title){modal.replaceChildren();const r=row(modal);el('h2',r,title);btn(r,'Close','x',()=>modal.close())}
const stamp=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
function update(){
 const {ratio,fit,mode,seconds,skip,ranges}=ui
 const [w,h]=ratio.value==='Original'?[source.videoWidth,source.videoHeight]:ratio.value.split(':').map(Number)
 cv.width=w;cv.height=h
 for(const [k,v] of Object.entries({focus:'Fill crop',dim:'Blur',blur:'Blur',bg:'Pad'}))ui[k].parentElement.hidden=fit.value!==v
 segments=[]
 if(mode.value==='Split'){
 const step=Number(seconds.value)
 if(step>0)for(let i=0;i<duration&&segments.length<1000;i+=step){
 if(i&&skip.checked&&duration-i<2)break
 segments.push([i,Math.min(duration,i+step)])
 }
 }else if(!ranges.hidden){
 for(const r of ranges.children){
 segments.push([...r.querySelectorAll('input')].map(n=>+n.value))
 if(mode.value==='Trim')break
 }
 }else segments.push([0,duration])
 $('#ticks').replaceChildren()
 segments.forEach(([a,b],i)=>{
 const n=el('i',$('#ticks'),String(i+1));n.style.left=a/duration*100+'%';n.style.width=(b-a)/duration*100+'%'
 })
 source.playbackRate=+ui.speed.value
 draw()
}
function draw(){
 if(source.readyState<2)return
 const W=cv.width,H=cv.height,w=source.videoWidth,h=source.videoHeight
 const fit=ui.fit.value,k=Math.max(W/w,H/h),f=fit==='Fill crop'?k:Math.min(W/w,H/h)
 ctx.fillStyle=ui.bg.value;ctx.fillRect(0,0,W,H)
 if(fit==='Blur'){
 ctx.save();ctx.filter='blur('+ui.blur.value+'px) brightness('+(100-ui.dim.value)+'%)'
 ctx.drawImage(source,(W-w*k)/2,(H-h*k)/2,w*k,h*k);ctx.restore()
 }
 const pos=fit==='Fill crop'?ui.focus.value/100:.5
 if(fit==='Stretch')ctx.drawImage(source,0,0,W,H)
 else ctx.drawImage(source,(W-w*f)*pos,(H-h*f)*pos,w*f,h*f)
 const index=segments.findIndex(([a,b])=>t>=a&&t<b),title=ui.caption.value.trim()
 if(clip?.title)paintTitle(clip)
 else if(title)paintTitle({title:title+(ui.parts.checked?' (Part '+Math.max(1,index+1)+')':''),size:Math.max(1,+ui.size.value),width:Math.max(1,+ui.width.value)})
 const [a,b]=clip?[clip.start,clip.end]:segments[index]||[0,duration]
 gain.gain.value=ui.audio.value==='Mute'?0:ui.audio.value==='Fade'?Math.max(0,Math.min(1,(t-a)*2,(b-t)*2)):1
 $('#scrub').value=t;$('output').textContent=stamp(t)+' / '+stamp(duration)
}
function pause(){source.pause();$('#play').textContent='▶';$('#play').ariaLabel='Play'}
function seek(pos){pause();source.currentTime=t=Math.max(0,Math.min(duration,pos));draw()}
function toggle(){
 if(!source.paused)return pause()
 ac.resume();source.play().catch(()=>{if(rec?.state==='recording')rec.stop();pxToast('Playback interrupted')})
 $('#play').textContent='Ⅱ';$('#play').ariaLabel='Pause'
}
function tick(){
 if(!source.paused||rec?.state==='recording'){
 t=source.currentTime;draw()
 if(clip){
 $('#progress').value=(t-clip.start)/(clip.end-clip.start)
 if(t>=clip.end||source.ended){pause();if(rec?.state==='recording')rec.stop()}
 }
 }
 requestAnimationFrame(tick)
}
function load(f){
 if(!f||modal.open)return
 pause();file=f;URL.revokeObjectURL(source.src);source.src=URL.createObjectURL(f)
}
source.onerror=()=>{pause();$('main').hidden=true;$('#landing').hidden=false;pxToast('Choose a browser-playable video')}
source.onloadeddata=async()=>{ if(source.duration===Infinity){source.currentTime=1e9;await new Promise(ok=>source.addEventListener("seeked",ok,{once:true}));source.currentTime=0}
 if(!source.videoWidth||!Number.isFinite(source.duration))return source.onerror()
 duration=source.duration;t=0;$('#scrub').max=duration
 $('#filename').textContent=file.name;$('#swap').textContent='Replace';$('#landing').hidden=true;$('main').hidden=$('#swap').hidden=false
 for(const id of ['split','frame','export','submit'])$('#'+id).replaceChildren()
 clipsMenu();update()
}
source.onseeked=draw;source.onended=pause
$('#open').onclick=$('#swap').onclick=()=>$('#file').click()
$('#file').onchange=e=>{load(e.target.files[0]);e.target.value=''}
document.ondragover=e=>e.preventDefault()
document.ondrop=e=>{e.preventDefault();load(e.dataTransfer.files[0])}
$('#results').onclick=()=>{pause();modal.showModal()}
$('#options').oninput=$('#options').onchange=update
$('#play').onclick=toggle;$('#back').onclick=()=>seek(t-5);$('#next').onclick=()=>seek(t+5)
$('#scrub').oninput=e=>seek(+e.target.value)
$('#ticks').onclick=e=>seek((e.clientX-e.currentTarget.getBoundingClientRect().left)/e.currentTarget.clientWidth*duration)
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('#studio').requestFullscreen?.()
document.querySelectorAll('nav button').forEach((b,i)=>b.onclick=()=>{
 document.querySelectorAll('nav button').forEach(n=>n.classList.toggle('active',b===n))
 ;[...$('#options').children].forEach((n,j)=>n.hidden=i!==j)
 $('#options').scrollTop=0
})
cv.onpointerdown=e=>cv.setPointerCapture(e.pointerId)
cv.onpointermove=e=>{
 if(!cv.hasPointerCapture(e.pointerId)||ui.fit.value!=='Fill crop')return
 ui.focus.value=+ui.focus.value+(source.videoWidth/source.videoHeight>cv.width/cv.height?e.movementX:e.movementY)*-.35;draw()
}
document.onkeydown=e=>{
 if(modal.open||!duration||e.target.matches('input,button,select'))return
 if(e.code==='Space'){e.preventDefault();toggle()}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight')seek(t+(e.key==='ArrowLeft'?-5:5))
}
tick()
