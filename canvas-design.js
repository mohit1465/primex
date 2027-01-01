'use strict'
let pages=[{id:'main',name:'Page 1'}],page='main',guides='',paused=0,totalSeconds=300
const fonts=['Inter','Arial','Georgia','Verdana','Trebuchet MS','Courier New','Times New Roman','Impact','Comic Sans MS','system-ui','monospace']
const choices={font:fonts,align:['left','center','right'],layout:['Free','Horizontal','Vertical'],cross:['Start','Center','End'],gradient:['Solid','Linear','Radial'],route:['Straight','Elbow','Curve'],dash:['Solid','Dashed','Dotted'],startHead:['None','Arrow','Circle','Diamond','Bar'],endHead:['None','Arrow','Circle','Diamond','Bar']}
function designData(o,v){
 for(const [k,values] of Object.entries(choices))if(values.includes(o[k]))v[k]=o[k]
 for(const k of ['page','parent'])if(typeof o[k]==='string')v[k]=o[k].slice(0,80)
 for(const k of ['portA','portB'])if([0,1,2,3].includes(o[k]))v[k]=o[k]
 for(const k of ['gap','padding','leading','tracking','gradientAngle','order'])if(Number.isFinite(o[k]))v[k]=clamp(o[k],-1e6,1e6)
 for(const k of ['italic','underline','hug','paintFrame'])v[k]=!!o[k]
 for(const k of ['second','textColor'])if(o[k])v[k]=validColor(o[k])
 if(Array.isArray(o.bends))v.bends=o.bends.filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)).slice(0,100).map(p=>({x:p.x,y:p.y}))
 return v
}
function currentPage(o){return (o.page||'main')===page}
function pageTitle(){return pages.find(p=>p.id===page)?.name||'Page 1'}
function setPages(data){
 pages=[]
 for(const p of data||[])if(p&&typeof p.id==='string'&&!pages.some(x=>x.id===p.id))pages.push({id:p.id.slice(0,80),name:String(p.name).slice(0,64)})
 if(!pages.length)pages.push({id:'main',name:'Page 1'})
}
function openPage(id){
 if(drag||!pages.some(p=>p.id===id))return
 page=id;undo=[];redo=[];selected.clear();ghosts.clear();hide();mode('select');fit(undefined,false);redraw();save()
}
function updatePage(p){
 const i=pages.findIndex(a=>a.id===p.id)
 if(i<0)pages.push(p);else pages[i]=p
 send({type:'page',item:p});openPage(p.id)
}
function pageMenu(){
 info('Current page · '+pageTitle())
 row('New page','plus',()=>ask('New page','Page '+(pages.length+1),name=>{if(name)updatePage({id:uid(),name:name.slice(0,64)})}))
 row('Rename page','pencil',()=>ask('Rename page',pageTitle(),name=>{if(name)updatePage({id:page,name:name.slice(0,64)})}))
 row('Duplicate page','copy',()=>{
  const list=all(),ids=new Map(list.map(a=>[a.id,uid()]))
  updatePage({id:uid(),name:pageTitle()+' copy'})
  edit(()=>{for(const item of list){const a=clone(item);a.page=page;a.id=ids.get(item.id);for(const k of ['from','to','parent'])a[k]=ids.get(item[k]);objects.set(a.id,a)}})
 })
 divider()
 for(const p of pages)row(p.name,'file-text',()=>openPage(p.id)).setAttribute('aria-pressed',p.id===page)
}
function ancestors(o){
 const result=[],seen=new Set([o.id])
 while(o.parent&&objects.has(o.parent)&&!seen.has(o.parent)){
  o=objects.get(o.parent);if(!currentPage(o)||o.type!=='frame')break
  seen.add(o.id);result.push(o)
 }
 return result
}
const descendants=o=>all().filter(a=>ancestors(a).includes(o))
const kids=o=>all().filter(a=>a.parent===o.id&&a!==o).sort((a,b)=>(a.order??a.z)-(b.order??b.z))
function nest(o){
 if(lineObject(o))return
 const parent=all().filter(f=>f.type==='frame'&&f!==o&&!f.hidden&&!ancestors(f).includes(o)&&inside(center(o),f)&&(o.type!=='frame'||f.w*f.h>o.w*o.h)).sort((a,b)=>a.w*a.h-b.w*b.h)[0]
 o.parent=parent?.id
}
function moveChild(a,x,y){
 const dx=x-a.x,dy=y-a.y
 for(const b of [a,...(a.type==='frame'?descendants(a):[])]){b.x+=dx;b.y+=dy}
}
function layoutFrames(){
 const frames=all().filter(a=>a.type==='frame').sort((a,b)=>ancestors(b).length-ancestors(a).length)
 for(const f of frames){
  if(!f.layout||f.layout==='Free')continue
  const horizontal=f.layout==='Horizontal',gap=f.gap??16,pad=f.padding??20
  const list=kids(f).filter(a=>!a.hidden&&!lineObject(a))
  if(!list.length)continue
  const sum=list.reduce((s,a)=>s+(horizontal?a.w:a.h),0)+gap*(list.length-1)
  const cross=Math.max(...list.map(a=>horizontal?a.h:a.w))
  if(f.hug){f.w=(horizontal?sum:cross)+pad*2;f.h=(horizontal?cross:sum)+pad*2}
  let offset=pad
  for(const a of list){
   const t=f.cross==='End'?1:f.cross==='Center'?.5:0
   const space=pad+((horizontal?f.h-a.h:f.w-a.w)-2*pad)*t
   moveChild(a,f.x+(horizontal?offset:space),f.y+(horizontal?space:offset))
   offset+=(horizontal?a.w:a.h)+gap
  }
 }
}
function frameSelection(){
 const list=editable().filter(o=>!lineObject(o)&&!ancestors(o).some(p=>selected.has(p.id)))
 if(!list.length)return
 const b=bounds(list)
 edit(()=>{
  const f=make('frame',b.x-24,b.y-24,b.w+48,b.h+48,{layout:'Horizontal',padding:24,gap:16,hug:true,label:'Auto layout',parent:list[0].parent})
  list.sort((a,b)=>a.x-b.x).forEach((a,i)=>{a.parent=f.id;a.order=i})
  selected=new Set([f.id])
 })
}
function option(label,key,o,initial,shared=false){
 const el=document.createElement('label'),input=document.createElement('select')
 el.textContent=label
 for(const v of choices[key])input.add(new Option(v,v))
 input.value=o[key]||initial
 input.onchange=()=>{patch({[key]:input.value},shared);if(!wide.matches)show('properties')}
 el.append(input);section.append(el)
}
function paintChoice(o,key){
 const b=row(key==='fill'?'Fill':key==='stroke'?'Stroke':'Text color','palette',()=>{
  const fill=key==='fill'
  primePicker({color:o[key]||ink,opacity:o.opacity,gradients:fill,mode:fill?o.gradient:'Solid',second:o.second,angle:o.gradientAngle},p=>{
   patch({[key]:p.color,opacity:p.opacity,...(fill&&o.type==='frame'?{paintFrame:true}:{}),...fill?{gradient:p.mode,second:p.second,gradientAngle:p.angle}:{}},true)
   if(!wide.matches&&panel)show(panel)
  })
 })
 b.querySelector('svg').remove()
 const sample=document.createElement('i')
 sample.style.background=key==='fill'&&o.gradient&&o.gradient!=='Solid'?(o.gradient==='Radial'?'radial-gradient(circle,':'linear-gradient('+(o.gradientAngle??90)+'deg,')+o.fill+','+o.second+')':o[key]||ink
 sample.className='paintChip';b.prepend(sample)
}
function designControls(os,o){
 if(lineObject(o)){
  info('Connector')
  option('Path','route',o,'Straight');option('Stroke style','dash',o,'Solid')
  option('Start','startHead',o,'None');option('End','endHead',o,o.type==='arrow'?'Arrow':'None')
  row('Add bend','plus',()=>edit(()=>insertBend(o,(o.bends||[]).length)))
  if(o.bends?.length)row('Remove last bend','minus',()=>patch({bends:o.bends.slice(0,-1)}))
  if(o.bends?.length)row('Remove bends','minus',()=>patch({bends:[]}))
  paintChoice(o,'stroke');return
 }
 if(os.length>1)row('Wrap in auto layout','layers',frameSelection)
 if(o.type==='frame'){
  info('Auto layout')
  option('Direction','layout',o,'Free')
  if(o.layout&&o.layout!=='Free'){
   option('Alignment','cross',o,'Start')
   const fields=document.createElement('div');fields.className='fields';section.append(fields)
   field(fields,'Gap','gap');field(fields,'Padding','padding')
   row(o.hug?'Use fixed size':'Hug contents','frame',()=>{patch({hug:!o.hug});if(!wide.matches)show('properties')})
  }
 }
 if(o.parent)row('Remove from frame','layers',()=>patch({parent:undefined}))
 if(!['image','pen'].includes(o.type))paintChoice(o,'fill')
 paintChoice(o,'stroke')
 if(!['image','pen','comment'].includes(o.type)){
  divider();info('Typography')
  option('Font','font',o,'Inter',true);option('Align','align',o,['text','frame'].includes(o.type)?'left':'center',true)
  const fields=document.createElement('div');fields.className='fields';section.append(fields)
  field(fields,'Line height %','leading');field(fields,'Letter spacing','tracking')
  for(const k of ['bold','italic','underline'])row(k[0].toUpperCase()+k.slice(1),'type',()=>{patch({[k]:!o[k]},true);if(!wide.matches)show('properties')}).setAttribute('aria-pressed',!!o[k])
  if(o.type!=='text')paintChoice(o,'textColor')
 }
}
function scrub(el,input,o,k){
 const tag=document.createElement('span');tag.textContent=el.firstChild.textContent;el.firstChild.replaceWith(tag)
 tag.className='scrub';tag.title='Drag to adjust · Shift for steps of 10'
 tag.onpointerdown=e=>{
  if(e.button!==0||before)return
  e.preventDefault();tag.setPointerCapture(e.pointerId)
  let value=+input.value,travel=0
  begin()
  const locked=()=>document.pointerLockElement===tag
  let ended=false
  if(e.pointerType==='mouse'){
   try{tag.requestPointerLock?.()?.then(()=>{if(ended&&locked())document.exitPointerLock()}).catch(()=>{})}catch{}
  }
  function change(ev){
   travel+=ev.movementX*(ev.shiftKey?10:ev.altKey?.1:1)
   let n=Math.round(value+travel*.5)
   if(['w','h','size'].includes(k))n=clamp(n,1,20000)
   if(['radius','weight','gap','padding'].includes(k))n=clamp(n,0,500)
   if(k==='opacity')n=clamp(n,0,100)
   if(k==='leading')n=clamp(n,50,500)
   input.value=n
   for(const f of editable()){
    if(f.type==='frame'&&(k==='x'||k==='y'))moveChild(f,k==='x'?n:f.x,k==='y'?n:f.y)
    f[k]=k==='opacity'?n/100:n
   }
   layoutFrames();paint()
  }
  function end(){
   ended=true;if(locked())document.exitPointerLock()
   document.removeEventListener('pointermove',change)
   document.removeEventListener('pointerup',end)
   document.removeEventListener('pointercancel',end)
   window.removeEventListener('blur',end)
   commit()
  }
  document.addEventListener('pointermove',change)
  document.addEventListener('pointerup',end)
  document.addEventListener('pointercancel',end)
  window.addEventListener('blur',end)
 }
}
function gradientInfo(o){
 if(!o.gradient||o.gradient==='Solid')return {defs:'',paint:o.fill}
 const id='paint'+o.id.replace(/[^a-z0-9]/gi,'')
 const t=o.gradient==='Radial'?'radialGradient':'linearGradient'
 return {paint:'url(#'+id+')',defs:'<defs><'+t+' id="'+id+'" gradientTransform="rotate('+((o.gradientAngle??90)-90)+' .5 .5)"><stop stop-color="'+o.fill+'"/><stop offset="1" stop-color="'+validColor(o.second)+'"/></'+t+'></defs>'}
}
const edges=[[0,-1],[1,0],[0,1],[-1,0]]
function port(o,i){
 const [dx,dy]=edges[i]||edges[0],q=turn(dx*o.w/2,dy*o.h/2,o.angle),c=center(o)
 return {x:c.x+q.x,y:c.y+q.y}
}
function nearestPort(o,p){
 const dist=edges.map((_,i)=>{const q=port(o,i);return Math.hypot(q.x-p.x,q.y-p.y)})
 return dist.indexOf(Math.min(...dist))
}
function connectEnd(o,p,end){
 const ref=end?'to':'from',key=end?'portB':'portA'
 let a=over(p,o)
 if(!a)a=all().reverse().find(f=>!f.hidden&&!lineObject(f)&&edges.some((_,i)=>{const q=port(f,i);return Math.hypot(q.x-p.x,q.y-p.y)*view.z<18}))
 o[ref]=a?.id;o[key]=a?nearestPort(a,p):undefined
}
function routePoints(o){
 const a=endpoint(o,false),b=endpoint(o,true)
 return [a,...(o.bends||[]),b]
}
function insertBend(o,i){
 const list=routePoints(o),a=list[i],b=list[i+1]
 o.bends??=[];o.bends.splice(i,0,{x:(a.x+b.x)/2,y:(a.y+b.y)/2})
}
function connector(o,exporting){
 let list=routePoints(o)
 if(o.route==='Elbow'){
  const bend=[list[0]]
  for(const q of list.slice(1)){
   const p=bend.at(-1),x=(p.x+q.x)/2,y=(p.y+q.y)/2
   if(o.portA%2===0)bend.push({x:p.x,y},{x:q.x,y},q)
   else bend.push({x,y:p.y},{x,y:q.y},q)
  }
  list=bend.filter((p,i)=>!i||p.x!==bend[i-1].x||p.y!==bend[i-1].y)
 }
 const pair=p=>p.x+' '+p.y
 let path='M'+pair(list[0]),first=list[1],last=list.at(-2)
 if(!first)return ''
 for(let i=1;i<list.length;i++){
  const p=list[i-1],q=list[i]
  if(o.route!=='Curve'){path+='L'+pair(q);continue}
  const prev=list[i-2]||p,next=list[i+1]||q
  let c={x:p.x+(q.x-prev.x)/6,y:p.y+(q.y-prev.y)/6},d={x:q.x-(next.x-p.x)/6,y:q.y-(next.y-p.y)/6}
  if(list.length===2){
   const dx=q.x-p.x,dy=q.y-p.y
   c={x:p.x+dx/3-dy/4,y:p.y+dy/3+dx/4}
   d={x:q.x-dx/3-dy/4,y:q.y-dy/3+dx/4}
  }
  if(i===1)first=c
  if(i===list.length-1)last=d
  path+='C'+pair(c)+' '+pair(d)+' '+pair(q)
 }
 const width=o.weight,stroke=o.stroke
 function head(p,q,style){
  const angle=Math.atan2(p.y-q.y,p.x-q.x)*180/Math.PI
  const data={Arrow:'M-14 -7L0 0 -14 7',Diamond:'M0 0L-8 6 -16 0 -8 -6Z',Bar:'M0 -8V8',Circle:'M-6 0a6 6 0 1 0 12 0a6 6 0 1 0 -12 0'}
  if(!data[style])return ''
  return '<path d="'+data[style]+'" transform="translate('+pair(p)+') rotate('+angle+')" fill="'+(style==='Circle'?stroke:'none')+'" stroke="'+stroke+'" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round"/>'
 }
 const dash=o.dash==='Dotted'?'.1 '+width*2.4:o.dash==='Dashed'?width*3+' '+width*2:'none'
 return '<path d="'+path+'" fill="none" stroke="'+stroke+'" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="'+dash+'"/>'+head(list[0],first,o.startHead)+head(list.at(-1),last,o.endHead||(o.type==='arrow'?'Arrow':'None'))+(exporting?'':'<path d="'+path+'" stroke="transparent" fill="none" stroke-width="'+Math.max(16/view.z,width)+'"/>')
}
function dots(o){
 const z=view.z
 function dot(p,key,id,extra=false){
  return '<g transform="translate('+p.x+' '+p.y+') scale('+1/z+')"><circle r="'+(extra?5:6)+'" fill="'+(extra?'white':'#397ffc')+'" stroke="'+(extra?'#397ffc':'white')+'" stroke-width="2"/><circle data-'+key+'="'+id+'" r="11" fill="transparent" pointer-events="all" style="cursor:crosshair"/></g>'
 }
 if(lineObject(o)){
  const pts=routePoints(o)
  let s=(o.bends||[]).map((p,i)=>dot(p,'bend',i)).join('')
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i]
   if(Math.hypot(a.x-b.x,a.y-b.y)*z>45)s+=dot({x:(a.x+b.x)/2,y:(a.y+b.y)/2},'insert',i-1,true)
  }
  return s
 }
 if(['pen','comment','frame'].includes(o.type))return ''
 return edges.map(([x,y],i)=>{
  const p=port(o,i),q=turn(x,y,o.angle),d=(i===0?56:24)/z
  return dot({x:p.x+q.x*d,y:p.y+q.y*d},'port',i)
 }).join('')
}
function startConnector(e,p){
 const d=e.target.dataset,o=selection()[0]
 if(!o)return false
 if(d.port!=null){
  begin();const a=port(o,+d.port)
  const line=make('arrow',a.x,a.y,1,1,{from:o.id,portA:+d.port})
  lineBox(line,a,p);drag.mode='arrow';drag.p=a;drag.o=line;return true
 }
 if(d.insert!=null||d.bend!=null){
  begin()
  if(d.insert!=null)insertBend(o,+d.insert)
  drag.mode='bend';drag.bend=Number(d.bend??d.insert);drag.line=o;return true
 }
 return false
}
function extras(){
 const os=selection(),o=os[0],z=view.z
 let out=''
 if(os.length===1&&tool==='select'&&!o.locked&&!typing)out+=dots(o)
 const comps=new Set(os.map(a=>a.component).filter(Boolean))
 if(comps.size)for(const a of all())if(comps.has(a.component)&&!selected.has(a.id)&&!a.hidden){
  const r=envelope(a)
  out+='<rect x="'+r.x+'" y="'+r.y+'" width="'+r.w+'" height="'+r.h+'" stroke="#b79aff" stroke-width="'+2/z+'" stroke-dasharray="'+6/z+'" fill="#b79aff18"/>'
 }
 return '<g pointer-events="none">'+out+guides+'</g>'
}
function alignment(o,dx,dy){
 guides=''
 if(!o||!snap)return
 const r={...o,x:o.x+dx,y:o.y+dy},z=view.z
 let minX=Infinity,minY=Infinity,horizontal='',vertical=''
 const line=(x,y,u,v)=>'<path d="M'+x+' '+y+'L'+u+' '+v+'" stroke="#ff6398" stroke-width="'+1/z+'"/>'
 const badge=(x,y,n)=>'<g transform="translate('+x+' '+y+') scale('+1/z+')"><rect x="-20" y="-10" width="40" height="20" fill="#ff6398" rx="6"/><text y="4" text-anchor="middle" font-size="12" fill="#151515">'+Math.round(n)+'</text></g>'
 for(const a of all()){
  if(a.hidden||lineObject(a)||selected.has(a.id))continue
  for(const t of [0,.5,1])for(const j of [0,.5,1]){
   const x=a.x+a.w*t,y=a.y+a.h*t
   if(Math.abs(x-r.x-r.w*j)<.1)guides+=line(x,Math.min(a.y,r.y),x,Math.max(a.y+a.h,r.y+r.h))
   if(Math.abs(y-r.y-r.h*j)<.1)guides+=line(Math.min(a.x,r.x),y,Math.max(a.x+a.w,r.x+r.w),y)
  }
  for(const flip of [false,true]){
   const x=flip?'y':'x',y=flip?'x':'y',w=flip?'h':'w',h=flip?'w':'h'
   const start=Math.min(r[x]+r[w],a[x]+a[w]),end=Math.max(r[x],a[x]),gap=end-start
   const top=Math.max(a[y],r[y]),bottom=Math.min(a[y]+a[h],r[y]+r[h]),mid=(top+bottom)/2
   if(gap<0||top>bottom)continue
   if(flip&&gap<minY){minY=gap;vertical=line(mid,start,mid,end)+badge(mid,(start+end)/2,gap)}
   if(!flip&&gap<minX){minX=gap;horizontal=line(start,mid,end,mid)+badge((start+end)/2,mid,gap)}
  }
 }
 guides+=horizontal+vertical
}
function locateSelection(){
 const b=$('#locate')
 b.hidden=true
 if(!selected.size||typing||slide>=0)return
 const r=bounds(selection().map(envelope)),z=view.z
 const l=layers.hidden?16:326,t=84,right=innerWidth-(inspector.hidden?16:366),bottom=innerHeight-92
 const x=view.x+r.x*z,y=view.y+r.y*z
 if(x+r.w*z>l&&x<right&&y+r.h*z>t&&y<bottom)return
 const dx=x+r.w*z/2-(l+right)/2,dy=y+r.h*z/2-(t+bottom)/2
 const f=Math.min((right-l-50)/2/Math.abs(dx),(bottom-t-50)/2/Math.abs(dy))
 b.hidden=false;b.style.left=(l+right)/2+dx*f+'px';b.style.top=(t+bottom)/2+dy*f+'px'
 b.style.transform='translate(-50%,-50%) rotate('+Math.atan2(dy,dx)+'rad)'
}
$('#locate').onclick=()=>fit(selection())


const leftTabs=['templates','pages','comments','components','timer']
function syncSwitch(){
 for(const b of $$('#side button'))b.setAttribute('aria-pressed',String(b.dataset.act===panel||b.dataset.act==='layers'&&!layers.hidden&&!leftTabs.includes(panel)))
}
function layerTree(){
 const list=all().reverse(),result=[],seen=new Set()
 function add(o){
  if(seen.has(o))return
  seen.add(o);result.push(o)
  if(o.type==='frame')for(const a of list)if(a.parent===o.id)add(a)
 }
 for(const o of list)if(!o.parent||!objects.has(o.parent))add(o)
 list.forEach(add)
 return result
}
$('#pageName').onclick=()=>show('pages')
const watch=document.createElement('div')
watch.id='watch';watch.className='glass';watch.hidden=true
watch.innerHTML='<div class="dial"><strong></strong><small>Focus</small></div><div class="bar"></div>'
document.body.append(watch)
let watchHidden=false
function durationText(n){return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')}
function refreshWatch(sec){
 watch.hidden=watchHidden||(!deadline&&!paused)
 const n=paused||sec
 watch.style.setProperty('--progress',clamp(n/totalSeconds,0,1)*360+'deg')
 watch.querySelector('strong').textContent=durationText(n)
 watch.querySelector('small').textContent=paused?'Paused':'Focus'
 if($('#timerPreview'))$('#timerPreview').textContent=durationText(n||totalSeconds)
 const b=watch.querySelector('button')
 if(b){b.innerHTML=paused?icon('play'):'Ⅱ';b.title=paused?'Resume':'Pause';b.setAttribute('aria-label',b.title)}
}
function toggleTimer(){
 if(paused)timer(Date.now()+paused*1000)
 else timer(0,true,totalSeconds,Math.max(1,Math.ceil((deadline-Date.now())/1000)))
}
watch.lastElementChild.append(button('Pause','play',toggleTimer),button('Reset','history',()=>timer(Date.now()+totalSeconds*1000)),button('Stop timer','x',()=>timer(0)))
watch.onpointerdown=e=>{
 if(e.target.closest('button'))return
 watch.setPointerCapture(e.pointerId)
 const r=watch.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top
 watch.onpointermove=ev=>{
  if(!watch.hasPointerCapture(ev.pointerId))return
  watch.style.left=clamp(ev.clientX-dx,0,innerWidth-r.width)+'px'
  watch.style.top=clamp(ev.clientY-dy,0,innerHeight-r.height)+'px'
 }
}
function watchMenu(){
 const t=document.createElement('div');t.id='timerPreview';section.append(t)
 const mins=document.createElement('input');mins.type='range';mins.min=1;mins.max=90;mins.value=totalSeconds/60;mins.setAttribute('aria-label','Minutes')
 section.append(mins)
 const b=row('Start '+mins.value+' min','play',()=>{watchHidden=false;timer(Date.now()+mins.value*60000,true,mins.value*60);hide()})
 b.className='primary'
 mins.oninput=()=>{b.lastChild.textContent='Start '+mins.value+' min';if(!deadline&&!paused){totalSeconds=+mins.value*60;t.textContent=durationText(totalSeconds)}}
 if(deadline||paused){row(paused?'Resume':'Pause','timer',()=>{toggleTimer();show('timer')});row('Stop timer','circle-stop',()=>{timer(0);hide()})}
 info('Drag the clock to move it. Everyone in a live session shares the timer.')
 updateTimer()
}
document.addEventListener('keydown',e=>{
 if(e.target.matches('input,textarea,select')||document.querySelector('dialog[open]'))return
 if(e.shiftKey&&e.code==='KeyA'&&selection().length){e.preventDefault();e.stopImmediatePropagation();frameSelection()}
},true)


function movingSet(){return [...new Set(editable().flatMap(o=>o.type==='frame'?[o,...descendants(o)]:[o]))]}
function visibleItem(o){return !o.hidden&&!ancestors(o).some(f=>f.hidden)}
