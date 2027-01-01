'use strict'
// Draft paint stays local until the picker closes. A complete drag is one undo step.
let paintDraft=null
function gradientData(o,v){
 if(Array.isArray(o.stops)){
  const stops=o.stops.slice(0,24).filter(p=>Number.isFinite(p?.at)).map(p=>({
   at:clamp(p.at,0,1),color:validColor(p.color),alpha:Number.isFinite(p.alpha)?clamp(p.alpha,0,1):1
  })).sort((a,b)=>a.at-b.at)
  if(stops.length>1)v.stops=stops
 }
 if(Array.isArray(o.axis)&&o.axis.length===4&&o.axis.every(Number.isFinite))v.axis=o.axis.map(n=>clamp(n,-50,50))
}
function gradientAxis(mode,angle=90){
 const t=(angle-90)*Math.PI/180,x=Math.cos(t)/2,y=Math.sin(t)/2
 return mode==='Radial'?[.5,.5,.5+x,.5+y]:[.5-x,.5-y,.5+x,.5+y]
}
function stopList(o){
 return o.stops||[{at:0,color:o.fill,alpha:1},{at:1,color:validColor(o.second),alpha:1}]
}
function gradientInfo(o){
 if(!o.gradient||o.gradient==='Solid')return {defs:'',paint:o.fill}
 const id='paint'+o.id.replace(/[^a-z0-9]/gi,'')
 const [x,y,u,v]=o.axis||gradientAxis(o.gradient,o.gradientAngle)
 const radial=o.gradient==='Radial',t=radial?'radialGradient':'linearGradient'
 const attrs=radial?'cx="'+x+'" cy="'+y+'" r="'+Math.max(.001,Math.hypot(u-x,v-y))+'"':'x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'"'
 const stops=stopList(o).map(p=>'<stop offset="'+p.at+'" stop-color="'+p.color+'" stop-opacity="'+p.alpha+'"/>').join('')
 return {paint:'url(#'+id+')',defs:'<defs><'+t+' id="'+id+'" '+attrs+'>'+stops+'</'+t+'></defs>'}
}
function painted(o){return paintDraft?.ids.has(o.id)?{...o,...paintDraft.values}:o}
function openPaint(o,key,b){
 const fill=key==='fill',ids=new Set(editable().map(a=>a.id))
 if(!ids.size)return
 const startView={...view}
 let adjusted=false
 let axis=o.axis,mode=fill?o.gradient||'Solid':'Solid',values
 const chip=b.querySelector('.paintChip'),original=chip?.style.background
 primePicker({anchor:b.closest('.rail,aside')||b,color:o[key]||ink,gradients:fill,mode,opacity:o.opacity,angle:o.gradientAngle,second:o.second,stops:fill&&o.gradient!=='Solid'?o.stops:null,
  rotate(n){axis=gradientAxis(mode,n)},
  preview(p){
   if(mode!==p.mode)axis=null
   mode=p.mode
   axis=paintDraft?.manualAxis||axis||gradientAxis(mode,p.angle)
   values={[key]:p.color,opacity:p.opacity}
   if(fill)Object.assign(values,{gradient:mode,second:p.second,gradientAngle:p.angle,stops:mode==='Solid'?undefined:p.stops,axis:mode==='Solid'?undefined:axis,paintFrame:true})
   if(chip)chip.style.background=p.css
   paintDraft={o,ids,values,active:p.active,gradient:fill&&mode!=='Solid'}
   paint()
  },
  finish(){
   paintDraft=null
   if(chip)chip.style.background=original
   if(adjusted)moveView(startView)
   paint()
  }
 },()=>{
  if([...ids].every(id=>selected.has(id)))patch(values,true)
  if(!wide.matches&&panel==='properties')show(panel)
 })
 // Keep the selected object and both handles in the clear part of the workspace.
 const picker=$('.pxPicker').getBoundingClientRect(),box=envelope(o),mid=center(box)
 const left=layers.hidden?12:layers.getBoundingClientRect().right+12
 const right=innerWidth<=680?innerWidth-12:picker.left-12
 const top=innerWidth<=680?128:84,bottom=innerWidth<=680?picker.top-8:innerHeight-130
 const z=Math.max(.03,Math.min(view.z,(right-left-42)/box.w,(bottom-top-42)/box.h))
 const sx=mid.x*z+view.x,sy=mid.y*z+view.y
 const w=box.w*z/2+20,h=box.h*z/2+20
 if(sx-w<left||sx+w>right||sy-h<top||sy+h>bottom||z!==view.z){
  adjusted=true
  moveView({x:(left+right)/2-mid.x*z,y:(top+bottom)/2-mid.y*z,z})
 }
}
function paintChoice(o,key,parent=section){
 const b=row(key==='fill'?'Fill':key==='stroke'?'Stroke':'Text color','palette',()=>openPaint(o,key,b))
 b.querySelector('svg').remove()
 const sample=document.createElement('i')
 sample.style.background=key==='fill'&&o.gradient&&o.gradient!=='Solid'?(o.gradient==='Radial'?'radial-gradient(circle,':'linear-gradient('+(o.gradientAngle??90)+'deg,')+stopList(o).map(p=>p.color+' '+p.at*100+'%').join(',')+')':o[key]||ink
 sample.className='paintChip';b.prepend(sample)
 parent.append(b)
}
function gradientHandles(){
 const {o,values}=paintDraft
 const [a,b,c,d]=values.axis,x=a*o.w,y=b*o.h,u=c*o.w,v=d*o.h,z=view.z
 const line=' d="M'+x+' '+y+'L'+u+' '+v+'"'
 let out='<path'+line+' stroke="#171717" stroke-width="'+3/z+'"/><path'+line+' stroke="white" stroke-width="'+1.5/z+'"/>'
 if(values.stops.length<24)out+='<path'+line+' stroke="transparent" stroke-width="'+12/z+'" data-grad="add" style="cursor:copy"><title>Add gradient stop</title></path>'
 const dot=(x,y,key,color,r)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r/z+'" data-grad="'+key+'" fill="'+color+'" stroke="white" stroke-width="'+2/z+'" style="cursor:move;filter:drop-shadow(0 0 2px #000)"/>'
 out+=dot(x,y,'start','#282828',7)+dot(u,v,'end','#282828',7)
 const length=Math.hypot(u-x,v-y)||1,dx=(v-y)*21/z/length,dy=(x-u)*21/z/length
 values.stops.forEach((s,i)=>{out+=dot(x+(u-x)*s.at+dx,y+(v-y)*s.at+dy,i,s.color,i===paintDraft.active?10:7)})
 return '<g transform="translate('+o.x+' '+o.y+') rotate('+o.angle+' '+o.w/2+' '+o.h/2+')" pointer-events="all">'+out+'</g>'
}
function dragGradient(p){
 if(!paintDraft?.gradient)return
 const {o,values}=paintDraft,c=center(o),q=turn(p.x-c.x,p.y-c.y,-o.angle)
 const x=q.x/o.w+.5,y=q.y/o.h+.5
 const [a,b,u,v]=values.axis
 if(drag.grad==='start'||drag.grad==='end'){
  const axis=drag.grad==='start'?[x,y,u,v]:[a,b,x,y]
  if(Math.hypot(axis[2]-axis[0],axis[3]-axis[1])<.001)return
  paintDraft.manualAxis=axis.map(n=>clamp(n,-50,50))
  window.activePicker.changeAngle((Math.atan2(axis[3]-axis[1],axis[2]-axis[0])*180/Math.PI+450)%360)
 }else{
  const dx=(u-a)*o.w,dy=(v-b)*o.h
  const at=((x-a)*o.w*dx+(y-b)*o.h*dy)/(dx*dx+dy*dy||1)
  if(drag.grad==='add'){window.activePicker.add(at);drag.grad='stop'}
  else window.activePicker.move(at)
 }
}
