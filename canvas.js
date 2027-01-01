'use strict'
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],uid=()=>crypto.randomUUID()
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const stage=$('#stage'),world=$('#world'),dock=$('#dock'),side=$('aside'),context=$('#context')
const palette=['#d4fb51','#ffe483','#ffac98','#bda9ff','#94dcff','#8ce4bf','#fafaf5','#292c2a','#ff6682','#5874eb']
const ink='#191c17'
Object.assign(icons,{
 note:'<path d="M4 3h16v12l-5 6H4zM14 21v-7h6M8 8h8"/>',
 frame:'<path d="M7 2v20M17 2v20M2 7h20M2 17h20"/>',
 diamond:'<path d="M12 2 22 12 12 22 2 12Z"/>',
 ellipse:'<circle cx="12" cy="12" r="9"/>',
 image:'<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="2"/><path d="m21 16-5-5-9 10"/>',
 connect:'<path d="M3 19h5a4 4 0 0 0 4-4V9a4 4 0 0 1 4-4h5m-4-3 4 3-4 4"/>',
 triangle:'<path d="M12 3 22 21H2Z"/>'
})
const icon=n=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[n]+'</svg>'
for(const el of $$('[data-icon]')){
 if(el.tagName==='I')el.outerHTML=icon(el.dataset.icon)
 else{el.innerHTML=icon(el.dataset.icon);el.setAttribute('aria-label',el.title)}
}
function button(label,symbol,fn){
 const b=document.createElement('button')
 b.title=label;b.setAttribute('aria-label',label);b.innerHTML=icon(symbol);b.onclick=fn;return b
}
let notice
function toast(text){
 const el=$('output');el.hidden=false;el.textContent=text;clearTimeout(notice);notice=setTimeout(()=>el.hidden=true,3200);el.onclick=()=>el.hidden=true
}
function ask(label,value,fn){
 const d=$('dialog'),input=$('textarea')
 $('dialog h2').textContent=label;input.value=value||'';input.required=false
 $('form').onsubmit=e=>{e.preventDefault();d.close();fn(input.value.trim())}
 d.showModal();input.select()
}
$('#cancel').onclick=()=>$('dialog').close()
$('textarea').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('form').requestSubmit()}}
$('dialog').onclick=e=>{if(e.target===$('dialog'))e.target.close()}
let light=JSON.parse(localStorage.getItem('primex')||'{}').dark===false
document.body.classList.toggle('light',light)
const types=['rect','ellipse','diamond','triangle','note','text','frame','pen','arrow','line','image','comment']
const tools={select:['Select · V','mouse-pointer-2'],pan:['Pan · H','hand'],note:['Sticky note · N','note'],rect:['Shapes · R','square'],text:['Text · T','type'],pen:['Draw · P','pencil'],arrow:['Connector · A','connect'],frame:['Frame · F','frame'],image:['Insert image','image'],comment:['Comment · C','message-square'],eraser:['Eraser · E','eraser'],more:['More tools','ellipsis']}
const objects=new Map(),peers=new Map(),ghosts=new Map()
let selected=new Set(),tool='select',view={x:innerWidth/2,y:innerHeight/2,z:1},snap=true,grid=true,drag=null,space=false,panel='',undo=[],redo=[],before=null,boardName='Untitled',boardId=localStorage.canvasLast||uid(),saving,db,animation,clip=[],slide=-1
let color=palette[0],penColor=light?ink:palette[6],lineWidth=4,zIndex=0
const all=()=>[...objects.values()].sort((a,b)=>(a.type!=='frame')-(b.type!=='frame')||a.z-b.z||a.id.localeCompare(b.id))
const selection=()=>[...selected].map(id=>objects.get(id)).filter(Boolean)
const editable=()=>selection().filter(o=>!o.locked)
const center=o=>({x:o.x+o.w/2,y:o.y+o.h/2})
const pos=(x,y)=>({x:(x-view.x)/view.z,y:(y-view.y)/view.z})
const mid=()=>pos(innerWidth/2,innerHeight/2)
function bounds(list){
 if(!list.length)return {x:-200,y:-120,w:400,h:240}
 const x=Math.min(...list.map(o=>o.x)),y=Math.min(...list.map(o=>o.y))
 return {x,y,w:Math.max(1,...list.map(o=>o.x+o.w-x)),h:Math.max(1,...list.map(o=>o.y+o.h-y))}
}
const inside=(p,r)=>p.x>=r.x&&p.y>=r.y&&p.x<=r.x+r.w&&p.y<=r.y+r.h
const validColor=c=>/^#[a-f0-9]{6}$/i.test(c)?c:'#d4fb51'
function clean(o){
 if(!o||!types.includes(o.type)||typeof o.id!=='string'||o.id.length>80)return
 const item={votes:Array.isArray(o.votes)?o.votes.filter(v=>typeof v==='string').slice(0,100):[],id:o.id,type:o.type,fill:validColor(o.fill),stroke:validColor(o.stroke),text:String(o.text||'').slice(0,3000),locked:!!o.locked,hidden:!!o.hidden,bold:!!o.bold}
 for(const k of ['x','y','w','h','z','size','angle','opacity','weight','radius','ax','ay','bx','by'])item[k]=clamp(Number(o[k])||0,-1e7,1e7)
 for(const k of ['group','component','from','to','author','label'])if(typeof o[k]==='string')item[k]=o[k].slice(0,100)
 if(o.type==='pen')item.points=(Array.isArray(o.points)?o.points:[]).slice(0,20000).map(p=>[Number(p?.[0])||0,Number(p?.[1])||0])
 if(o.type==='image'&&/^data:image\/(png|jpeg|webp);base64,[\w+/=]+$/.test(o.src))item.src=o.src
 return item
}
function make(type,x,y,w,h,extra={}){
 const o={id:uid(),type,x,y,w,h,z:++zIndex,fill:type==='text'?penColor:color,stroke:type==='frame'?'#8b9188':penColor,text:'',size:21,weight:['pen','arrow','line'].includes(type)?lineWidth:type==='frame'?2:0,opacity:1,radius:type==='note'?5:18,angle:0,...extra}
 objects.set(o.id,o);return o
}
const clone=o=>o&&structuredClone(o)
function begin(){before=new Map([...objects].map(([k,v])=>[k,clone(v)]))}
function commit(){
 if(!before)return
 const changes=[]
 for(const id of new Set([...before.keys(),...objects.keys()])){
  const a=before.get(id),b=objects.get(id)
  if(JSON.stringify(a)!==JSON.stringify(b))changes.push([id,a,clone(b)])
 }
 before=null
 if(changes.length){undo.push(changes);if(undo.length>60)undo.shift();redo=[];broadcastChanges(changes.map(([id,,v])=>[id,v||null]));save()}
 redraw()
}
function edit(fn){begin();fn();commit()}
function rewind(back){
 const batch=(back?undo:redo).pop();if(!batch)return
 const changes=batch.filter(([id,a,b])=>JSON.stringify(objects.get(id))===JSON.stringify(back?b:a)).map(([id,a,b])=>[id,(back?a:b)||null])
 if(!changes.length){toast('This item was changed by a collaborator.');redraw();return}
 apply(changes);broadcastChanges(changes);(back?redo:undo).push(batch);save();redraw()
}
function apply(changes,remote=false){
 for(const [id,value] of changes){
  const o=clean(value)
  if(value===null){objects.delete(id);selected.delete(id)}
  else if(o&&o.id===id){objects.set(id,o);zIndex=Math.max(o.z,zIndex)}
  if(remote&&before)objects.has(id)?before.set(id,clone(objects.get(id))):before.delete(id)
 }
}
function select(os){selected=new Set(os.map(o=>o.id));redraw()}
function endpoint(o,end){
 const item=objects.get(end?o.to:o.from)
 const p={x:o.x+(end?o.bx:o.ax)*o.w,y:o.y+(end?o.by:o.ay)*o.h}
 if(!item)return p
 const other=objects.get(end?o.from:o.to),q=other?center(other):{x:o.x+(end?o.ax:o.bx)*o.w,y:o.y+(end?o.ay:o.by)*o.h}
 const a=center(item),dx=q.x-a.x,dy=q.y-a.y,t=1/Math.max(.001,Math.abs(2*dx/item.w),Math.abs(2*dy/item.h))
 return {x:a.x+dx*t,y:a.y+dy*t}
}
function lineBox(o,a,b){
 o.x=Math.min(a.x,b.x);o.y=Math.min(a.y,b.y);o.w=Math.max(1,Math.abs(b.x-a.x));o.h=Math.max(1,Math.abs(b.y-a.y))
 o.ax=(a.x-o.x)/o.w;o.bx=(b.x-o.x)/o.w;o.ay=(a.y-o.y)/o.h;o.by=(b.y-o.y)/o.h
}
function lettering(o){
 const {w,h,text,size,type}=o,frame=type==='frame',plain=type==='text'
 if(!text)return ''
 const lines=[],limit=Math.max(2,Math.floor((w-16)/size*1.85))
 for(const part of text.split('\n')){
  let line=''
  for(const word of part.split(' ')){
   if(line&&line.length+word.length+1>limit){lines.push(line);line=''}
   line+=(line?' ':'')+word
  }
  lines.push(line)
 }
 const fill=plain?o.fill:frame?o.stroke:parseInt(o.fill.slice(1,3),16)*.3+parseInt(o.fill.slice(3,5),16)*.59+parseInt(o.fill.slice(5),16)*.11<135?'#ffffff':ink
 return '<text font-family="Inter, Arial, sans-serif" font-size="'+size+'" font-weight="'+(o.bold?700:500)+'" fill="'+fill+'" text-anchor="'+(plain||frame?'start':'middle')+'">'+lines.map((l,i)=>'<tspan x="'+(plain?0:frame?12:w/2)+'" y="'+(frame?size+8:plain?size+i*size*1.24:h/2+size*.34+(i-(lines.length-1)/2)*size*1.24)+'">'+esc(l)+'</tspan>').join('')+'</text>'
}
function draw(o,exporting=false){
 const {type:t,w,h,x,y,fill,stroke,weight}=o
 const style=' fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+weight+'"'
 let body='',transform='translate('+x+' '+y+') rotate('+o.angle+' '+w/2+' '+h/2+')'
 if(['arrow','line'].includes(t)){
  const a=endpoint(o,false),b=endpoint(o,true),d=Math.atan2(b.y-a.y,b.x-a.x)
  transform=''
  const path='M'+a.x+' '+a.y+'L'+b.x+' '+b.y
  body='<path d="'+path+'" stroke="'+stroke+'" stroke-width="'+weight+'" stroke-linecap="round"/>'
  if(t==='arrow')body+='<path d="M-14 -7L0 0 -14 7" stroke="'+stroke+'" fill="none" stroke-width="'+weight+'" stroke-linecap="round" stroke-linejoin="round" transform="translate('+b.x+' '+b.y+') rotate('+d*180/Math.PI+')"/>'
  if(!exporting)body+='<path d="'+path+'" stroke="transparent" stroke-width="16"/>'
 }else if(t==='pen')body='<polyline points="'+o.points.map(p=>p[0]*w+','+p[1]*h).join(' ')+'" fill="none" stroke="'+stroke+'" stroke-width="'+weight+'" stroke-linecap="round" stroke-linejoin="round"/>'
 else if(t==='ellipse')body='<ellipse cx="'+w/2+'" cy="'+h/2+'" rx="'+w/2+'" ry="'+h/2+'"'+style+'/>'
 else if(t==='triangle'||t==='diamond')body='<polygon points="'+w/2+',0 '+w+','+(t==='triangle'?h:h/2)+' '+w/2+','+h+' 0,'+(t==='triangle'?h:h/2)+'"'+style+'/>'
 else if(t==='image')body='<image href="'+esc(o.src)+'" width="'+w+'" height="'+h+'" preserveAspectRatio="none"/>'
 else if(t==='comment')body='<path d="M0 38V19a19 19 0 1 1 19 19Z" fill="'+fill+'"/><text x="19" y="25" text-anchor="middle" fill="#141614" font-family="Arial" font-weight="700">'+esc(o.author?.[0]||'?')+'</text><title>'+esc(o.text)+'</title>'
 else if(t==='text')body='<rect width="'+w+'" height="'+h+'" fill="transparent"/>'
 else {
  body='<rect width="'+w+'" height="'+h+'" rx="'+o.radius+'"'+(t==='frame'?' fill="'+fill+'" fill-opacity=".05" stroke="'+stroke+'" stroke-width="'+weight+'"':style)+'/>'
  if(t==='note')body+='<path d="M'+(w-20)+' '+h+'l20 -20v20Z" fill="#000" opacity=".09"/>'
 }
 if(o.votes?.length)body+='<circle cx="'+(w-14)+'" cy="12" r="16" fill="#181a17"/><text x="'+(w-14)+'" y="17" text-anchor="middle" font-size="14" font-weight="bold" fill="#d4fb51">'+o.votes.length+'</text>'
 return '<g data-id="'+esc(o.id)+'" transform="'+transform+'" opacity="'+o.opacity+'">'+body+(t==='comment'?'':lettering(o))+'</g>'
}

function setView(v){
 view=v;const {x,y,z}=v
 world.setAttribute('transform','translate('+x+' '+y+') scale('+z+')')
 let gap=24*z;while(gap<12)gap*=2;while(gap>44)gap/=2
 stage.style.backgroundSize=gap+'px '+gap+'px';stage.style.backgroundPosition=(x-gap/2)+'px '+(y-gap/2)+'px'
 $('#percent').textContent=Math.round(z*100)+'%'
}
function moveView(v){
 cancelAnimationFrame(animation)
 const start=performance.now(),from=view
 if(matchMedia('(prefers-reduced-motion:reduce)').matches)return setView(v)
 function tick(t){
  const a=1-(1-clamp((t-start)/270,0,1))**3
  setView({x:from.x+(v.x-from.x)*a,y:from.y+(v.y-from.y)*a,z:from.z+(v.z-from.z)*a})
  if(a<1)animation=requestAnimationFrame(tick);else paint()
 }
 animation=requestAnimationFrame(tick)
}
function fit(list=all().filter(o=>!o.hidden),smooth=true){
 const r=bounds(list),p=center(r),z=clamp(Math.min((innerWidth-(innerWidth<680?36:190))/r.w,Math.max(80,innerHeight-230)/r.h),.03,2)
 const v={x:innerWidth/2-p.x*z,y:innerHeight/2-p.y*z,z}
 if(smooth)moveView(v);else setView(v)
}
function zoom(z,x=innerWidth/2,y=innerHeight/2,smooth=true){
 const p=pos(x,y);z=clamp(z,.03,10)
 const v={x:x-p.x*z,y:y-p.y*z,z}
 if(smooth)moveView(v);else setView(v)
}
function paint(){
 let out=all().filter(o=>!o.hidden).map(o=>draw(ghosts.get(o.id)?.o||o)).join('')
 for(const {o} of ghosts.values())if(!objects.has(o.id))out+=draw(o)
 const z=view.z
 function box(r,handles){
  const {x,y,w,h}=r
  let s='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="none" stroke="#659cff" stroke-width="'+1.8/z+'" pointer-events="none"/>'
  if(handles)for(let i=0;i<4;i++)s+='<rect data-handle="'+i+'" x="'+(x+(i%2?w:0)-6/z)+'" y="'+(y+(i>1?h:0)-6/z)+'" width="'+12/z+'" height="'+12/z+'" fill="white" stroke="#427efa" rx="'+3/z+'" stroke-width="'+2/z+'" style="cursor:nwse-resize"/>'
  return s
 }
 if(selected.size&&selection().length)out+=box(bounds(selection()),editable().length&&tool==='select')
 if(drag?.mode==='marquee')out+=box(drag.r,false)
 for(const user of peers.values()){
  const p=user.p
  if(p&&Number.isFinite(p.x)&&Number.isFinite(p.y))out+='<g pointer-events="none" transform="translate('+p.x+' '+p.y+') scale('+1/z+')"><path d="M0 0L6 21 11 12 21 8Z" fill="'+user.color+'" stroke="#111"/><rect x="12" y="14" rx="9" width="'+(16+user.name.length*8)+'" height="25" fill="'+user.color+'"/><text x="20" y="31" font-size="13" fill="#121310">'+esc(user.name)+'</text></g>'
 }
 world.innerHTML=out
}
function redraw(){
 paint();$('#title').textContent=boardName;$('#history button').disabled=!undo.length;$('#history button:last-child').disabled=!redo.length
 contextual()
 if(['layers','comments'].includes(panel))show(panel)
}
function mode(name){
 tool=name;stage.style.cursor=name==='select'?'default':name==='pan'?'grab':'crosshair'
 for(const el of dock.querySelectorAll('button'))el.setAttribute('aria-pressed',String(el.dataset.tool===name||(el.dataset.tool==='rect'&&['ellipse','triangle','diamond','line'].includes(name))))
 if(name!=='select')select([])
 const active=dock.querySelector('[aria-pressed=true]')
 const more=dock.querySelector('[data-tool=more]')
 more.innerHTML=icon(active&&!active.offsetWidth?tools[name][1]:'ellipsis')
 if(active)active.scrollIntoView({inline:'nearest',block:'nearest'})
}
for(const [key,[label,sym]] of Object.entries(tools)){
 const b=button(label,sym,()=>{if(key==='more')show('more');else if(key==='rect')show('shapes');else if(key==='image')$('#imageFile').click();else{hide();mode(key)}})
 b.dataset.tool=key;dock.append(b)
}
function groupOf(o){
 const items=o.group?all().filter(a=>a.group===o.group):[o]
 if(o.type==='frame')items.push(...all().filter(a=>a!==o&&inside(center(a),o)))
 return items
}
function targetAt(e){
 const id=e.target.closest('[data-id]')?.dataset.id
 return objects.get(id)
}
function editText(o){
 if(!o||o.locked||['pen','line','arrow','image'].includes(o.type))return
 ask(o.type==='comment'?'Comment':'Edit text',o.text,text=>edit(()=>{o.text=text;if(o.type==='text'){o.w=Math.max(o.w,Math.min(1000,Math.max(...text.split('\n').map(l=>l.length))*o.size*.57));o.h=Math.max(o.h,text.split('\n').length*o.size*1.25)}}))
}
const touches=new Map()
let pinch=null,lastPreview=0,lastTap=null
const distance=()=>{const [a,b]=[...touches.values()];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)||1}}
stage.onpointerdown=e=>{
 if(slide>=0)return
 hide();cancelAnimationFrame(animation)
 stage.setPointerCapture(e.pointerId)
 touches.set(e.pointerId,{x:e.clientX,y:e.clientY})
 if(touches.size>1){
  if(before){objects.clear();for(const [id,o] of before)objects.set(id,o);before=null;selected.clear()}
  if(drag?.o&&!objects.has(drag.o.id))broadcastChanges([[drag.o.id,null]]);else if(drag)previewObjects(selection());drag=null;pinch=distance();pinch.pos=pos(pinch.x,pinch.y);pinch.z=view.z;redraw();return
 }
 const p=pos(e.clientX,e.clientY),o=targetAt(e),handle=e.target.dataset.handle
 drag={p,x:e.clientX,y:e.clientY,v:view}
 if(space||e.button===1||tool==='pan'||(tool==='select'&&!o&&handle==null&&!e.shiftKey)){
  drag.mode='pan';if(tool==='select'&&!space&&!o)select([]);return
 }
 if(tool==='select'){
  if(handle!=null){
   begin();Object.assign(drag,{mode:'resize',handle:+handle,r:bounds(selection())});return
  }
  if(!o){drag.mode='marquee';drag.r={...p,w:0,h:0};return}
  if(e.shiftKey){for(const a of groupOf(o))selected.has(a.id)?selected.delete(a.id):selected.add(a.id)}
  else if(!selected.has(o.id))select(groupOf(o))
  begin();drag.mode='move';drag.o=o;redraw();return
 }
 begin();drag.mode=tool
 if(tool==='eraser'){if(o&&!o.locked){objects.delete(o.id);selected.delete(o.id)};paint();return}
 const obj=make(tool,p.x,p.y,1,1)
 drag.o=obj
 if(tool==='pen'){drag.points=[p];obj.points=[[0,0]]}
 if(['arrow','line'].includes(tool)){if(o&&tool==='arrow'&&o.type!=='frame')obj.from=o.id;lineBox(obj,p,p)}
 if(tool==='text')Object.assign(obj,{size:28,w:240,h:44})
 if(tool==='comment')Object.assign(obj,{author:myName,w:38,h:38,fill:palette[1]})
 paint()
}
function over(p,exclude){
 return all().reverse().find(o=>o!==exclude&&!o.hidden&&!['frame','arrow','line','pen'].includes(o.type)&&inside(p,o))
}
function magnetic(o,dx,dy){
 if(!snap||!o)return [dx,dy]
 const candidate=[dx,dy],best=[6/view.z,6/view.z]
 for(const a of objects.values()){
  if(a.hidden||selected.has(a.id))continue
  for(const [i,key,size] of [[0,'x','w'],[1,'y','h']]){
   const n=i?dy:dx
   for(const k of [0,.5,1])for(const j of [0,.5,1]){
    const d=a[key]+a[size]*j-o[key]-o[size]*k-n
    if(Math.abs(d)<best[i]){candidate[i]=n+d;best[i]=Math.abs(d)}
   }
  }
 }
 return candidate
}
stage.onpointermove=e=>{
 const p=pos(e.clientX,e.clientY)
 cursor(p)
 if(!touches.has(e.pointerId))return
 touches.set(e.pointerId,{x:e.clientX,y:e.clientY})
 if(pinch&&touches.size>1){
  const d=distance(),z=clamp(pinch.z*d.d/pinch.d,.03,10)
  setView({x:d.x-pinch.pos.x*z,y:d.y-pinch.pos.y*z,z});return
 }
 if(!drag)return
 const {mode:m,p:a,o,r}=drag
 let dx=p.x-a.x,dy=p.y-a.y
 if(m==='pan'){setView({...drag.v,x:drag.v.x+e.clientX-drag.x,y:drag.v.y+e.clientY-drag.y});return}
 if(Math.hypot(dx,dy)*view.z<3&&!drag.moved)return
 drag.moved=true
 const box={x:Math.min(p.x,a.x),y:Math.min(p.y,a.y),w:Math.max(1,Math.abs(dx)),h:Math.max(1,Math.abs(dy))}
 if(m==='move'){
  if(!e.altKey)[dx,dy]=magnetic(before.get(o.id),dx,dy)
  for(const f of editable()){const orig=before.get(f.id);if(orig){f.x=orig.x+dx;f.y=orig.y+dy}}
 }else if(m==='resize'){
  const left=drag.handle%2===0,top=drag.handle<2
  const w=Math.max(5,r.w+(left?-dx:dx)),h=e.shiftKey?r.h*w/r.w:Math.max(5,r.h+(top?-dy:dy))
  for(const f of editable()){
   const s=before.get(f.id)
   f.x=r.x+(left?r.w-w:0)+(s.x-r.x)*w/r.w;f.y=r.y+(top?r.h-h:0)+(s.y-r.y)*h/r.h;f.w=s.w*w/r.w;f.h=s.h*h/r.h
  }
 }else if(m==='marquee')drag.r=box
 else if(m==='eraser'){const f=targetAt({target:document.elementFromPoint(e.clientX,e.clientY)||stage});if(f&&!f.locked){objects.delete(f.id);selected.delete(f.id)}}
 else if(m==='pen'){
  if(drag.points.length<20000)drag.points.push(p)
  const rect=bounds(drag.points.map(pt=>({...pt,w:0,h:0})))
  Object.assign(o,rect);o.points=drag.points.map(pt=>[(pt.x-o.x)/o.w,(pt.y-o.y)/o.h])
 }else if(m==='line'||m==='arrow'){
  lineBox(o,a,p);if(m==='arrow')o.to=over(p,o)?.id
 }else if(m!=='comment')Object.assign(o,box)
 paint()
 if(before&&performance.now()-lastPreview>85){
  lastPreview=performance.now();previewObjects(m==='move'||m==='resize'?editable():m==='eraser'?[]:[o])
 }
}
stage.onpointerup=e=>{
 touches.delete(e.pointerId)
 if(touches.size<2)pinch=null
 if(!drag)return
 const {mode:m,o,moved,r}=drag;drag=null
 if(m==='pan'){paint();return}
 if(m==='marquee'){select(all().filter(f=>inside(center(f),r)));return}
 if(o&&m!=='move'){
  if(!moved){
   if(m==='note')Object.assign(o,{w:186,h:172})
   if(['rect','ellipse','diamond','triangle'].includes(m))Object.assign(o,{w:180,h:116})
   if(m==='frame')Object.assign(o,{w:640,h:400,text:'Frame'})
   if(['line','arrow'].includes(m))lineBox(o,o,{x:o.x+170,y:o.y+70})
   if(m==='pen'){o.points=[[0,0],[1,1]]}
  }
  if(m!=='pen'){mode('select');selected=new Set([o.id])}
 }
 commit()
 if(o&&['comment','text','note'].includes(m))editText(o)
 else if(o&&m==='move'&&!moved){
  if(o.type==='comment')show('comments')
  else if(lastTap?.id===o.id&&performance.now()-lastTap.t<420){lastTap=null;editText(o)}
  else lastTap={id:o.id,t:performance.now()}
 }else lastTap=null
}
stage.onpointercancel=stage.onpointerup

stage.oncontextmenu=e=>{e.preventDefault();const o=targetAt(e);if(o)select([o]);show(o?'properties':'more')}
stage.addEventListener('wheel',e=>{
 e.preventDefault();cancelAnimationFrame(animation)
 if(e.shiftKey){setView({...view,x:view.x-e.deltaY,y:view.y-e.deltaX});return}
 zoom(view.z*Math.exp(-e.deltaY*.0017),e.clientX,e.clientY,false);paint()
},{passive:false})

