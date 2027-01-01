'use strict'
const $=s=>document.querySelector(s),cv=$('canvas'),ctx=cv.getContext('2d'),panel=$('#properties'),modal=$('dialog')
const el=(tag,parent,txt='')=>{const n=document.createElement(tag);n.textContent=txt;parent.append(n);return n}
document.body.classList.toggle('light',JSON.parse(localStorage.primex||'{}').dark===false)
function btn(p,title,ico,fn,show=false){
 const n=el('button',p)
 n.title=title;n.setAttribute('aria-label',title)
 if(ico)n.innerHTML='<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round">'+icons[ico]+'</svg>'
 if(show||!ico)el('span',n,title)
 else n.className='icon'
 n.onclick=fn;return n
}
const row=p=>{const n=el('div',p);n.className='row';return n}
let clip=null
let project={ratio:'9:16',fit:'Fill',bg:'#000000',items:[]},selected,t=0,duration=0,playing=false,origin,rec,pick=false,drag,overlay=false
const media=new Map(),undo=[],redo=[],ac=new AudioContext(),mix=ac.createMediaStreamDestination()
const current=()=>project.items.find(a=>a.id===selected),snapshot=()=>structuredClone(project)
function remember(){undo.push(snapshot());if(undo.length>50)undo.shift();redo.length=0}
function restore(from,to){if(!from.length)return;pause();to.push(snapshot());project=from.pop();refresh()}
function change(fn){pause();remember();fn();refresh()}
const hide=()=>document.querySelectorAll('aside').forEach(n=>n.classList.remove('open'))
function sheet(n){let open=n.classList.contains('open');hide();if(!open)n.classList.add('open')}
function choose(id){selected=id;pick=false;refresh()}
function browse(layer){overlay=layer;$('#files').click()}
const uid=()=>crypto.randomUUID()
function item(type,name,base=false){
 return {id:uid(),name,type,base,start:t,offset:0,len:5,x:50,y:50,scale:base?100:46,angle:0,opacity:100,radius:0,volume:100,fadeIn:0,fadeOut:0,erase:'Off',color:'#00ff00',tolerance:24,softness:8,seeds:[],muted:type==='video'&&!base}
}
async function load(a,file){
 const image=a.type==='image',node=document.createElement(image?'img':a.type)
 node.playsInline=true;node.preload='auto'
 const url=URL.createObjectURL(file)
 try{
 await new Promise((ok,no)=>{node[image?'onload':'onloadeddata']=ok;node.onerror=no;node.src=url})
 if(!image&&!Number.isFinite(node.duration)){node.currentTime=1e9;await new Promise(ok=>{node.onseeked=ok;setTimeout(ok,1500)});node.currentTime=0}
 if(!image&&!Number.isFinite(node.duration))throw Error()
 const entry={file,node,url}
 if(!image){
 const gain=ac.createGain();ac.createMediaElementSource(node).connect(gain);gain.connect(ac.destination);gain.connect(mix);entry.gain=gain
 }
 if(!image)node.onseeked=()=>{if(!playing)draw()}
 media.set(a.id,entry)
 if(a.type==='audio'&&file.size<40000000)makeWave(entry)
 }catch(e){URL.revokeObjectURL(url);throw e}
}
async function makeWave(m){
 try{
 const decoded=await ac.decodeAudioData(await m.file.arrayBuffer()),samples=decoded.getChannelData(0)
 const peaks=new Float32Array(900)
 for(let i=0;i<samples.length;i+=Math.max(1,Math.floor(samples.length/200000))){
 const j=Math.floor(i*peaks.length/samples.length)
 peaks[j]=Math.max(peaks[j],Math.abs(samples[i]))
 }
 m.peaks=peaks
 if(m.committed)refreshWave()
 }catch{}
}
function refreshWave(){
 for(const block of document.querySelectorAll('[data-wave]')){
 const a=project.items.find(x=>x.id===block.dataset.wave),m=media.get(a?.id)
 if(!m?.peaks)continue
 const c=block.querySelector('canvas')||el('canvas',block)
 c.width=720;c.height=32
 const g=c.getContext('2d'),factor=28/Math.max(.01,...m.peaks)
 g.fillStyle='#174239'
 for(let i=0;i<720;i+=3){
 const height=factor*m.peaks[Math.floor((a.offset+i/720*a.len)/m.node.duration*m.peaks.length)]
 g.fillRect(i,16-height/2,2,height)
 }
 }
}
async function add(files,layer){
 pause();hide()
 const batch=[]
 for(const file of files){
 const type=file.type.split('/')[0]
 if(!['image','audio','video'].includes(type)){pxToast('Unsupported format');continue}
 const a=item(type,file.name,!layer&&type!=='audio')
 try{await load(a,file);if(type!=='image')a.len=media.get(a.id).node.duration;batch.push(a)}
 catch{pxToast('Cannot open '+file.name)}
 }
 if(batch.length)change(()=>{project.items.push(...batch);selected=batch.at(-1).id;t=batch.at(-1).start})
 if(batch.at(-1)?.base)seek(batch.at(-1).start)
}
$('#files').onchange=e=>{add([...e.target.files],overlay);e.target.value=''}
document.ondragover=e=>e.preventDefault()
document.ondrop=e=>{e.preventDefault();if(!modal.open)add(e.dataTransfer.files,false)}
$('#import').onclick=()=>browse(false)
for(let i=0;i<39;i++){const b=el('i',$('#wave'));b.style.height=10+Math.sin(Math.PI*i/38)*(45+40*Math.sin(i*1.3))+'%';b.style.animationDelay=-i*.12+'s'}
const library=$('#library')
for(const [name,icon,fn] of [['Media','upload',()=>browse(false)],['Overlay','layers',()=>browse(true)],['Audio','audio-lines',()=>{$('#files').accept='audio/*';browse(true);$('#files').accept='video/*,audio/*,image/*'}],['Text','type',()=>{
 change(()=>{const a={...item('text','Title'),len:duration>t?duration-t:5,text:'Your story',font:'Bold',align:'Center',style:'Dark pill',ink:'#ffffff',size:7,scale:100};project.items.push(a);selected=a.id})
 hide();panel.classList.add('open');panel.querySelector('textarea').select()
} ]])btn($('#add'),name,icon,fn,true)
function historyButtons(p){btn(p,'Undo','undo-2',()=>restore(undo,redo));btn(p,'Redo','redo-2',()=>restore(redo,undo))}
historyButtons($('#history'))
btn($('#actions'),'Presets','archive',presets)
btn($('#actions'),'Canvas','settings',()=>{choose(null);hide();panel.classList.add('open')})
btn($('#actions'),'Export',null,exportMenu).className='primary'
const bar=$('#transport')
btn(bar,'Media and layers','plus',()=>sheet(library)).classList.add('mobile')
btn(bar,'−5 s',null,()=>seek(t-5)).classList.add('jump')
btn(bar,'Beginning','history',()=>seek(0))
const play=btn(bar,'Play','play',toggle)
btn(bar,'+5 s',null,()=>seek(t+5)).classList.add('jump')
const time=el('span',bar);time.id='time'
btn(bar,'Split','wrap-text',()=>copy(true),true)
btn(bar,'Inspector','sliders-horizontal',()=>sheet(panel)).classList.add('mobile')
$('#seek').oninput=e=>seek(+e.target.value)
function timing(){
 let end=0;duration=0
 for(const a of project.items){if(a.base){a.start=end;end+=a.len}duration=Math.max(duration,a.start+a.len)}
 t=Math.min(t,duration);$('#seek').max=duration
}
function refresh(rebuild=true){
 const retained=new Set([project,...undo,...redo].flatMap(p=>p.items.map(a=>a.id)))
 for(const [id,m] of media)if(!retained.has(id)&&m.committed){
 m.gain?.disconnect();m.node.onseeked=null;URL.revokeObjectURL(m.url);media.delete(id)
 }
 for(const a of project.items)if(media.has(a.id))media.get(a.id).committed=true
 timing();pick=false
 const source=media.get(project.items.find(a=>a.base&&a.type!=='audio')?.id)?.node
 const [w,h]=project.ratio==='Original'?[source?.videoWidth||source?.naturalWidth||16,source?.videoHeight||source?.naturalHeight||9]:project.ratio.split(':').map(Number)
 cv.width=project.ratio==="Original"?w:w>h?1920:1080
 cv.height=Math.round(cv.width*h/w);cv.style.setProperty('--ratio',w/h)
 cv.hidden=!duration;$('#welcome').hidden=!!duration
 const list=$('#layers'),tracks=$('#tracks');list.replaceChildren();tracks.replaceChildren()
 const main=el('div',tracks);main.className='lane'
 for(const a of project.items){
 const focus=()=>{seek(a.start);choose(a.id);hide()}
 const n=btn(list,a.name,a.type==='text'?'type':a.type==='audio'?'audio-lines':a.base?'video':'layers',focus,true)
 if(a.id===selected)n.className='active'
 const lane=a.base?main:el('div',tracks);lane.className='lane'
 const block=btn(lane,a.name,null,focus)
 block.style.left=100*a.start/duration+'%';block.style.width=100*a.len/duration+'%'
 if(a.type==='audio')block.dataset.wave=a.id
 block.className=(a.base?'base':a.type)+(a.id===selected?' chosen':'')
 }
 refreshWave()
 main.hidden=!main.children.length
 const needle=el('div',tracks);needle.id='needle';needle.style.height=tracks.scrollHeight+'px'
 if(rebuild)inspect();draw()
}
async function copy(split){
 const a=current();if(!a)return pxToast('Select a clip first')
 const pos=t-a.start
 if(split&&(pos<.05||pos>a.len-.05))return pxToast('Place the playhead inside this clip')
 pause()
 const b={...structuredClone(a),id:uid()}
 if(a.type!=='text')await load(b,media.get(a.id).file)
 change(()=>{
 if(split){b.start=t;b.offset+=pos;b.len-=pos;a.len=pos}
 else if(!a.base)b.x+=4
 project.items.splice(project.items.indexOf(a)+1,0,b);selected=b.id
 })
}

function inspect(){
 panel.replaceChildren()
 const a=current(),title=s=>el('h2',panel,s)
 function field(p,obj,k,label,options,min,max,step=.1){
 const wrap=el('label',p,label),select=Array.isArray(options)
 const n=el(select?'select':options==='textarea'?'textarea':'input',wrap)
 if(select)for(const v of options)el('option',n,v)
 else if(options!=='textarea')n.type=options||'number'
 n.value=obj[k]
 if(min!=null){n.min=min;n.max=max;n.step=step}
 let dirty=false
 n.oninput=()=>{
 if(n.value===''&&n.type==='number')return
 if(!dirty){remember();dirty=true}
 pause()
 obj[k]=min==null?n.value:Math.min(max,Math.max(min,+n.value))
 if(k==='text')obj.name=obj.text.slice(0,28)||'Title'
 if(k==='offset')a.len=Math.min(a.len,media.get(a.id).node.duration-a.offset)
 timing();draw()
 }
 n.onchange=()=>{dirty=false;refresh(select||k==="offset")}
 }
 const toggleField=(p,k,label)=>btn(p,label,null,()=>change(()=>a[k]=!a[k])).classList.toggle('active',!!a[k])
 if(a){
 title(a.base?'Main clip':a.type==='text'?'Text':a.type==='audio'?'Audio':'Overlay')
 let r=row(panel)
 for(const dir of [-1,1])btn(r,dir===1?'Move later / forward':'Move earlier / back',dir===1?'chevron-up':'chevron-down',()=>change(()=>{
 const list=project.items,group=list.filter(x=>x.base===a.base),b=group[group.indexOf(a)+dir]
 if(b){const i=list.indexOf(a),j=list.indexOf(b);list[i]=b;list[j]=a;timing();t=a.start}
 }))
 btn(r,'Duplicate','copy',()=>copy(false));btn(r,'Delete','trash-2',()=>change(()=>project.items.splice(project.items.indexOf(a),1)))
 if(a.type==='text'){
 field(panel,a,'text','Caption','textarea')
 r=row(panel);field(r,a,'font','Font',['Clean','Bold','Editorial','Mono']);field(r,a,'align','Align',['Left','Center','Right'])
 field(panel,a,'style','Background',['Plain','Dark pill','Light pill','Blue pill','Outline'])
 r=row(panel);field(r,a,'ink','Color','color');field(r,a,'size','Size %',null,1,60)
 }
 const node=media.get(a.id)?.node
 title('Timing · seconds')
 r=row(panel)
 if(!a.base)field(r,a,'start','Start',null,0,86400)
 if(node?.duration)field(r,a,'offset','Trim in',null,0,Math.max(0,node.duration-.05),.01)
 field(r,a,'len','Length',null,.01,node?.duration?node.duration-a.offset:86400,.01)
 if(node?.duration){
 title('Mix')
 r=row(panel);toggleField(r,'muted','Mute');field(r,a,'volume','Volume %',null,0,200,1)
 r=row(panel);field(r,a,'fadeIn','Fade in (s)',null,0,a.len);field(r,a,'fadeOut','Fade out (s)',null,0,a.len)
 }
 if(a.type!=='audio'){
 title('Transform')
 for(const pair of [[['x','X %',-100,200],['y','Y %',-100,200]],[['scale','Scale %',1,600],['angle','Rotation °',-360,360]],[['opacity','Opacity %',0,100],['radius','Corners %',0,50]]]){
 r=row(panel);for(const [k,l,min,max] of pair)field(r,a,k,l,null,min,max,1)
 }
 r=row(panel);btn(r,'Center',null,()=>change(()=>a.x=a.y=50));toggleField(r,'flip','Mirror');toggleField(r,'shadow','Shadow')
 if(node){
 title('Background removal')
 field(panel,a,'erase','Mode',['Off','Color key','Magic wand'])
 if(a.erase!=='Off'){
 if(a.erase==='Color key')field(panel,a,'color','Key color','color')
 btn(panel,a.erase==='Magic wand'?'Add point · '+a.seeds.length:'Sample color','eraser',()=>{hide();pick=true;draw();pxToast('Tap the color on the preview')},true)
 if(a.seeds.length)btn(panel,'Reset points',null,()=>change(()=>a.seeds=[]))
 r=row(panel);field(r,a,'tolerance','Tolerance %',null,0,100);field(r,a,'softness','Softness %',null,0,100)
 toggleField(panel,'invert','Invert mask')
 }
 }
 }
 toggleField(panel,'hidden','Hide layer')
 }
 title('Canvas')
 const r=row(panel);field(r,project,'ratio','Ratio',['9:16','4:5','1:1','16:9','4:3','21:9','Original']);field(r,project,'fit','Frame',['Fill','Fit','Blur','Stretch']);field(panel,project,'bg','Background','color')
 if(project.fit==='Blur'){
 project.blur??=24;project.dim??=35
 field(panel,project,'blur','Blur radius',null,0,80)
 field(panel,project,'dim','Dim %',null,0,100)
 }
 const mobile=row(panel);mobile.classList.add('mobile');historyButtons(mobile);btn(mobile,'Done',null,hide)
}
const scratch=document.createElement('canvas'),sc=scratch.getContext('2d',{willReadFrequently:true})
function masked(node,a){
 const w=scratch.width=Math.min(960,node.videoWidth||node.width),h=scratch.height=Math.max(1,Math.round(w*(node.videoHeight||node.height)/(node.videoWidth||node.width)))
 sc.drawImage(node,0,0,w,h)
 const frame=sc.getImageData(0,0,w,h),d=frame.data,mask=new Uint8Array(w*h)
 function visit(i,c){
 const j=i*4,dist=Math.sqrt((d[j]-c[0])**2+(d[j+1]-c[1])**2+(d[j+2]-c[2])**2)/442
 const alpha=Math.min(1,Math.max(0,1-(dist-a.tolerance/100)/Math.max(.0001,a.softness/100)))
 mask[i]=Math.max(mask[i],255*alpha)
 return alpha>0
 }
 if(a.erase==='Color key'){

 const c=a.color.slice(1).match(/../g).map(v=>parseInt(v,16))
 for(let i=0;i<mask.length;i++)visit(i,c)
 }else for(const seed of a.seeds){
 const seen=new Uint8Array(w*h),queue=new Int32Array(w*h);let head=0,end=0
 function push(i){if(!seen[i]){seen[i]=1;queue[end++]=i}}
 push(Math.floor(seed.y*h)*w+Math.floor(seed.x*w))
 while(head<end){
 const i=queue[head++];if(!visit(i,seed.c))continue
 if(i%w)push(i-1);if(i%w<w-1)push(i+1);if(i>=w)push(i-w);if(i<w*(h-1))push(i+w)
 }
 }
 for(let i=0;i<mask.length;i++)d[4*i+3]*=a.invert?mask[i]/255:1-mask[i]/255
 sc.putImageData(frame,0,0);return scratch
}
let boxes=[]
function render(a){
 const W=cv.width,H=cv.height,node=media.get(a.id)?.node
 if(a.hidden||a.type==='audio'||node?.readyState<2)return
 ctx.save();ctx.translate(W*a.x/100,H*a.y/100);ctx.rotate(a.angle*Math.PI/180);ctx.scale((a.flip?-1:1)*a.scale/100,a.scale/100)
 ctx.globalAlpha=a.opacity/100
 if(a.shadow){ctx.shadowColor='#000b';ctx.shadowBlur=24;ctx.shadowOffsetY=12}
 let w,h
 if(!node){
 const size=a.size*W/100,lines=a.text.split('\n')
 ctx.font=({Clean:'500 '+size+'px Inter',Bold:'bold '+size+'px Inter',Editorial:size+'px Georgia',Mono:size+'px monospace'})[a.font]
 w=Math.max(...lines.map(l=>ctx.measureText(l).width))+size*.8;h=(lines.length*1.18+.35)*size
 if(a.style.includes('pill')){
 ctx.fillStyle={'Dark pill':'#111d','Light pill':'#fffe','Blue pill':'#2163ee'}[a.style]
 ctx.beginPath();ctx.roundRect(-w/2,-h/2,w,h,h/2);ctx.fill()
 }
 ctx.textBaseline='middle';ctx.textAlign=a.align.toLowerCase();ctx.fillStyle=a.ink
 lines.forEach((l,i)=>{
 const x=({Left:-1,Right:1,Center:0})[a.align]*(w/2-size*.4),y=(i-(lines.length-1)/2)*size*1.18
 if(a.style==='Outline'){ctx.lineWidth=size*.09;ctx.strokeText(l,x,y)}
 ctx.fillText(l,x,y)
 })
 }else{
 w=node.videoWidth||node.width;h=node.videoHeight||node.height
 const factor=a.base&&project.fit==='Fill'?Math.max(W/w,H/h):Math.min(W/w,H/h)
 if(a.base&&project.fit==='Blur'){
 const f=Math.max(W/w,H/h)*1.15
 ctx.save();ctx.filter='blur('+project.blur+'px) brightness('+(100-project.dim)+'%)'
 ctx.drawImage(node,-w*f/2,-h*f/2,w*f,h*f);ctx.restore()
 }
 w*=factor;h*=factor
 if(a.base&&project.fit==='Stretch'){w=W;h=H}
 if(a.radius){ctx.beginPath();ctx.roundRect(-w/2,-h/2,w,h,a.radius*Math.min(w,h)/100);ctx.clip()}
 ctx.drawImage(a.erase==='Off'||(pick&&current()===a)?node:masked(node,a),-w/2,-h/2,w,h)
 }
 boxes.push({a,w,h,inverse:ctx.getTransform().inverse()})
 ctx.restore()
}

const stamp=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
function draw(){
 boxes=[]
 ctx.fillStyle=project.bg;ctx.fillRect(0,0,cv.width,cv.height)
 const live=new Set()
 for(const a of [...project.items].sort((a,b)=>Number(b.base)-Number(a.base))){
 const pos=Math.min(t,duration-.00001)-a.start
 if(pos<0||pos>=a.len||a.hidden)continue
 const m=media.get(a.id)
 if(m?.gain){
 live.add(m)
 const target=a.offset+pos
 if(!m.node.seeking&&target<m.node.duration&&Math.abs(m.node.currentTime-target)>(playing?.22:.01))m.node.currentTime=target
 m.gain.gain.value=a.muted?0:a.volume/100*Math.min(1,a.fadeIn?pos/a.fadeIn:1,a.fadeOut?(a.len-pos)/a.fadeOut:1)
 m.node.playbackRate=clip?.speed||1
 if(clip?.audio==='Mute')m.gain.gain.value=0
 if(clip?.audio==='Fade')m.gain.gain.value*=Math.max(0,Math.min(1,(t-clip.start)*2,(clip.end-t)*2))
 if(playing&&m.node.paused)m.node.play().catch(()=>{})
 }
 render(a)
 }
 for(const m of media.values())if(m.gain&&!live.has(m)&&!m.node.paused)m.node.pause()
 if(clip?.title)paintTitle(clip)
 time.textContent=stamp(t)+' / '+stamp(duration)
 $('#seek').value=t
 const needle=$('#needle')
 if(needle)needle.style.left=(duration?t/duration*100:0)+'%'
}
function pause(){
 playing=false
 for(const m of media.values())if(m.gain)m.node.pause()
 play.innerHTML='<svg viewBox="0 0 24 24" stroke="currentColor" fill="none">'+icons.play+'</svg>'
 play.title='Play';play.setAttribute('aria-label','Play')
}
function seek(pos){pause();t=Math.min(duration,Math.max(0,pos));draw()}
function toggle(){
 if(playing)return pause()
 if(!duration)return browse(false)
 ac.resume();pick=false
 if(t>=duration)t=0
 playing=true;origin=performance.now()-t*1000/(clip?.speed||1)
 play.textContent='Ⅱ';play.title='Pause';play.setAttribute('aria-label','Pause')
 draw()
}
function tick(){
 if(playing){
 t=Math.min(clip?.end??duration,(performance.now()-origin)/1000*(clip?.speed||1))
 draw()
 if(rec)$('#progress').value=clip?(t-clip.start)/(clip.end-clip.start):t/duration
 if(t>=(clip?.end??duration)){pause();rec?.stop()}
 }
 requestAnimationFrame(tick)
}
function point(e){
 const r=cv.getBoundingClientRect()
 return new DOMPoint((e.clientX-r.left)*cv.width/r.width,(e.clientY-r.top)*cv.height/r.height)
}
cv.onpointerdown=e=>{
 hide();pause()
 const p=point(e)
 for(const {a,w,h,inverse} of [...boxes].reverse()){
 if(pick&&a!==current())continue
 const local=p.matrixTransform(inverse),x=local.x/w+.5,y=local.y/h+.5
 if(x<0||x>=1||y<0||y>=1)continue
 if(pick){
 const n=media.get(a.id).node
 scratch.width=scratch.height=1;sc.drawImage(n,x*(n.videoWidth||n.width),y*(n.videoHeight||n.height),1,1,0,0,1,1)
 const c=Array.from(sc.getImageData(0,0,1,1).data.slice(0,3))
 change(()=>{if(a.erase==='Magic wand')a.seeds.push({x,y,c});else a.color='#'+c.map(v=>v.toString(16).padStart(2,'0')).join('')})
 return
 }
 choose(a.id);drag={a,p,x:a.x,y:a.y};cv.setPointerCapture(e.pointerId);return
 }
 choose(null)
}
cv.onpointermove=e=>{
 if(!drag)return
 if(!drag.moved){remember();drag.moved=true}
 const p=point(e),{a,x,y}=drag
 a.x=x+(p.x-drag.p.x)*100/cv.width;a.y=y+(p.y-drag.p.y)*100/cv.height
 draw()
}
cv.onlostpointercapture=()=>{drag=null;inspect()}
cv.ondblclick=()=>{panel.classList.add('open');panel.querySelector('textarea')?.select()}
document.onkeydown=e=>{
 if(modal.open||['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName))return
 if(e.code==='Space'){e.preventDefault();toggle()}
 if(e.key==='Escape'){hide();pick=false;draw()}
 if((e.ctrlKey||e.metaKey)&&e.key==='z'){e.preventDefault();e.shiftKey?restore(redo,undo):restore(undo,redo)}
}
function dialog(title){
 pause();modal.replaceChildren()
 const r=row(modal);el('h2',r,title);btn(r,'Close','x',()=>modal.close())
 modal.showModal()
}
async function presets(){
 dialog('Local presets')
 const name=el('input',modal);name.placeholder='Preset name'
 const mode=el('select',modal);mode.setAttribute('aria-label','When opening a preset')
 for(const label of ['Open saved edit','Replace overlays','Add overlays'])el('option',mode,label)
 const req=indexedDB.open('primex-cut',1)
 req.onupgradeneeded=()=>req.result.createObjectStore('projects')
 req.onerror=()=>pxToast('Local storage unavailable')
 req.onsuccess=()=>{
 const db=req.result,store=()=>db.transaction('projects','readwrite').objectStore('projects')
 btn(modal,'Save with media',null,()=>{
 const key=name.value.trim()
 if(!key||!duration)return pxToast('Enter a name and add media first')
 const s=store()
 s.add({project,files:project.items.map(a=>media.get(a.id)?.file)},key)
 s.transaction.oncomplete=()=>{modal.close();pxToast('Preset saved')}
 s.transaction.onabort=()=>pxToast('Check free space or choose another name')
 }).className='primary'
 store().getAllKeys().onsuccess=e=>{for(const key of e.target.result){
 const r=row(modal)
 btn(r,key,null,()=>{store().get(key).onsuccess=async ev=>{
 try{
 const {project:p,files}=ev.target.result
 for(const [i,a] of p.items.entries()){a.id=uid();if(files[i])await load(a,files[i])}
 change(()=>{
 if(mode.selectedIndex){
 const base=p.items.find(a=>a.base&&a.erase!=='Off')
 const keep=project.items.filter(a=>a.base||mode.selectedIndex===2)
 if(base)for(const a of keep.filter(a=>a.base)){
 for(const k of ['erase','color','tolerance','softness','invert','seeds'])a[k]=structuredClone(base[k])
 }
 for(const a of p.items)if(a.base)media.get(a.id).committed=true
 p.items=[...keep,...p.items.filter(a=>!a.base)]
 }
 project=p;t=0;selected=p.items[0]?.id
 });modal.close()
 }catch{pxToast('Cannot restore this media')}
 }})
 btn(r,'Delete preset','trash-2',()=>{if(confirm('Delete this preset?'))store().delete(key).onsuccess=()=>r.remove()})
 }}
 }
}
function result(blob,ext){
 download(blob,ext)
 dialog('Export ready')
 const file=new File([blob],'PrimeX-Cut.'+ext,{type:blob.type})
 const url=URL.createObjectURL(blob)
 const preview=el(ext==='wav'?'audio':'video',modal)
 preview.src=url;preview.controls=true;preview.playsInline=true
 modal.onclose=()=>{preview.pause();URL.revokeObjectURL(url);modal.onclose=null}
 btn(modal,'Download again',null,()=>download(blob,ext))
 if(navigator.canShare?.({files:[file]}))btn(modal,'Share',null,()=>navigator.share({files:[file]}).catch(()=>pxToast('Sharing cancelled')))
}
function download(blob,ext){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='PrimeX-Cut.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
async function wav(){
 try{
 const rate=44100,count=Math.ceil(duration*rate),offline=new OfflineAudioContext(2,count,rate)
 let tracks=0
 for(const a of project.items){
 const m=media.get(a.id)
 if(!m?.gain||a.muted||a.hidden)continue
 const src=offline.createBufferSource(),g=offline.createGain()
 src.buffer=await offline.decodeAudioData(await m.file.arrayBuffer())
 src.connect(g);g.connect(offline.destination)
 const curve=new Float32Array(Math.max(128,Math.ceil(a.len*100)))
 for(let i=0;i<curve.length;i++){
 const p=a.len*i/(curve.length-1)
 curve[i]=a.volume/100*Math.min(1,a.fadeIn?p/a.fadeIn:1,a.fadeOut?(a.len-p)/a.fadeOut:1)
 }
 g.gain.setValueCurveAtTime(curve,a.start,a.len);src.start(a.start,a.offset,a.len);tracks++
 }
 if(!tracks)return pxToast('Add or unmute audio first')
 const audio=await offline.startRendering(),out=new DataView(new ArrayBuffer(44+4*count))
 const str=(i,s)=>[...s].forEach((c,k)=>out.setUint8(i+k,c.charCodeAt(0)))
 str(0,'RIFF');str(8,'WAVEfmt ');str(36,'data')
 for(const [i,v] of [[4,36+4*count],[16,16],[24,rate],[28,rate*4],[40,count*4]])out.setUint32(i,v,true)
 for(const [i,v] of [[20,1],[22,2],[32,4],[34,16]])out.setUint16(i,v,true)
 for(let ch=0;ch<2;ch++){
 const data=audio.getChannelData(ch)
 for(let i=0;i<count;i++)out.setInt16(44+i*4+2*ch,32767*Math.max(-1,Math.min(1,data[i])),true)
 }
 result(new Blob([out],{type:'audio/wav'}),'wav')
 }catch{pxToast('Could not decode this mix. Check audio tracks and memory.')}
}
function exportMenu(){
 if(!duration)return pxToast('Add media first')
 dialog('Export')
 btn(modal,'Batch clips','archive',clipsMenu,true)
 el('p',modal,cv.width+' × '+cv.height+' · '+duration.toFixed(2)+' seconds. Keep this tab visible during video export.')
 for(const type of ['video/mp4','video/webm'])if(window.MediaRecorder?.isTypeSupported(type)&&cv.captureStream)btn(modal,type.slice(6).toUpperCase()+' video',null,()=>record(type)).className='primary'
 btn(modal,'WAV audio',null,wav)
 btn(modal,'PNG frame',null,()=>{cv.toBlob(b=>download(b,'png'));modal.close()})
}
async function record(type){
 let cancel=false,stream
 try{
 await ac.resume();pick=false;seek(0)
 await Promise.all([...media.values()].filter(m=>m.node.seeking).map(m=>new Promise(ok=>{m.node.addEventListener('seeked',ok,{once:true});setTimeout(ok,1000)})))
 if(!modal.open)return
 draw()
 stream=cv.captureStream(30);stream.addTrack(mix.stream.getAudioTracks()[0].clone())
 const chunks=[]
 rec=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:9000000})
 rec.ondataavailable=e=>chunks.push(e.data)
 rec.onerror=()=>{cancel=true;pxToast('Recording failed')}
 rec.onstop=()=>{
 stream.getTracks().forEach(tr=>tr.stop())
 rec=null;modal.oncancel=null
 if(cancel)modal.close();else if(!chunks.some(c=>c.size)){modal.close();pxToast('Empty recording. Try WebM.')}else result(new Blob(chunks,{type}),type.slice(6))
 }
 modal.replaceChildren();el('h2',modal,'Rendering video')
 el('progress',modal).id='progress'
 modal.oncancel=e=>{e.preventDefault();cancel=true;pause();if(rec.state!=='inactive')rec.stop()}
 btn(modal,'Cancel',null,modal.oncancel)
 rec.start();toggle()
 }catch{stream?.getTracks().forEach(tr=>tr.stop());rec=null;modal.close();pxToast('Try another video format')}
}
refresh();tick()
