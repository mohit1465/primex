// Shared room chrome. The setup dialog stays modal before a call.
const rail=$('aside'), notice=$('#notice')
let anchor, toastTimer, hideTimer, raised=false
function dismissToast(){
 clearTimeout(toastTimer)
 notice.classList.add('exit')
 hideTimer=setTimeout(()=>notice.hidden=true,220)
}
function toast(text){
 clearTimeout(toastTimer);clearTimeout(hideTimer)
 notice.hidden=true
 if(!text)return
 notice.classList.remove('exit')
 $('#notice span').textContent=text
 void notice.offsetWidth
 notice.hidden=false
 toastTimer=setTimeout(dismissToast,5000)
}
$('#cancelToast').onclick=dismissToast

function positionMenu(){
 if(!anchor||!panel.open||stage.hidden)return
 const rect=anchor.getBoundingClientRect(), bottom=anchor.closest('#controls')
 const x=bottom?rect.left+rect.width/2-panel.offsetWidth/2:rect.right-panel.offsetWidth
 panel.style.left=Math.max(8,Math.min(x,innerWidth-panel.offsetWidth-8))+'px'
 panel.style.top=Math.max(8,bottom?rect.top-panel.offsetHeight-18:rect.bottom+10)+'px'
}
function menu(id,title,trigger=$('#more')){
 if(panel.open&&anchor===trigger&&panel.dataset.page===id){panel.close();return}
 anchor=trigger
 if(id!=='prefs')$('#mirror').srcObject=null
 panel.dataset.page=id
 panel.querySelectorAll('section').forEach(s=>s.hidden=s.id!==id)
 $('#panelTitle').textContent=title
 problem.textContent=''
 if(!panel.open){
  if(stage.hidden)panel.showModal()
  else panel.show()
 }
 positionMenu()
}
new ResizeObserver(positionMenu).observe(panel)
window.addEventListener('resize',positionMenu)
document.addEventListener('pointerdown',e=>{
 if(panel.open&&!panel.contains(e.target)&&!anchor?.contains(e.target))panel.close()
 if(!rail.hidden&&innerWidth<=820&&!rail.contains(e.target)&&!panel.contains(e.target)&&!e.target.closest('#toggle,#count'))rail.hidden=true
},true)
panel.addEventListener('click',e=>{
 if(e.target!==panel)return
 const r=panel.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close()
})
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||stage.hidden)return
 if(panel.open){panel.close();anchor?.focus()}
 else rail.hidden=true
})
$('#dismiss').onclick=()=>panel.close()
panel.onclose=()=>{
 if(panel.open)return
 $('#mirror').srcObject=null
 $('#devicePreview').srcObject=null
 panel.style.top=panel.style.left=''
 for(const label of $('#devices').children)label.hidden=false
 $('#setup').append($('#devices'))
 anchor=null
}
$('#more').onclick=()=>menu('tools','Meeting tools')
function inputMenu(kind,trigger){
 $('#slot').append($('#devices'))
 for(const label of $('#devices').children)label.hidden=!label.contains(selects[kind])
 $('#cameraEffects').hidden=kind!=='video'
 $('#noiseLabel').hidden=kind!=='audio'||!navigator.mediaDevices?.getSupportedConstraints().noiseSuppression
 menu('inputs',kind==='audio'?'Microphone':'Camera',trigger)
 devicePreview()
}
function devicePreview(){
 const el=$('#devicePreview')
 el.hidden=!panel.open||panel.dataset.page!=='inputs'||$('#cameraEffects').hidden||!on.video
 el.srcObject=el.hidden?null:new MediaStream([effect==='none'?local.getVideoTracks()[0]:processedTrack])
}
$('#noise').onchange=async e=>{
 const track=local.getAudioTracks()[0]
 if(!track)return
 try{
  await track.applyConstraints({...track.getConstraints(),noiseSuppression:{exact:e.target.checked}})
 }catch{
  e.target.checked=!e.target.checked
  problem.textContent='This microphone does not support changing noise suppression.'
 }
}
$('#audioMenu').onclick=e=>inputMenu('audio',e.currentTarget)
$('#videoMenu').onclick=e=>inputMenu('video',e.currentTarget)
function mirrorPreview(){
 $('#mirror').hidden=!on.video
 $('#mirror').srcObject=on.video?new MediaStream([effect==='none'?local.getVideoTracks()[0]:processedTrack]):null
}
$('#sources').onclick=$('#effects').onclick=$('#cameraEffects').onclick=()=>{
 mirrorPreview()
 menu('prefs','Camera effects',stage.hidden?$('#effects'):$('#more'))
}
const dropZone=$('#drop')
dropZone.ondragover=e=>{e.preventDefault();dropZone.classList.add('over')}
dropZone.ondragleave=()=>dropZone.classList.remove('over')
dropZone.ondrop=e=>{
 e.preventDefault()
 dropZone.classList.remove('over')
 const file=e.dataTransfer.files[0]
 if(file?.type.startsWith('image/'))uploadImage(file)
 else problem.textContent='Drop an image file here.'
}
let speaker, lastSpeakerChange=0
setInterval(()=>{
 if(stage.hidden||$('#layout').value!=='Speaker'||pinned||performance.now()-lastSpeakerChange<1800)return
 const candidate=Array.from(tiles.children).find(el=>el!==me&&el.classList.contains('speaking'))
 if(!candidate||candidate===speaker)return
 speaker=candidate
 lastSpeakerChange=performance.now()
 focusLayout()
},350)
function focusLayout(){
 const mode=$('#layout').value
 const target=pinned||(mode!=='Grid'&&tiles.querySelector('.presenting'))||(mode==='Speaker'&&speaker?.isConnected&&speaker)||(['Focus','Speaker'].includes(mode)&&(tiles.children[1]||tiles.firstElementChild))
 const focus=!!target&&tiles.children.length>1
 tiles.classList.toggle('focused',focus)
 tiles.classList.toggle('trio',!focus&&tiles.children.length===3)
 tiles.style.setProperty('--others',Math.max(1,tiles.children.length-1))
 for(const el of tiles.children){
  el.classList.toggle('focus',focus&&target===el)
  const pin=el.querySelector('button')
  pin.classList.toggle('selected',pinned===el)
  pin.setAttribute('aria-pressed',String(pinned===el))
 }
}
function entry(parent,name,text){
 const line=document.createElement('div'), by=document.createElement('strong'), stamp=document.createElement('small'), body=document.createElement('p')
 stamp.textContent=new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})
 by.textContent=name;body.textContent=text
 line.append(by,stamp,body);parent.append(line)
 parent.scrollTop=parent.scrollHeight
}
function message(author,text){
 entry($('#messages'),author,text)
 if(rail.hidden||$('#conversation').hidden)$('#toggle').classList.add('unread')
}
function sidebar(id,toggle=false){
 panel.close()
 if(toggle&&!rail.hidden&&!$('#'+id).hidden){rail.hidden=true;return}
 rail.hidden=false
 for(const tab of rail.querySelectorAll('[data-tab]')){
  const active=tab.dataset.tab===id
  tab.setAttribute('aria-pressed',String(active))
  $('#'+tab.dataset.tab).hidden=!active
 }
 if(id==='conversation'){
  $('#toggle').classList.remove('unread')
  $('#messages').scrollTop=$('#messages').scrollHeight
  if(innerWidth>820)$('#chat input').focus()
 }
 if(id==='roster')roster()
 if(id==='transcript')$('#entries').scrollTop=$('#entries').scrollHeight
}
for(const tab of rail.querySelectorAll('[data-tab]'))tab.onclick=()=>sidebar(tab.dataset.tab)
$('#close').onclick=()=>rail.hidden=true
$('#toggle').onclick=()=>sidebar('conversation',true)
$('#people').onclick=$('#count').onclick=()=>sidebar('roster',true)
$('#transcribe').onclick=()=>$('#cc').click()
$('#export').disabled=true
$('#export').onclick=()=>{
 const text=Array.from($('#entries').children,row=>Array.from(row.children,n=>n.textContent).join('  ')).join('\n')
 const url=URL.createObjectURL(new Blob([text],{type:'text/plain'}))
 download(url,'PrimeX-transcript.txt')
 setTimeout(()=>URL.revokeObjectURL(url),30000)
}
function roomUpdate(){
 if(!rail.hidden&&!$('#roster').hidden)roster()
}
function roster(){
 const list=$('#roster')
 list.replaceChildren()
 for(const [id,p] of [[peer?.id,{name:nameTag+' (you)',raised,muted:!on.audio}],...peers]){
  const row=document.createElement('div'), label=document.createElement('span'), avatar=document.createElement('b')
  avatar.textContent=Array.from(p.name||'…')[0].toUpperCase()
  label.textContent=(p.raised?'✋ ':'')+(p.name||'Connecting…')+(id===host?' · Host':'')
  const badge=document.createElement('i')
  badge.innerHTML=icon(p.muted?'mic-off':'mic')
  row.append(avatar,label,badge)
  if(isHost()&&p.conn?.open){
   const mute=button('Mute',()=>p.conn.send({type:'mute'}))
   const remove=button('Remove',()=>{
    if(!confirm('Remove '+p.name+' from this meeting?'))return
    p.conn.send({type:'remove'})
    setTimeout(()=>p.conn.close(),350)
   })
   row.append(mute,remove)
  }
  list.append(row)
 }
 if(isHost()){
  const lock=button('Lock room',()=>{locked=!locked;roster()})
  lock.setAttribute('role','switch');lock.setAttribute('aria-checked',String(locked))
  list.append(lock,button('Mute everyone else',()=>broadcast({type:'mute'})),
   button('End meeting for all',()=>{
    if(!confirm('End the meeting for everyone?'))return
    broadcast({type:'end'})
    setTimeout(()=>leave('Meeting ended.'),300)
   }))
 }
}
function raise(value){
 raised=value
 $('#hand').classList.toggle('selected',raised)
 $('#hand').title=raised?'Lower hand':'Raise hand'
 $('#hand').setAttribute('aria-label',$('#hand').title)
 me?.classList.toggle('raised',raised)
 roomUpdate()
}
$('#hand').onclick=()=>{raise(!raised);broadcast({type:'hand',raised})}
$('#showCC').onchange=()=>$('#caption').textContent=''


// The host orders board edits. Pointer positions travel separately between peers.
const boardView=$('#board'), board=$('#paper canvas'), ctx=board.getContext('2d')
let lines=[],pointer,erasing=false,lastMove=0
function drawLine(line){
 ctx.strokeStyle=line[4];ctx.lineWidth=line[4]==='#ffffff'?30:5;ctx.lineCap='round'
 ctx.beginPath();ctx.moveTo(line[0],line[1]);ctx.lineTo(line[2],line[3]);ctx.stroke()
}
function ink(line){
 if(!Array.isArray(line)||line.length!==7||!line.slice(0,4).every(n=>Number.isFinite(n)&&Math.abs(n)<5000)||!/^#[a-f0-9]{6}$/i.test(line[4])||typeof line[5]!=='string'||line[5].length>40)return
 lines.push(line);drawLine(line)
}
function repaint(){
 ctx.fillStyle='#fff';ctx.fillRect(0,0,1280,720)
 lines.forEach(drawLine)
}
function wipe(){lines=[];repaint()}
wipe()
function present(value){
 if(value&&display)$('#screen').click()
 if(!value&&stage.classList.contains('expanded'))$('#expand').click()
 boardView.hidden=!value
 tiles.classList.toggle('behind',value)
 tiles.inert=value
 $('#draw').lastChild.textContent=value?'Stop whiteboard':'Whiteboard'
 if(value){panel.close();rail.hidden=true}
 else{pointer=null;$('#paper').querySelectorAll('.cursor').forEach(el=>el.remove())}
}
function applyEdit(edit){
 if(edit.type==='board')present(!!edit.active)
 if(edit.type==='clear')wipe()
 if(edit.type==='ink'&&Array.isArray(edit.lines))edit.lines.slice(0,120).forEach(ink)
 if(edit.type==='undo'){
  lines=lines.filter(line=>line[6]!==edit.author||line[5]!==edit.stroke)
  repaint()
 }
}
function order(id,edit){
 let command
 if(edit.type==='board')command={type:'board',active:!!edit.active}
 if(edit.type==='clear')command={type:'clear'}
 if(edit.type==='ink'&&Array.isArray(edit.line))command={type:'ink',lines:[[...edit.line.slice(0,6),id]]}
 if(edit.type==='undo'){
  const last=lines.findLast(line=>line[6]===id)
  if(last)command={type:'undo',author:id,stroke:last[5]}
 }
 if(command){applyEdit(command);broadcast(command)}
}
function sendEdit(edit){
 if(isHost())order(peer.id,edit)
 else if(peers.get(host)?.conn.open)peers.get(host).conn.send({type:'edit',edit})
 else toast('Still connecting to the host.')
}
function coords(e){
 const r=board.getBoundingClientRect()
 return [Math.round((e.clientX-r.left)*1280/r.width),Math.round((e.clientY-r.top)*720/r.height)]
}
function stroke(e){
 const next=coords(e)
 const line=[...pointer.pos,...next,erasing?'#ffffff':$('#board input').value,pointer.stroke]
 pointer.pos=next
 sendEdit({type:'ink',line})
 if(!isHost())drawLine(line)
}
board.onpointerdown=e=>{
 if(pointer)return
 board.setPointerCapture(e.pointerId)
 pointer={id:e.pointerId,pos:coords(e),stroke:crypto.randomUUID()}
 stroke(e)
 broadcast({type:'cursor',pos:pointer.pos})
}
board.onpointermove=e=>{
 if(!pointer||pointer.id!==e.pointerId)return
 stroke(e)
 if(performance.now()-lastMove>35){
  lastMove=performance.now()
  broadcast({type:'cursor',pos:pointer.pos})
 }
}
board.onlostpointercapture=()=>pointer=null
function cursor(p,pos){
 if(boardView.hidden||!Array.isArray(pos)||!pos.every(Number.isFinite)||pos.length!==2)return
 if(!p.cursor){
  p.cursor=document.createElement('span')
  p.cursor.className='cursor'
  p.cursor.innerHTML=icon('mouse-pointer-2')
  p.cursor.append(p.name)
  const hue=[...p.conn.peer].reduce((n,c)=>n+c.charCodeAt(0),0)%360
  p.cursor.style.setProperty('--cursor','hsl('+hue+' 65% 36%)')
 }
 $('#paper').append(p.cursor)
 p.cursor.style.left=Math.min(94,Math.max(0,pos[0]/12.8))+'%'
 p.cursor.style.top=Math.min(90,Math.max(0,pos[1]/7.2))+'%'
 p.cursor.classList.toggle('flip',pos[0]>970)
 clearTimeout(p.fade)
 p.fade=setTimeout(()=>p.cursor.remove(),1800)
}
$('#draw').onclick=()=>{panel.close();sendEdit({type:'board',active:boardView.hidden})}
$('#stopBoard').onclick=()=>sendEdit({type:'board',active:false})
$('#expand').onclick=async()=>{
 const expand=!stage.classList.contains('expanded')
 stage.classList.toggle('expanded',expand)
 $('#expand').title=expand?'Restore meeting':'Full screen'
 try{
  if(expand&&!document.fullscreenElement)await stage.requestFullscreen()
  else if(!expand&&document.fullscreenElement)await document.exitFullscreen()
 }catch{ /* The board can still use all available space in the tab. */ }
}
document.addEventListener('fullscreenchange',()=>{
 if(!document.fullscreenElement)stage.classList.remove('expanded')
})
$('#undo').onclick=()=>sendEdit({type:'undo'})
$('#erase').onclick=()=>{$('#erase').classList.toggle('selected',erasing=!erasing)}
$('#board input').oninput=()=>{if(erasing)$('#erase').click()}
$('#clear').onclick=()=>{if(confirm('Clear the board for everyone?'))sendEdit({type:'clear'})}
function receiveRoom(id,p,data){
 if(data.type==='hand'){
  p.raised=!!data.raised
  p.el?.classList.toggle('raised',p.raised)
  if(p.raised)toast(p.name+' raised a hand.')
  roomUpdate()
 }
 if(data.type==='cursor')cursor(p,data.pos)
 if(isHost()&&data.type==='edit'&&data.edit)order(id,data.edit)
 if(id===host)applyEdit(data)
}
function resetRoom(){
 present(false);wipe();raise(false);toast('')
 stage.classList.remove('expanded')
 $('#entries').replaceChildren()
 $('#export').disabled=true
}

