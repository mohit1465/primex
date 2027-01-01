'use strict'
const wide=matchMedia('(min-width:1100px)')
const directions=[[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]]
const turn=(x,y,degrees)=>{
 const angle=degrees*Math.PI/180
 return {x:x*Math.cos(angle)-y*Math.sin(angle),y:x*Math.sin(angle)+y*Math.cos(angle)}
}
const lineObject=o=>o.type==='line'||o.type==='arrow'
function envelope(o){
 if(lineObject(o))return bounds(routePoints(o).map(p=>({...p,w:0,h:0})))
 const c=center(o),a=turn(o.w,0,o.angle),b=turn(0,o.h,o.angle)
 const w=Math.abs(a.x)+Math.abs(b.x),h=Math.abs(a.y)+Math.abs(b.y)
 return {x:c.x-w/2,y:c.y-h/2,w,h}
}
function outline(){
 const list=selection()
 if(list.length===1&&!lineObject(list[0]))return {...list[0]}
 if(drag?.mode==='rotate')return {...drag.r,angle:drag.degrees||0}
 return {...bounds(list.map(envelope)),angle:0}
}
function handles(){
 const list=selection(),r=outline(),c=center(r),z=view.z
 const active=tool==='select'&&editable().length===list.length&&!typing
 const touch=innerWidth<760||matchMedia('(pointer:coarse)').matches
 const hit=touch?36:22,size=touch?14:10
 function grip(x,y,id,cursor,round=false){
  return '<g transform="translate('+x+' '+y+') scale('+1/z+')" pointer-events="none"><rect x="'+(-size/2)+'" y="'+(-size/2)+'" width="'+size+'" height="'+size+'" rx="'+(round?10:2)+'" stroke="#367df0" stroke-width="1.7" fill="white"/><circle data-handle="'+id+'" r="'+hit/2+'" fill="transparent" pointer-events="all" style="cursor:'+cursor+'"/></g>'
 }
 if(list.length===1&&lineObject(list[0])){
  if(!active)return ''
  return [false,true].map((end,i)=>{const p=endpoint(list[0],end);return grip(p.x,p.y,9+i,'crosshair',true)}).join('')
 }
 let s='<g transform="translate('+c.x+' '+c.y+') rotate('+r.angle+')" pointer-events="none"><rect x="'+(-r.w/2)+'" y="'+(-r.h/2)+'" width="'+r.w+'" height="'+r.h+'" fill="none" stroke="#5798ff" stroke-width="'+1.6/z+'"/>'
 if(active){
  const top=-r.h/2,knob=top-(touch?46:32)/z
  s+='<path d="M0 '+top+'V'+knob+'" stroke="#5798ff" stroke-width="'+1.5/z+'"/>'
  s+='<g transform="translate(0 '+knob+') scale('+1/z+')"><circle r="11" fill="white" stroke="#367df0" stroke-width="1.5"/><path d="M5 -1A5.2 5.2 0 1 0 4 3M5 -6V-1H0" stroke="#285fba" fill="none" stroke-width="1.6"/><circle data-handle="8" r="'+hit*.6+'" pointer-events="all" style="cursor:grab" fill="transparent"/></g>'
  directions.forEach(([x,y],i)=>{
   if((!x&&r.w*z<hit*2)||(!y&&r.h*z<hit*2))return
   const cursor=['nwse','ns','nesw','ew'][((i+Math.round(r.angle/45))%4+4)%4]
   s+=grip(x*r.w/2,y*r.h/2,i,cursor+'-resize')
  })
 }
 return s+'</g>'
}
function transformSelection(p,e){
 const {r,handle:i,p:a}=drag,c=center(r)
 if(i>=9){
  const line=selection()[0],other=endpoint(line,i===9)
  if(line.type==='arrow')connectEnd(line,p,i===10)
  lineBox(line,i===9?p:other,i===9?other:p);return
 }
 const rotate=i===8
 let delta=0,w=r.w,h=r.h,shift={x:0,y:0}
 if(rotate){
  delta=(Math.atan2(p.y-c.y,p.x-c.x)-Math.atan2(a.y-c.y,a.x-c.x))*180/Math.PI
  if(e.shiftKey)delta=Math.round((delta+r.angle)/15)*15-r.angle
  drag.degrees=delta
 }else{
  const [x,y]=directions[i],d=turn(p.x-a.x,p.y-a.y,-r.angle)
  const multiplier=e.altKey?2:1
  w=x?Math.max(4,r.w+x*d.x*multiplier):r.w
  h=y?Math.max(4,r.h+y*d.y*multiplier):r.h
  if(e.shiftKey){
   const factor=Math.abs(w-r.w)>Math.abs(h-r.h)?w/r.w:h/r.h
   w=r.w*factor;h=r.h*factor
  }
  if(!e.altKey)shift=turn(x*(w-r.w)/2,y*(h-r.h)/2,r.angle)
 }
 const mapPoint=q=>{
  const v=turn((q.x-c.x)*w/r.w,(q.y-c.y)*h/r.h,delta)
  return {x:c.x+shift.x+v.x,y:c.y+shift.y+v.y}
 }
 for(const f of editable()){
  const o=before.get(f.id);if(!o)continue
  if(lineObject(o)){
   const pt=(x,y)=>mapPoint({x:o.x+x*o.w,y:o.y+y*o.h})
   lineBox(f,pt(o.ax,o.ay),pt(o.bx,o.by));continue
  }
  const q=mapPoint(center(o))
  f.w=o.w*w/r.w;f.h=o.h*h/r.h;f.x=q.x-f.w/2;f.y=q.y-f.h/2
  f.angle=((o.angle+delta+540)%360)-180
 }
 if(!inspector.hidden&&selection().length){
  const item=selection()[0]
  for(const field of props.querySelectorAll('input[data-key]')){
   const key=field.dataset.key
   if(['w','h','x','y','angle'].includes(key))field.value=Math.round(item[key])
  }
 }
 const label=$('#measure')
 label.hidden=false
 label.textContent=rotate?Math.round(r.angle+delta)+'°':Math.round(w)+' × '+Math.round(h)
 label.style.left=clamp(e.clientX+18,8,innerWidth-125)+'px'
 label.style.top=clamp(e.clientY-51,8,innerHeight-50)+'px'
}
let typing=null
const inline=$('#inlineText')
function positionText(){
 if(!typing)return
 const o=objects.get(typing.id)
 if(!o){finishText(false);return}
 const plain=o.type==='text',frame=o.type==='frame',z=view.z
 const width=Math.min(innerWidth-26,Math.max(40,(o.w-(plain?0:18))*z)),font=Math.max(6,o.size*z)
 const style=inline.style
 style.width=width+'px';style.fontSize=font+'px';style.fontWeight=o.bold?'700':'500'
 style.fontFamily=o.font||'Inter';style.letterSpacing=(o.tracking||0)*z+'px';style.fontStyle=o.italic?'italic':'normal';style.textDecoration=o.underline?'underline':'none';style.lineHeight=(o.leading||124)/100;style.textAlign=o.align||(plain||frame?'left':'center');style.height='0px'
 const h=Math.min(Math.max(110,innerHeight*.46),Math.max(inline.scrollHeight,font*1.24))
 style.height=h+'px';style.overflowY='auto';style.maxHeight=Math.max(110,innerHeight*.46)+'px'
 const c=center(o)
 const offset=turn(frame?3*z:0,plain||frame?(h-o.h*z)/2+(frame?8*z:0):0,o.angle)
 style.left=view.x+c.x*z+offset.x-width/2+'px';style.top=view.y+c.y*z+offset.y-h/2+'px'
 style.transform='rotate('+o.angle+'deg)'
}
function editText(o){
 if(!o||o.locked||['pen','line','arrow','image'].includes(o.type))return
 if(o.type==='comment'){ask('Comment',o.text,t=>edit(()=>o.text=t));return}
 if(typing)finishText(true)
 cancelAnimationFrame(animation)
 hide()
 const prior=innerWidth<760?{...view}:null
 if(prior){
  const z=clamp(20/o.size,.1,Math.max(16/o.size,(innerWidth-36)/o.w))
  const c=center(o)
  setView({z,x:innerWidth/2-c.x*z,y:innerHeight*.32-c.y*z})
 }
 selected=new Set([o.id])
 typing={id:o.id,original:o.text,prior}
 paint();context.hidden=true
 const text=[...world.querySelectorAll('[data-id]')].find(el=>el.dataset.id===o.id)?.querySelector('text')
 inline.style.color=o.type==='text'?o.fill:text?.getAttribute('fill')||ink
 inline.value=o.text;inline.hidden=false
 document.body.classList.add('writing')
 positionText();inline.focus({preventScroll:true});inline.select()
}
function finishText(keep){
 if(!typing)return
 const o=objects.get(typing.id),value=inline.value,original=typing.original
 const prior=typing.prior;typing=null;inline.hidden=true;if(prior)setView(prior);document.body.classList.remove('writing')
 if(keep&&o&&!o.locked&&value!==original){
  edit(()=>{
   o.text=value
   if(o.type==='text')o.h=Math.max(o.size*1.25,wrapped(o).length*o.size*(o.leading||124)/100)
  })
 }else redraw()
}
inline.oninput=positionText
inline.onblur=()=>finishText(true)
inline.onkeydown=e=>{
 e.stopPropagation()
 if(e.isComposing)return
 if(e.key==='Escape'||(e.key==='Enter'&&!e.shiftKey)){
  e.preventDefault();finishText(e.key!=='Escape')
 }
}
document.addEventListener('pointerdown',e=>{
 if(!typing||e.target===inline)return
 if(e.target.closest('#editActions')){e.preventDefault();return}
 if(typing.prior&&stage.contains(e.target)){e.preventDefault();e.stopPropagation()}
 finishText(true)},true)
window.addEventListener('resize',positionText)
window.addEventListener('pagehide',()=>finishText(true))
const measure=document.createElement('canvas').getContext('2d')
function wrapped(o){
 measure.font=(o.italic?'italic ':'')+(o.bold?700:500)+' '+o.size+'px '+(o.font||'Inter')+', Arial, sans-serif';measure.letterSpacing=(o.tracking||0)+'px'
 const max=Math.max(40,o.w-(o.type==='text'?0:18)),lines=[]
 for(const para of o.text.split('\n')){
  let chunk=''
  for(const word of para.split(/(\s+)/)){
   if(chunk&&measure.measureText(chunk+word).width>max){lines.push(chunk.trimEnd());chunk=''}
   if(measure.measureText(word).width>max){
    for(const letter of word){
     if(chunk&&measure.measureText(chunk+letter).width>max){lines.push(chunk);chunk=''}
     chunk+=letter
    }
   }else chunk+=word
  }
  lines.push(chunk)
 }
 return lines
}

const layers=$('#layerPanel'),inspector=$('#inspector'),layerList=$('#layerList'),props=$('#propertyList')
function panelLayout(){
 layers.hidden=!wide.matches||localStorage.canvasLayers==='off'
 inspector.hidden=!wide.matches||localStorage.canvasProps==='off'
 document.body.classList.toggle('hasLayers',!layers.hidden)
 document.body.classList.toggle('hasProps',!inspector.hidden)
 if(typeof syncSwitch==='function')syncSwitch()
 $('#toggleProps').setAttribute('aria-pressed',String(!inspector.hidden))
}
function togglePanel(left,force){
 const key=left?'canvasLayers':'canvasProps'
 localStorage[key]=force||localStorage[key]==='off'?'on':'off'
 panelLayout();refreshPanels()
}
let layerAnchor=null
const foldedLayers=new Set()
function layerEntries(term){
 const list=all().reverse(),entries=[],seen=new Set()
 const parents=new Map()
 for(const item of list){
  const parent=objects.get(item.parent)
  const id=parent?.type==='frame'&&currentPage(parent)?parent.id:null
  if(!parents.has(id))parents.set(id,[])
  parents.get(id).push(item)
 }
 function visit(items,level){
  const groups=new Map()
  for(const o of items)if(o.group){
   if(!groups.has(o.group))groups.set(o.group,[])
   groups.get(o.group).push(o)
  }
  for(const o of items){
   if(seen.has(o))continue
   const key=o.parent+'|'+o.group
   const members=groups.get(o.group)||[o]
   const grouped=members.length>1
   if(grouped&&!term)entries.push({key,members,level})
   for(const item of members){
    seen.add(item)
    if(!term&&grouped&&foldedLayers.has(key))continue
    const depth=level+Number(grouped)
    const children=parents.get(item.id)
    if(!term||(layerName(item)+' '+item.text).toLowerCase().includes(term))entries.push({o:item,level:term?0:depth,children})
    if(children&&(!foldedLayers.has(item.id)||term))visit(children,depth+1)
   }
  }
 }
 visit(parents.get(null)||[],0)
 return entries
}
function foldControl(key){
 const closed=foldedLayers.has(key)
 const b=button(closed?'Expand':'Collapse','chevron-down',()=>{
  if(closed)foldedLayers.delete(key);else foldedLayers.add(key)
  renderLayers()
 })
 b.className='fold';b.setAttribute('aria-expanded',String(!closed));return b
}
function renderLayers(){
 const mobile=!wide.matches,layerList=mobile?$('#mobileList'):$('#layerList')
 if(!layerList)return
 const search=mobile?$('#mobileFilter'):$('#filterLayers')
 $('#pageName').textContent=pageTitle()+'  ▾'
 const scroll=layerList.scrollTop
 layerList.replaceChildren()
 const term=search.value.toLowerCase().trim(),entries=layerEntries(term)
 const visible=entries.map(e=>e.o).filter(Boolean)
 function pick(e,items){
  mode('select')
  if(items.some(a=>a.hidden))edit(()=>items.forEach(a=>a.hidden=false))
  const o=items[0],add=e.ctrlKey||e.metaKey
  const next=add?new Set(selected):new Set()
  const start=visible.indexOf(layerAnchor),end=visible.indexOf(o)
  if(e.shiftKey&&start>=0&&end>=0){
   for(const item of visible.slice(Math.min(start,end),Math.max(start,end)+1))next.add(item.id)
  }else{
   layerAnchor=o
   const remove=add&&items.every(a=>next.has(a.id))
   for(const a of items)if(remove)next.delete(a.id);else next.add(a.id)
  }
  select([...next].map(id=>objects.get(id)).filter(Boolean))
  const p=center(o),x=view.x+p.x*view.z,y=view.y+p.y*view.z
  if(mobile||term||x<335||x>innerWidth-360||y<96||y>innerHeight-125)fit(items)
  if(mobile&&!add&&!e.shiftKey)hide()
 }
 for(const {o,key,members,children,level} of entries){
  const row=document.createElement('div')
  row.className='layerRow';row.style.paddingLeft=Math.min(70,level*15)+'px'
  if(members){
   const b=button('Select group','group',e=>pick(e,members))
   b.append('Group · '+members.length)
   row.classList.toggle('chosen',members.every(a=>selected.has(a.id)))
   row.append(foldControl(key),b);layerList.append(row);continue
  }
  const label=layerName(o)
  if(children&&!term)row.append(foldControl(o.id))
  row.draggable=!o.locked
  row.ondragstart=e=>{
   e.dataTransfer.setData('application/x-primex-layer',o.id)
   e.dataTransfer.effectAllowed='move'
  }
  row.ondragover=e=>{
   if(!e.dataTransfer.types.includes('application/x-primex-layer'))return
   e.preventDefault()
   const rect=row.getBoundingClientRect()
   const y=(e.clientY-rect.top)/rect.height
   row.dataset.drop=o.type==='frame'&&y>.24&&y<.76?'inside':y<.5?'above':'below'
  }
  row.ondragleave=e=>{if(!row.contains(e.relatedTarget))delete row.dataset.drop}
  row.ondrop=e=>{
   e.preventDefault()
   const a=objects.get(e.dataTransfer.getData('application/x-primex-layer'))
   const below=row.dataset.drop==='below',into=row.dataset.drop==='inside'
   delete row.dataset.drop
   if(!a||a===o||a.locked)return
   if(into){
    if(ancestors(o).includes(a)||lineObject(a)||o.locked)return toast('Cannot nest that layer here.')
    edit(()=>{
     a.parent=o.id;a.order=++zIndex
     moveChild(a,o.x+24,o.y+40)
    })
    return
   }
   if((a.type==='frame')!==(o.type==='frame'))return toast('Frames stay behind the other layers.')
   const ordered=all().reverse().filter(f=>f!==a)
   const i=ordered.indexOf(o)+(below?1:0)
   const hi=ordered[i-1]?.z,lo=ordered[i]?.z
   edit(()=>{
    if(hi!=null&&lo!=null&&hi<=lo){
     ordered.splice(i,0,a)
     for(const f of ordered.reverse())f.z=++zIndex
    }else a.z=hi==null?++zIndex:lo==null?hi-1:(hi+lo)/2
   })
  }
  row.classList.toggle('chosen',selected.has(o.id))
  const b=button(label,({rect:'square',text:'type',comment:'message-square',pen:'pencil',arrow:'connect',line:'minus'})[o.type]||o.type,e=>pick(e,[o]))
  const text=document.createElement('span');text.textContent=label;b.append(text)
  row.append(b,button(o.locked?'Unlock':'Lock',o.locked?'lock':'lock-open',()=>edit(()=>o.locked=!o.locked)),button(o.hidden?'Show layer':'Hide layer',o.hidden?'eyeOff':'eye',()=>edit(()=>{o.hidden=!o.hidden;if(o.hidden)selected.delete(o.id)})))
  layerList.append(row)
 }
 if(!entries.length)block(layerList,'','p').textContent=term?'No matching layers':'No layers yet'
 $('#layerCount').textContent=visible.length
 layerList.scrollTop=scroll
}
function refreshPanels(){
 if(!wide.matches){if(panel==='properties')show(panel);return}
 if(!layers.hidden)renderLayers()
 if(inspector.hidden)return
 const key=JSON.stringify([...selected])
 const scroll=props.dataset.selection===key?props.scrollTop:0
 props.dataset.selection=key
 const old=section
 clearInspector(inspector);section=props;props.replaceChildren()
 const os=selection(),o=os[0]
 try{
  if(!o){
   info('Board')
   row(boardName,'file-text',()=>show('menu'))
   row('Background dots',grid?'check':'grid-2x2',()=>{grid=!grid;stage.classList.toggle('clean',!grid);refreshPanels()})
   row('Smart snapping',snap?'check':'pin',()=>{snap=!snap;refreshPanels()})
   divider();info('Insert')
   row('Templates','layout-grid',()=>show('templates'))
   row('Components','diamond',()=>show('components'))
   row('Image','image',()=>$('#imageFile').click())
   divider();row('Export board','download',()=>show('export'))
  }else properties(os,o)
 }finally{section=old}
 props.scrollTop=scroll
}
Object.assign(icons,{
 eye:'<path d="M2 12Q12 -4 22 12Q12 28 2 12Z"/><circle cx="12" cy="12" r="3"/>',
 eyeOff:'<path d="M3 3l18 18M2 12q4-6 7-6m4 0q6 0 9 6l-3 4m-4 2Q7 21 2 12"/>'
})
function connectSearch(input){
 input.oninput=renderLayers
 input.onkeydown=e=>{
  if(e.key==='Enter')$('#'+(wide.matches?'layerList':'mobileList')+' .layerRow button:not(.fold)')?.click()
  if(e.key==='Escape'){input.value='';renderLayers();input.blur()}
 }
}
function mobileLayers(){
 const field=block(section,'field','label')
 field.innerHTML=icon('search')
 const input=block(field,'','input');input.id='mobileFilter';input.placeholder='Filter layers'
 input.setAttribute('aria-label','Filter layers')
 block(section,'','div').id='mobileList'
 connectSearch(input);renderLayers()
}
function findOnBoard(){
 show('layers')
 const input=$(wide.matches?'#filterLayers':'#mobileFilter')
 input.focus();input.select()
}
connectSearch($('#filterLayers'))

$('#collapseLayers').onclick=()=>togglePanel(true)
$('#collapseProps').onclick=$('#toggleProps').onclick=()=>togglePanel(false)
wide.onchange=()=>{hide();panelLayout();refreshPanels()}
panelLayout()


$('#editActions button:first-child').onclick=()=>finishText(false)
$('#editActions button:last-child').onclick=()=>finishText(true)
