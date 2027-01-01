'use strict'
const voter=localStorage.canvasVoter||(localStorage.canvasVoter=uid())
let section=$('aside section')
function hide(){panel='';side.hidden=true;side.classList.remove('leftPane');syncSwitch()}
function row(label,sym,fn,danger=false){
 const b=button(label,sym,fn),s=document.createElement('span');s.textContent=label;b.append(s)
 if(danger)b.className='danger'
 section.append(b);return b
}
function info(t){const p=document.createElement('p');p.textContent=t;section.append(p)}
function divider(){section.append(document.createElement('hr'))}
function patch(values,shared=false){
 edit(()=>{
  for(const o of editable()){
   if(o.type==='frame'&&('x' in values||'y' in values))moveChild(o,values.x??o.x,values.y??o.y)
   Object.assign(o,values)
   if(shared&&o.component)for(const a of objects.values())if(a.component===o.component&&!a.locked)Object.assign(a,values)
  }
 })
}
function field(parent,label,k){
 const el=document.createElement('label'),input=document.createElement('input'),o=selection()[0]
 el.textContent=label;input.dataset.key=k;input.type=k==='fill'||k==='stroke'?'color':'number';input.value=input.type==='color'?o[k]:Math.round((o[k]??({gap:16,padding:20,leading:124}[k]||0))*(k==='opacity'?100:1))
 input.onchange=()=>{
  let v=input.type==='color'?input.value:Number(input.value)
  if(k==='opacity')v=clamp(v/100,0,1)
  if(['w','h','size'].includes(k))v=clamp(v,1,20000)
  if(k==='leading')v=clamp(v,50,500);if(['gap','padding','radius','weight'].includes(k))v=clamp(v,0,500)
  patch({[k]:v},!['x','y','w','h','angle'].includes(k))
 }
 el.append(input);parent.append(el);if(input.type==='number')scrub(el,input,o,k)
}
function colors(parent){
 for(const c of palette){
  const b=document.createElement('button');b.title=c;b.setAttribute('aria-label','Color '+c);b.className='swatch';b.style.setProperty('--c',c)
  b.onclick=()=>{color=c;penColor=c;const o=selection()[0];if(o)patch(['arrow','pen','line'].includes(o.type)?{stroke:c}:{fill:c,gradient:'Solid'},true)}
  parent.append(b)
 }
}
function remove(){edit(()=>{for(const o of editable()){if(o.type==='frame')for(const a of descendants(o))objects.delete(a.id);objects.delete(o.id)};selected.clear()});hide()}
function copy(){clip=[...new Set(selection().flatMap(a=>[a,...(a.type==='frame'?descendants(a):[])]))].map(clone)}
function paste(){
 if(!clip.length)return
 const map=new Map(clip.map(o=>[o.id,uid()]))
 edit(()=>{
  selected.clear()
  for(const item of clip){
   const o=clone(item);o.id=map.get(item.id);o.page=page;o.parent=map.get(item.parent)||undefined;o.z=++zIndex;o.x+=30;o.y+=30;o.locked=false
   if(o.group){if(!map.has(o.group))map.set(o.group,uid());o.group=map.get(o.group)}
   for(const key of ['from','to'])if(map.has(o[key]))o[key]=map.get(o[key]);else if(!currentPage(item))delete o[key]
   objects.set(o.id,o);selected.add(o.id)
  }
 });copy()
}
function duplicate(){copy();paste()}
function contextual(){
 context.replaceChildren()
 const os=selection(),o=os[0];context.hidden=!o
 if(!o)return
 function add(label,sym,fn){context.append(button(label,sym,fn))}
 if(o.locked){add('Unlock','lock-open',()=>edit(()=>o.locked=false));return}
 if(!['image','arrow','pen','line'].includes(o.type))add('Edit text','type',()=>editText(o))
 if(o.type==='note')add(o.votes?.includes(voter)?'Remove vote':'Vote','star',()=>edit(()=>{o.votes=o.votes?.includes(voter)?o.votes.filter(id=>id!==voter):[...(o.votes||[]),voter]}))
 add('Color','palette',()=>show('color'))
 add('Properties','sliders-horizontal',()=>show('properties'))
 add('Duplicate','copy',duplicate)
 add('Delete','trash-2',remove)
}
function layerName(o){return o.label||o.text||o.type[0].toUpperCase()+o.type.slice(1)}
function properties(os,o,name){
  if(!o){hide();return}
  const fields=document.createElement('div');fields.className='fields';section.append(fields)
  for(const [label,k] of [['X','x'],['Y','y'],['Width','w'],['Height','h'],['Rotation','angle'],['Opacity %','opacity'],['Line width','weight'],['Corner radius','radius'],['Text size','size']])field(fields,label,k)
  designControls(os,o)
  row('Rename layer','pencil',()=>ask('Layer name',o.label||'',label=>patch({label})))
  row('Bring to front','chevron-up',()=>patch({z:++zIndex}))
  row('Send to back','chevron-down',()=>patch({z:Math.min(...all().map(a=>a.z))-1}))
  row('Lock','lock',()=>{patch({locked:true});hide()})
  row('Zoom to selection','maximize',()=>{fit(os);hide()})
  row('Hide layer','circle-dot',()=>{patch({hidden:true});select([]);hide()})
  if(os.length>1||o.group)row(o.group?'Ungroup':'Group','layers',()=>{patch({group:o.group?'':uid()});show(name)})
  if(os.length>2)for(const [k,size] of [['x','w'],['y','h']])row('Distribute '+(k==='x'?'horizontally':'vertically'),'sliders-horizontal',()=>edit(()=>{
   const list=editable().sort((a,b)=>a[k]-b[k])
   if(list.length<3)return
   const gap=(bounds(list)[size]-list.reduce((n,a)=>n+a[size],0))/(list.length-1)
   let start=list[0][k]
   for(const a of list){a[k]=start;start+=a[size]+gap}
  }))
  if(os.length>1){
   for(const [label,k,size,factor] of [['Align left','x','w',0],['Center horizontally','x','w',.5],['Align top','y','h',0],['Center vertically','y','h',.5]])row(label,'sliders-horizontal',()=>edit(()=>{
    const b=bounds(os);for(const a of editable())a[k]=b[k]+(b[size]-a[size])*factor
   }))
  }
  row(o.component?'Detach component':'Create component','diamond',()=>{patch({component:o.component?'':uid()});show(name)})
}
function show(name){
 if(wide.matches&&name==='properties'){hide();togglePanel(false,true);return}
 if(wide.matches&&name==='layers'){hide();togglePanel(true,true);return}
 panel=name;side.classList.toggle('leftPane',leftTabs.includes(name));syncSwitch();side.classList.toggle('layerSheet',name==='layers');side.hidden=false;section.replaceChildren()
 $('aside h2').textContent=({pages:'Pages',menu:'Board',templates:'Templates',layers:'Layers',properties:'Properties',shapes:'Shapes',comments:'Comments',color:'Color',more:'Tools',export:'Export',boards:'My boards',timer:'Focus timer',share:'Collaborate',help:'Shortcuts',components:'Components'})[name]
 const os=selection(),o=os[0]
 if(name==='pages'){pageMenu()}else if(name==='menu'){
  row('Rename board','pencil',()=>ask('Board name',boardName,t=>{if(t){boardName=t.slice(0,70);save();redraw();send({type:'title',name:boardName})}}))
  row('Duplicate board','copy',()=>{
   if(live)return toast('Disconnect sharing to duplicate.')
   save();boardId=uid();guest=false;boardName+=' copy';history.replaceState(null,'',location.pathname);save();redraw();hide()
  })
  row('New blank board','file-plus',()=>switchBoard(uid()))
  row('My boards','folder-open',()=>show('boards'))
  row('Import project','upload',()=>$('#jsonFile').click())
  row('Export board','download',()=>show('export'))
  divider()
  row('Tools & settings','settings',()=>show('more'))
  row('Keyboard shortcuts','terminal',()=>show('help'))
  row('Back to PrimeX','layout-dashboard',()=>location.href='./')
  info('Autosaved on this device. Export a project to keep a backup.')
 }else if(name==='boards'){
  if(!db)return info('Browser storage unavailable.')
  db.transaction('boards').objectStore('boards').getAll().onsuccess=e=>{
   if(panel!==name)return
   for(const d of e.target.result.sort((a,b)=>b.time-a.time))row(d.name+(d.id===boardId?' · Open':''),'file-text',()=>switchBoard(d.id))
  }
 }else if(name==='templates'){
  info('Insert an editable layout beside your work.')
  for(const label of ['Mind map','Flowchart','Kanban','Retrospective','Brainstorm','Wireframes'])row(label,'layout-grid',()=>template(label))
 }else if(name==='shapes'){
  for(const [type,label,sym] of [['rect','Rectangle','square'],['ellipse','Ellipse','ellipse'],['diamond','Diamond','diamond'],['triangle','Triangle','triangle'],['line','Line','minus'],['arrow','Connector','connect']])row(label,sym,()=>{mode(type);hide()})
 }else if(name==='layers'||name==='comments'||name==='components'){
  if(name==='comments')row('Add comment','plus',()=>{mode('comment');hide()})
  if(name==='components')info('Create linked copies in Properties. Style changes sync across instances.')
  let entries=all().reverse().filter(a=>name==='layers'||(name==='comments'?a.type==='comment':a.component));if(name==='components')entries=[...new Map(entries.map(a=>[a.component,a])).values()]
  if(!entries.length)info('Nothing here yet.')
  for(const a of entries){
   const b=row((a.author?a.author+' · ':'')+layerName(a),a.locked?'lock':a.hidden?'circle-dot':name==='comments'?'message-square':'layers',()=>{
    if(name==='components'){select([a]);duplicate();fit(selection());return}
    if(a.hidden)edit(()=>a.hidden=false)
    mode('select');select([a]);fit([a]);if(innerWidth<680)hide()
   })
   b.setAttribute('aria-pressed',selected.has(a.id))
   if(name==='comments'){
    b.className='comment'
    row('Reply','message-square',()=>ask('Reply','',text=>{if(text)edit(()=>a.text=(a.text+'\n'+myName+': '+text).slice(0,3000))}))
    row('Resolve','check',()=>edit(()=>{objects.delete(a.id);selected.delete(a.id)}));divider()
   }
  }
 }else if(name==='properties'){
  properties(os,o,name)
 }else if(name==='color'){
  const el=document.createElement('div');el.className='colors';section.append(el);colors(el)
  if(o){if(!lineObject(o))paintChoice(o,'fill');paintChoice(o,'stroke')}else row('Custom color','palette',()=>primePicker({color,alpha:false},p=>{color=penColor=p.color}))
  info('Pen width')
  for(const n of [2,4,8,16])row(n+' px','pencil',()=>{lineWidth=n;if(o)patch({weight:n},true);hide()})
 }else if(name==='more'){
  if(innerWidth<680){
   for(const key of ['pan','arrow','frame','image','comment','eraser']){
    const [text,sym]=tools[key];row(text,sym,()=>{hide();if(key==='image')$('#imageFile').click();else mode(key)})
   }
   divider()
  }
  for(const [id,text,sym] of [['pages','Pages','files'],['layers','Layers','layers'],['templates','Templates','layout-grid'],['components','Components','diamond'],['color','Drawing style','palette'],['comments','Comments','message-square'],['timer','Focus timer','timer'],['export','Export','download']])row(text,sym,()=>show(id))
  divider()
  row('Find on board','search',findOnBoard)
  row('Select all','square',()=>{mode('select');select(all().filter(a=>!a.hidden));hide()})
  row('Present frames','play',present)
  row('Open PrimeX Meet','video',actions.meet)
  row(grid?'Hide dots':'Show dots','grid-2x2',()=>{grid=!grid;stage.classList.toggle('clean',!grid);show(name)})
  row(snap?'Disable snapping':'Enable snapping','pin',()=>{snap=!snap;show(name)})
  row(light?'Dark theme':'Light theme',light?'moon':'sun',()=>{light=!light;document.body.classList.toggle('light',light);penColor=light?ink:palette[6];show(name)})
  row('Full screen','maximize',()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.())
 }else if(name==='timer'){
  watchMenu()
 }else if(name==='export'){
  for(const format of ['PNG','SVG','PDF','Project JSON'])row(format,'download',()=>exportBoard(format))
  if(o)row('Selection as PNG','download',()=>exportBoard('PNG',os))
 }else if(name==='share')sharing()
 else if(name==='help'){
  for(const s of ['Space + drag to pan · Wheel to zoom','Drag to select · Shift adds to selection','Shift rotates in 15° steps · Alt resizes from center','Double-click to edit text','V select · H pan · N note · T text','R rectangle · O ellipse · P pen','A connector · E eraser · F frame','Ctrl / ⌘ + D duplicate · G group','Ctrl / ⌘ + Z undo · Shift + Z redo','Alt to bypass snapping · 1 fit board','Arrow keys to nudge · Shift for 10 px','Esc to close or stop presenting'])info(s)
 }
}
function template(label){
 const start=objects.size?Math.max(...all().map(o=>o.x+o.w))+140:-410,y=-215,added=[]
 function add(t,x,dy,w,h,fill,text,extra={}){
  const a=make(t,start+x,y+dy,w,h,{fill,text,...extra});if(t!=='frame')nest(a);added.push(a);return a
 }
 function link(a,b){
  const line=add('arrow',0,0,1,1,color,'',{from:a.id,to:b.id,stroke:'#91968a',weight:3,z:-1})
  lineBox(line,center(a),center(b))
 }
 edit(()=>{
  if(label==='Mind map'||label==='Brainstorm'){
   const root=add('rect',262,165,276,116,palette[0],label==='Mind map'?'Big idea':'Launch plan',{size:32,bold:true,radius:36})
   const labels=label==='Mind map'?['Why?','Who?','What?','How?']:['Audience','Design','Build','Launch']
   labels.forEach((s,i)=>{
    const a=add('note',i%2?627:0,i<2?0:286,178,153,palette[[3,1,4,2][i]],s,{size:23,bold:true,angle:[-5,5,4,-4][i]})
    link(root,a)
   })
  }else if(label==='Flowchart'){
   const nodes=['Start','Review','Ready?','Publish'].map((s,i)=>add(['ellipse','rect','diamond','ellipse'][i],i*240,120,174,134,palette[[0,4,1,5][i]],s))
   nodes.slice(1).forEach((a,i)=>link(nodes[i],a))
  }else{
   const names=label==='Kanban'?['To do','In progress','Done']:label==='Retrospective'?['Keep','Change','Try']:['Home','Details','Checkout']
   names.forEach((s,i)=>{
    add('frame',i*310,0,288,452,palette[i],s,{stroke:'#959a90',size:18})
    if(label==='Wireframes'){
     add('rect',i*310+20,60,248,185,'#bfc5b9','Image')
     add('rect',i*310+20,366,248,56,palette[0],i===2?'Confirm':'Continue')
     for(let j=0;j<3;j++)add('rect',i*310+20,270+j*22,225-j*33,10,'#999e95','')
    }else for(let j=0;j<2;j++)add('note',i*310+20,60+j*182,248,158,palette[[3,1,5][i]],'Double-click to edit',{size:18})
   })
  }
 })
 hide();fit(added)
}
let deadline=0
function timer(t,local=true,duration=totalSeconds,remaining=0){deadline=t;totalSeconds=duration;paused=remaining;if(local)send({type:'timer',t,duration,remaining});updateTimer()}
function updateTimer(){
 const sec=Math.max(0,Math.ceil((deadline-Date.now())/1000))
 $('#countdown').hidden=!sec;$('#countdown').textContent=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')
 refreshWatch(sec);if(deadline&&!sec){deadline=0;toast('Time’s up')}
}
setInterval(updateTimer,500)
let frames=[]
function present(){
 frames=all().filter(o=>!o.hidden&&o.type==='frame')
 if(!frames.length)frames=[bounds(all())]
 hide();select([]);slide=0;document.body.classList.add('presenting');$('#slides').hidden=false;go(0)
}
function go(n){slide=clamp(slide+n,0,frames.length-1);fit([frames[slide]]);$('#slides span').textContent=(slide+1)+' / '+frames.length}
const actions={present,prev:()=>go(-1),next:()=>go(1),exit:()=>{slide=-1;document.body.classList.remove('presenting');$('#slides').hidden=true;fit()},undo:()=>rewind(true),redo:()=>rewind(false),in:()=>zoom(view.z*1.25),out:()=>zoom(view.z/1.25),fit:()=>fit(),meet:()=>window.open('meet.html#'+(ready?room.slice(9):uid()).replaceAll('-','').slice(0,16),'_blank','noopener'),mic:()=>voice()}
for(const el of $$('[data-act]'))el.onclick=()=>{const id=el.dataset.act;if(id==='layers'&&wide.matches){const active=leftTabs.includes(panel);hide();togglePanel(true,active)}else if(actions[id])actions[id]();else if(panel===id)hide();else show(id)}
$('#projectMenu').onclick=()=>panel==='menu'?hide():show('menu')
$('#close').onclick=hide
document.addEventListener('pointerdown',e=>{if(!e.target.closest('aside,dialog,#projectMenu,[data-act],#watch')&&!leftTabs.includes(panel))hide()})
document.addEventListener('keydown',e=>{
 if(e.target.matches('input,textarea,select')||document.querySelector('dialog[open]'))return
 const k=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey
 if(slide>=0){if(k==='escape')actions.exit();else if(k==='arrowright'||k===' ')go(1);else if(k==='arrowleft')go(-1);return}
 if(ctrl){
  const fn={f:findOnBoard,z:()=>rewind(!e.shiftKey),y:()=>rewind(false),a:()=>select(all().filter(o=>!o.hidden)),d:duplicate,c:copy,v:paste,g:()=>patch({group:e.shiftKey?'':uid()}),s:()=>{save();toast('Saving board')}}[k]
  if(fn){e.preventDefault();fn()}return
 }
 if(k===' '){space=true;e.preventDefault()}
 if(k==='escape'){abortGesture();hide();mode('select');select([])}
 if(k==='1')fit()
 if(k==='delete'||k==='backspace')remove()
 if(k==='enter')editText(selection()[0])
 if(k.startsWith('arrow')){e.preventDefault();edit(()=>{for(const o of movingSet())o[['arrowup','arrowdown'].includes(k)?'y':'x']+=(['arrowup','arrowleft'].includes(k)?-1:1)*(e.shiftKey?10:1)})}
 const t={v:'select',h:'pan',p:'pen',n:'note',t:'text',r:'rect',o:'ellipse',a:'arrow',e:'eraser',f:'frame',c:'comment'}[k];if(t)mode(t)
})
window.onkeyup=()=>space=false
window.onblur=()=>space=false

function loadBoard(data){
 setPages(data.pages);page=pages.some(p=>p.id===data.page)?data.page:pages[0].id;objects.clear();ghosts.clear();selected.clear();undo=[];redo=[];zIndex=0
 boardName=String(data.name||'Untitled').slice(0,70)
 if(!Array.isArray(data.items))throw Error('Invalid board')
 for(const raw of data.items){const o=clean(raw);if(o){objects.set(o.id,o);zIndex=Math.max(zIndex,o.z)}}
 for(const o of all())if(!o.parent&&!data.pages)nest(o);hide();mode('select');fit(undefined,false);redraw()
}
function snapshot(){return {id:boardId,name:boardName,items:[...objects.values()],pages,page,time:Date.now()}}
let lastWrite=0,loaded=false
function save(){
 if(!loaded||!db||switching)return
 try{
  const tx=db.transaction('boards','readwrite')
  const data=snapshot(),key='canvasPending-'+boardId,serial=++lastWrite
  try{sessionStorage.setItem(key,JSON.stringify(data))}catch{}
  tx.objectStore('boards').put(data)
  tx.oncomplete=()=>{if(serial===lastWrite)sessionStorage.removeItem(key)}
  tx.onabort=()=>toast('Storage unavailable. Export a project backup.')
  if(!guest)localStorage.canvasLast=boardId
 }catch{toast('Could not save. Export a backup.')}
}
function switchBoard(id){
 if(live){toast('Disconnect sharing before switching boards.');return}
 save();switching=true;localStorage.canvasLast=id;history.replaceState(null,'',location.pathname+location.search);location.reload()
}
async function init(){
 const fresh=!localStorage.canvasLast
 try{
  db=await new Promise((resolve,reject)=>{
   const req=indexedDB.open('primex-canvas',1)
   req.onupgradeneeded=()=>req.result.createObjectStore('boards',{keyPath:'id'})
   req.onsuccess=()=>resolve(req.result);req.onerror=reject
  })
 }catch{toast('Local storage unavailable. Export a project to keep your work.')}
 if(guest){boardId=uid();loadBoard({name:'Joining…',items:[]});connect();return}
 let data=db&&await new Promise(resolve=>{
  const q=db.transaction('boards').objectStore('boards').get(boardId);q.onsuccess=()=>resolve(q.result);q.onerror=()=>resolve()
 })
 const key='canvasPending-'+boardId
 try{
  const pending=JSON.parse(sessionStorage.getItem(key))
  if(pending&&pending.time>=(data?.time||0))data=pending
 }catch{}
 loaded=true
 loadBoard(data||{items:[],name:fresh?'Launch plan':'Untitled'})
 if(fresh&&!data){template('Brainstorm');fit(undefined,false);undo=[];redraw()}
 save()
}
function download(blob,ext){
 const a=document.createElement('a');a.download=boardName+'.'+ext;a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function pdf(canvas){
 const bytes=atob(canvas.toDataURL('image/jpeg',.95).split(',')[1]),w=canvas.width,h=canvas.height
 let s='%PDF-1.4\n',offsets=[]
 const obj=(n,v)=>{offsets.push(s.length);s+=n+' 0 obj\n'+v+'\nendobj\n'}
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>')
 obj(2,'<< /Type /Pages /Count 1 /Kids [3 0 R] >>')
 obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+w+' '+h+'] /Resources << /XObject << /Pic 4 0 R >> >> /Contents 5 0 R >>')
 obj(4,'<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+bytes.length+' >>\nstream\n'+bytes+'\nendstream')
 const draw='q '+w+' 0 0 '+h+' 0 0 cm /Pic Do Q'
 obj(5,'<< /Length '+draw.length+' >>\nstream\n'+draw+'\nendstream')
 const start=s.length
 s+='xref\n0 6\n0000000000 65535 f \n'+offsets.map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF'
 return new Blob([Uint8Array.from(s,c=>c.charCodeAt(0))],{type:'application/pdf'})
}
async function exportBoard(format,list=all().filter(visibleItem)){
 if(format==='Project JSON')return download(new Blob([JSON.stringify(snapshot())],{type:'application/json'}),'json')
 const areas=list.map(o=>{
  if(lineObject(o))return envelope(o)
  const rad=o.angle*Math.PI/180,cos=Math.abs(Math.cos(rad)),sin=Math.abs(Math.sin(rad))
  const w=o.w*cos+o.h*sin,h=o.h*cos+o.w*sin
  return {x:o.x+(o.w-w)/2,y:o.y+(o.h-h)/2,w,h}
 })
 const r=bounds(areas),pad=Math.max(48,...list.map(o=>o.type==='note'?o.w*.12:0)),w=r.w+pad*2,h=r.h+pad*2,k=Math.min(2,5000/Math.max(w,h))
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+Math.ceil(w*k)+'" height="'+Math.ceil(h*k)+'" viewBox="'+[r.x-pad,r.y-pad,w,h].join(' ')+'"><rect x="'+(r.x-pad)+'" y="'+(r.y-pad)+'" width="'+w+'" height="'+h+'" fill="'+(light?'#f4f5f1':'#101110')+'"/>'+list.map(o=>draw(o,true)).join('')+'</svg>'
 const blob=new Blob([svg],{type:'image/svg+xml'})
 if(format==='SVG')return download(blob,'svg')
 const image=new Image();image.src=URL.createObjectURL(blob)
 try{
  await image.decode()
  const c=document.createElement('canvas');c.width=image.width;c.height=image.height;c.getContext('2d').drawImage(image,0,0)
  if(format==='PDF')download(pdf(c),'pdf');else c.toBlob(data=>download(data,'png'))
 }catch{toast('Unable to render export. Try SVG.')}finally{URL.revokeObjectURL(image.src)}
}
$('#jsonFile').onchange=async e=>{
 const f=e.target.files[0];e.target.value=''
 if(live)return toast('Disconnect sharing before importing.')
 try{
  const data=JSON.parse(await f.text())
  if(!Array.isArray(data.items))throw Error()
  save();guest=false;history.replaceState(null,'',location.pathname);boardId=uid();loadBoard(data);save()
 }catch{toast('Choose a PrimeX Canvas JSON project.')}
}
async function imageFile(f,p=mid()){
 if(!f||!['image/jpeg','image/png','image/webp'].includes(f.type))return toast('Choose a PNG, JPEG or WebP image.')
 try{
  const bitmap=await createImageBitmap(f),c=document.createElement('canvas'),ratio=Math.min(1,1400/Math.max(bitmap.width,bitmap.height))
  c.width=bitmap.width*ratio;c.height=bitmap.height*ratio;c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);bitmap.close()
  const w=Math.min(c.width,400),h=c.height*w/c.width
  mode('select');edit(()=>{const o=make('image',p.x-w/2,p.y-h/2,w,h,{src:c.toDataURL('image/webp',.88)});selected=new Set([o.id])})
 }catch{toast('Could not read this image.')}
}
$('#imageFile').onchange=e=>{imageFile(e.target.files[0]);e.target.value=''}
stage.ondragover=e=>e.preventDefault()
stage.ondrop=e=>{e.preventDefault();imageFile(e.dataTransfer.files[0],pos(e.clientX,e.clientY))}
document.addEventListener('paste',e=>{if(e.clipboardData.files.length)imageFile(e.clipboardData.files[0])})


function findOnBoard(){
 show('comments');panel='find';$('aside h2').textContent='Find on board'
 section.replaceChildren()
 const input=document.createElement('input')
 input.placeholder='Search text and layer names'
 input.setAttribute('aria-label',input.placeholder)
 section.append(input)
 input.oninput=()=>{
  while(section.lastChild!==input)section.lastChild.remove()
  const term=input.value.toLowerCase().trim()
  for(const o of all().reverse().filter(o=>!o.hidden&&(layerName(o)+' '+o.text).toLowerCase().includes(term))){
   row(layerName(o),'search',()=>{hide();mode('select');select([o]);fit([o])})
  }
  if(!section.querySelector('button'))info('No matches')
 }
 input.onkeydown=e=>{if(e.key==='Enter')section.querySelector('button')?.click();if(e.key==='Escape')hide()}
 input.oninput();input.focus()
}
