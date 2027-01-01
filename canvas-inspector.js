'use strict'
Object.assign(icons,{
 bold:'<path stroke-width="3" d="M6 4h7a4 4 0 1 1 0 8H6zM6 12h8a4 4 0 0 1 0 8H6z"/>',
 italic:'<path d="M10 4h9M5 20h9M14 4l-5 16"/>',
 underline:'<path d="M6 4v7a6 6 0 0 0 12 0V4M4 21h16"/>',
 front:'<path d="M3 8V3h13v5M3 8l4-4M3 8l-1-4M3 12v4h5"/><rect x="9" y="9" width="12" height="12" rx="2" fill="currentColor"/>',
 back:'<path d="M9 16v5h12V9h-5"/><rect x="3" y="3" width="12" height="12" rx="2"/>',
 group:'<path d="M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5"/><rect x="7" y="7" width="10" height="10" rx="2"/>',
 ungroup:'<rect x="3" y="3" width="11" height="11" rx="2"/><path d="M17 10h4v11H10v-4"/>',
 leftEdge:'<path d="M4 3v18M8 8h12M8 16h8" stroke-width="2.4"/>',
 midEdge:'<path d="M12 3v18M4 8h16M7 16h10" stroke-width="2.4"/>',
 rightEdge:'<path d="M20 3v18M4 8h12M8 16h8" stroke-width="2.4"/>',
 distribute:'<path d="M3 3v18M21 3v18M8 8v8M16 5v14" stroke-width="2.4"/>'
})
function block(parent,cls,tag='div'){
 const el=document.createElement(tag);el.className=cls;parent.append(el);return el
}
const twoCol=()=>block(section,'fields')
function numbers(...pairs){
 const f=twoCol()
 for(const [label,k] of pairs)field(f,label,k)
 return f
}
let choiceAnchor
function closeChoices(){
 $('.choicePop')?.remove()
 choiceAnchor?.setAttribute('aria-expanded',false)
 choiceAnchor=null
}
document.addEventListener('pointerdown',e=>{
 if(!e.target.closest('.choicePop,.choiceBtn'))closeChoices()
 if(!e.target.closest('#shapesBar,[data-tool=rect]'))shapeBar.hidden=true
},true)
window.addEventListener('resize',closeChoices)
document.addEventListener('scroll',e=>{if(choiceAnchor&&e.target.contains(choiceAnchor)&&Math.abs(choiceAnchor.getBoundingClientRect().top-Number(choiceAnchor.dataset.top))>1)closeChoices()},true)
function option(parent,label,key,o,initial,values=choices[key],shared=false){
 const field=block(parent,'propertyChoice')
 block(field,'','span').textContent=label
 const selectedValue=values.includes(o[key])?o[key]:initial
 const b=button(label,'chevron-down',()=>{
  const open=choiceAnchor===b
  closeChoices()
  if(open)return
  choiceAnchor=b;b.setAttribute('aria-expanded',true)
  const pop=block(document.body,'choicePop')
  pop.setAttribute('role','menu');pop.setAttribute('aria-label',label)
  for(const value of values){
   const item=button(value,'check',()=>{
    closeChoices()
    const changes={[key]:value}
    if(key==='layout'&&value==='Free'){
     for(const k of ['widthMode','heightMode'])if(sizing(o,k==='widthMode'?'w':'h')==='Hug contents')changes[k]='Fixed'
    }
    if(key==='layout'&&value!=='Free'&&o.wrap)changes[value==='Horizontal'?'widthMode':'heightMode']='Fixed'
    patch(changes,shared)
    document.querySelector('.choiceBtn[data-key="'+key+'"]')?.focus({preventScroll:true})
   })
   if(['layout','cross','justify','pinX','pinY'].includes(key)&&glyph[value])item.insertAdjacentHTML('beforeend',icon('layout'+value));item.append(value)
   item.setAttribute('role','menuitemradio');item.setAttribute('aria-checked',String(value===selectedValue))
   if(key==='font')item.style.fontFamily=value
   pop.append(item)
  }
  const r=b.getBoundingClientRect()
  b.dataset.top=r.top
  pop.style.width=Math.max(r.width,160)+'px'
  pop.style.left=clamp(r.left,6,innerWidth-pop.offsetWidth-6)+'px'
  const above=innerHeight-r.bottom<pop.offsetHeight+10&&r.top>innerHeight-r.bottom
  pop.style.maxHeight=Math.min(300,(above?r.top:innerHeight-r.bottom)-12)+'px'
  pop.style.top=(above?r.top-pop.offsetHeight-5:r.bottom+5)+'px'
  const active=pop.querySelector('[aria-checked=true]')||pop.firstChild
  active.focus()
  pop.onkeydown=e=>{
   if(['Escape','Tab'].includes(e.key)){closeChoices();b.focus();e.preventDefault();return}
   const items=[...pop.children],idx=items.indexOf(document.activeElement)
   const next={ArrowUp:idx-1,ArrowDown:idx+1,Home:0,End:items.length-1}[e.key]
   if(next!=null){e.preventDefault();items[(next+items.length)%items.length].focus()}
  }
 })
 b.className='choiceBtn';b.dataset.key=key;b.setAttribute('aria-haspopup','menu');b.setAttribute('aria-expanded','false')
 const glyph={Free:'frame',Horizontal:'arrow-right',Vertical:'arrow-right',Start:'leftEdge',Center:'midEdge',End:'rightEdge','Space between':'distribute'}
 if(['layout','cross','justify','pinX','pinY'].includes(key)){
  const vertical=key==='pinY'||key==='cross'&&o.layout==='Horizontal'||key==='justify'&&o.layout==='Vertical'
  for(const value of values)if(glyph[value])icons['layout'+value]= '<g transform="rotate('+((value==='Vertical'||vertical)?90:0)+' 12 12)">'+icons[glyph[value]]+'</g>'
  if(glyph[selectedValue])b.insertAdjacentHTML('afterbegin',icon('layout'+selectedValue))
 }
 b.lastElementChild.before(selectedValue);b.title=label+' · '+selectedValue;field.append(b)
}
function alignSelection(key,index){
 const size=key==='x'?'w':'h'
 const list=editable().filter(o=>!ancestors(o).some(a=>selected.has(a.id))).sort((a,b)=>a[key]-b[key])
 if(list.length<2)return
 const box=bounds(list),gap=(box[size]-list.reduce((n,o)=>n+o[size],0))/(list.length-1)
 let offset=box[key]
 edit(()=>{
  for(const a of list){
   const pos=index===3?offset:box[key]+(box[size]-a[size])*index/2
   moveChild(a,key==='x'?pos:a.x,key==='y'?pos:a.y)
   offset+=a[size]+gap
  }
 })
}
function alignControls(os){
 for(const key of ['x','y']){
  const line=block(section,'iconLine '+(key==='y'?'vertical':''))
  const labels=key==='x'?['Align left','Center horizontally','Align right','Distribute horizontally']:['Align top','Center vertically','Align bottom','Distribute vertically']
  labels.forEach((label,i)=>{
   const b=button(label,['leftEdge','midEdge','rightEdge','distribute'][i],()=>alignSelection(key,i))
   b.disabled=i===3&&os.length<3;line.append(b)
  })
 }
}
function clearInspector(container){
 if(choiceAnchor&&container.contains(choiceAnchor))closeChoices()
 for(const el of container.querySelectorAll('.inspectorActions,.inspectorFoot'))el.remove()
}
function properties(os,o){
 if(!o){hide();return}
 const container=section.parentElement,header=container.querySelector('.bar')
 const actions=block(header,'inspectorActions')
 // The collapse control always stays at the trailing edge.
 header.insertBefore(actions,header.querySelector('#collapseProps,#close'))
 const lock=os.every(a=>a.locked)
 if(!lock)actions.append(button('Bring to front','front',()=>patch({z:++zIndex})),button('Send to back','back',()=>patch({z:Math.min(...all().map(a=>a.z))-1})))
 actions.append(button(lock?'Unlock':'Lock',lock?'lock':'lock-open',()=>edit(()=>os.forEach(a=>a.locked=!lock))))
 const foot=block(container,'inspectorFoot')
 const grouped=o.group&&os.every(a=>a.group===o.group)
 if(!lock){
  if(os.length>1||grouped)foot.append(button(grouped?'Ungroup':'Group',grouped?'ungroup':'group',()=>patch({group:grouped?'':uid()})))
  foot.append(button(o.component?'Detach component':'Create component','diamond',()=>patch({component:o.component?'':uid()})))
  foot.append(button('Hide layer','eyeOff',()=>{patch({hidden:true});select([]);hide()}))
 }
 foot.append(button('Zoom to selection','maximize',()=>{fit(os);hide()}))
 if(lock){info('Selection locked');return}
 if(os.length===1){
  const name=block(section,'layerName','input')
  name.setAttribute('aria-label','Rename layer');name.placeholder='Layer name';name.value=layerName(o)
  name.onfocus=()=>name.select()
  name.onchange=()=>patch({label:name.value.trim().slice(0,100)})
  name.onkeydown=e=>{if(e.key==='Escape')name.value=layerName(o);if(['Enter','Escape'].includes(e.key))name.blur()}
 }else{
  info(os.length+' layers selected')
  alignControls(os)
  row('Wrap in auto layout','layers',frameSelection)
 }
 divider()
 if(!lineObject(o)){
  info('Position and size')
  numbers(['X','x'],['Y','y'],['Width','w'],['Height','h'])
  const parent=objects.get(o.parent)
  if(parent||autoFrame(o)){
   const modes=twoCol()
   for(const [axis,k,label,dir] of [['w','widthMode','Width sizing','Horizontal'],['h','heightMode','Height sizing','Vertical']]){
    const values=['Fixed']
    if(parent)values.push('Fill container')
    if(autoFrame(o)&&!(o.wrap&&o.layout===dir))values.push('Hug contents')
    option(modes,label,k,o,values.includes(sizing(o,axis))?sizing(o,axis):'Fixed',values)
   }
  }
  if(parent&&!autoFrame(parent)){
   const pins=twoCol()
   option(pins,'Horizontal constraint','pinX',o,'Start')
   option(pins,'Vertical constraint','pinY',o,'Start')
  }
  const limits=block(section,'limits','details')
  block(limits,'','summary').textContent='Min and max size'
  limits.open=dimensionKeys.some(k=>o[k])||sessionStorage.canvasLimits==='open'
  limits.ontoggle=()=>{if(limits.isConnected)sessionStorage.canvasLimits=limits.open?'open':''}
  limits.append(numbers(['Min width','minW'],['Max width','maxW'],['Min height','minH'],['Max height','maxH']))
  for(const input of limits.querySelectorAll('input'))if(+input.value===0){input.value='';input.placeholder='None'}
  if(parent)row('Remove from frame','layers',()=>patch({parent:undefined,widthMode:'Fixed',heightMode:'Fixed'}))
  if(o.type==='frame'){
   divider();info('Auto layout')
   const flow=twoCol()
   option(flow,'Direction','layout',o,'Free')
   if(autoFrame(o)){
    const wrap=button('Wrap','check',()=>patch(o.wrap?{wrap:false}:{wrap:true,[o.layout==='Horizontal'?'widthMode':'heightMode']:'Fixed'}))
    wrap.className='wrapToggle';wrap.setAttribute('aria-pressed',!!o.wrap);wrap.append('Wrap');flow.append(wrap)
    const alignment=twoCol()
    option(alignment,'Distribution','justify',o,'Start');option(alignment,'Align items','cross',o,'Start')
    numbers(['Gap','gap'],['Padding','padding'])
   }
  }
  divider();info('Appearance')
  numbers(['Rotation','angle'],['Opacity %','opacity'])
  if(!['pen','image'].includes(o.type)){
   const fill=twoCol()
   paintChoice(o,'fill',fill)
   if(['rect','frame','note'].includes(o.type))field(fill,'Corner radius','radius')
  }
 }else{
  info('Connector')
  const styles=twoCol()
  option(styles,'Path','route',o,'Straight');option(styles,'Stroke style','dash',o,'Solid')
  option(styles,'Start','startHead',o,'None');option(styles,'End','endHead',o,o.type==='arrow'?'Arrow':'None')
  row('Add bend','plus',()=>edit(()=>insertBend(o,(o.bends||[]).length)))
  if(o.bends?.length)row('Remove last bend','minus',()=>patch({bends:o.bends.slice(0,-1)}))
  if(o.bends?.length)row('Remove bends','minus',()=>patch({bends:[]}))
  field(section,'Opacity %','opacity')
 }
 if(!['image','text','comment'].includes(o.type)){
  const stroke=twoCol()
  paintChoice(o,'stroke',stroke);field(stroke,'Stroke width','weight')
 }
 if(lineObject(o)||['image','pen','comment'].includes(o.type))return
 divider();info('Typography')
 const font=twoCol()
 option(font,'Font','font',o,'Inter',fonts,true);field(font,'Size','size')
 const styles=block(section,'iconLine')
 for(const k of ['bold','italic','underline']){
  const b=button(k[0].toUpperCase()+k.slice(1),k,()=>patch({[k]:!o[k]},true))
  b.setAttribute('aria-pressed',!!o[k]);styles.append(b)
 }
 const text=twoCol()
 option(text,'Text alignment','align',o,['text','frame'].includes(o.type)?'left':'center',choices.align,true)
 if(o.type!=='text')paintChoice(o,'textColor',text)
 numbers(['Line height %','leading'],['Letter spacing','tracking'])
}

const shapes=[['rect','Rectangle','square'],['ellipse','Ellipse','ellipse'],['diamond','Diamond','diamond'],['triangle','Triangle','triangle'],['line','Line','minus'],['arrow','Connector','connect']]
let lastShape=shapes.find(([k])=>k===localStorage.canvasShape)||shapes[0]
const shapeBar=block(document.body,'glass bar')
shapeBar.id='shapesBar';shapeBar.hidden=true
shapeBar.setAttribute('role','toolbar');shapeBar.setAttribute('aria-label','Shapes')
const shapeTool=dock.querySelector('[data-tool=rect]')
shapeTool.innerHTML=icon(lastShape[2])
for(const entry of shapes){
 const [type,label,sym]=entry
 const b=button(label,sym,()=>{
  lastShape=entry;localStorage.canvasShape=type;shapeTool.innerHTML=icon(sym)
  mode(type);shapeBar.hidden=true
 })
 b.dataset.shape=type;shapeBar.append(b)
}
function openShapes(){
 hide();mode(lastShape[0])
 shapeBar.hidden=!shapeBar.hidden
 for(const b of shapeBar.querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.shape===lastShape[0])
 positionShapes()
}
function positionShapes(){
 if(shapeBar.hidden)return
 const r=shapeTool.getBoundingClientRect()
 shapeBar.style.left=clamp(r.left+r.width/2-shapeBar.offsetWidth/2,6,innerWidth-shapeBar.offsetWidth-6)+'px'
 shapeBar.style.bottom=innerHeight-dock.getBoundingClientRect().top+9+'px'
}
window.addEventListener('resize',positionShapes)
dock.addEventListener('scroll',positionShapes)
