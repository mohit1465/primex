'use strict'
const dimensionKeys=['minW','maxW','minH','maxH']
const axisModes=['Fixed','Fill container','Hug contents']
const pins=['Start','Center','End','Stretch','Scale']
Object.assign(choices,{widthMode:axisModes,heightMode:axisModes,pinX:pins,pinY:pins,justify:['Start','Center','End','Space between']})
const autoFrame=f=>f?.type==='frame'&&f.layout&&f.layout!=='Free'
const sizing=(o,k)=>o[k==='w'?'widthMode':'heightMode']||(o.hug?'Hug contents':'Fixed')
const low=(o,k)=>Math.max(1,o[k==='w'?'minW':'minH']||1)
const bounded=(o,k,n)=>clamp(n,low(o,k),Math.max(low(o,k),o[k==='w'?'maxW':'maxH']||1e6))

// Share the space remaining after fixed sizes and gaps. Freeze any item that hits a bound.
function distributeFill(list,axis,space){
 let pending=[]
 for(const a of list){
  if(sizing(a,axis)==='Fill container')pending.push(a)
  else space-=a[axis]
 }
 while(pending.length){
  const size=space/pending.length
  const frozen=pending.filter(a=>low(a,axis)>size)
  if(!frozen.length)frozen.push(...pending.filter(a=>bounded(a,axis,size)<size))
  if(!frozen.length){for(const a of pending)a[axis]=size;break}
  for(const a of frozen){a[axis]=bounded(a,axis,size);space-=a[axis]}
  pending=pending.filter(a=>!frozen.includes(a))
 }
}
function flow(f,children){
 const horizontal=f.layout==='Horizontal',main=horizontal?'w':'h',cross=horizontal?'h':'w'
 const gap=Math.max(0,f.gap??16),pad=Math.max(0,f.padding??20)
 const list=children.filter(a=>!a.hidden&&!lineObject(a))
 if(!list.length)return
 const basis=(a,k)=>sizing(a,k)==='Fill container'?low(a,k):a[k]
 if(sizing(f,main)==='Hug contents'&&!f.wrap)f[main]=bounded(f,main,list.reduce((n,a)=>n+basis(a,main),2*pad+gap*(list.length-1)))
 const available=Math.max(1,f[main]-2*pad)
 const rows=[]
 let used=0
 for(const a of list){
  const length=basis(a,main)
  if(!rows.length||(f.wrap&&used+gap+length>available+.001)){rows.push([]);used=0}
  const line=rows.at(-1)
  used+=length+(line.length?gap:0);line.push(a)
 }
 const sizes=rows.map(line=>Math.max(...line.map(a=>basis(a,cross))))
 const required=sizes.reduce((n,h)=>n+h,0)+gap*(sizes.length-1)
 if(sizing(f,cross)==='Hug contents')f[cross]=bounded(f,cross,required+2*pad)
 const free=Math.max(0,f[cross]-2*pad-required)
 let y=pad
 rows.forEach((line,i)=>{
  distributeFill(line,main,available-gap*(line.length-1))
  const height=sizes[i]+free/rows.length
  const extra=Math.max(0,available-line.reduce((n,a)=>n+a[main],0)-gap*(line.length-1))
  const spacing=gap+(f.justify==='Space between'&&line.length>1?extra/(line.length-1):0)
  let x=pad+(f.justify==='Center'?extra/2:f.justify==='End'?extra:0)
  for(const a of line){
   if(sizing(a,cross)==='Fill container')a[cross]=bounded(a,cross,height)
   const start=y+(height-a[cross])*(f.cross==='End'?1:f.cross==='Center'?.5:0)
   moveChild(a,f.x+(horizontal?x:start),f.y+(horizontal?start:x))
   x+=a[main]+spacing
  }
  y+=height+gap
 })
}
function constrain(f,child){
 const base=before?.get(f.id),old=before?.get(child.id)
 if(!base||!old||old.parent!==f.id)return
 for(const [axis,key,pin] of [['w','x','pinX'],['h','y','pinY']]){
  const anchor=child[pin]||'Start',delta=f[axis]-base[axis]
  const fill=sizing(child,axis)==='Fill container'
  if(!delta&&f[key]===base[key]&&!fill)continue
  const offset=old[key]-base[key],ratio=f[axis]/Math.max(1,base[axis])
  let position=offset
  if(fill){position=0;child[axis]=bounded(child,axis,f[axis])}
  else if(anchor==='Stretch')child[axis]=bounded(child,axis,old[axis]+delta)
  else if(anchor==='Scale'){position=offset*ratio;child[axis]=bounded(child,axis,old[axis]*ratio)}
  else if(anchor==='Center')position+=delta/2
  else if(anchor==='End')position+=delta
  child[key]=f[key]+position
 }
}
function layoutFrames(){
 const items=all(),index=new Map()
 for(const item of items){
  if(lineObject(item))continue
  for(const k of ['w','h'])item[k]=bounded(item,k,item[k])
  if(item.parent){
   if(!index.has(item.parent))index.set(item.parent,[])
   index.get(item.parent).push(item)
  }
 }
 const frames=items.filter(f=>f.type==='frame'&&index.has(f.id)).sort((a,b)=>ancestors(a).length-ancestors(b).length)
 for(const list of index.values())list.sort((a,b)=>(a.order??a.z)-(b.order??b.z))
 // Measure nested content first, then allocate each parent's available space.
 for(const f of [...frames].reverse())if(autoFrame(f))flow(f,index.get(f.id))
 const passes=Math.max(2,...frames.map(f=>ancestors(f).length+2))
 for(let pass=0;pass<passes;pass++){
  let resized=false
  for(const f of frames){
   const w=f.w,h=f.h
   if(autoFrame(f))flow(f,index.get(f.id))
   else for(const a of index.get(f.id))constrain(f,a)
   if(f.w!==w||f.h!==h)resized=true
  }
  if(!resized)break
 }
}

function fixedOnResize(o,k){
 if(k==='w'||k==='h')o[k==='w'?'widthMode':'heightMode']='Fixed'
}
