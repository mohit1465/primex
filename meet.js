const lobby=$('#lobby'), room=$('#room'), stage=$('#call')
const tiles=$('#tiles'), peers=new Map()
const feedback=text=>$(stage.hidden?'output':'#notice').textContent=text
let key, host, peer, local, display, me, nameTag, audioContext, finished=false
const empty=new Set()
const on={audio:true,video:true}
function enter(value){
 const id=value.toLowerCase().replaceAll('-','')
 if(!/^[a-f0-9]{16}$/.test(id))return feedback('Enter a valid PrimeX code or invite link.')
 key=id
 history.replaceState(null,'','#'+id.match(/.{4}/g).join('-'))
 lobby.hidden=true
 room.hidden=false
 $('#invite').value=location.href
 $('#name').value=sessionStorage.getItem('px-name')||''
 feedback('')
}
$('#new').onclick=()=>enter(Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>n.toString(16).padStart(2,'0')).join(''))
$('#find').onsubmit=e=>{
 e.preventDefault()
 const value=$('#code').value.trim()
 enter(value.startsWith(location.href.split('#')[0]+'#')?value.split('#')[1]:value)
}
if(location.hash)enter(location.hash.slice(1))
$('#share').onclick=$('#copy').onclick=async()=>{
 try{await navigator.clipboard.writeText($('#invite').value);feedback('Invite link copied.')}
 catch{window.prompt('Copy meeting link', $('#invite').value)}
}
function control(kind){
 const audio=kind==='audio', label=audio?'Microphone':'Camera'
 const svg=icon((audio?'mic':'video')+(on[kind]?'':'-off'))
 const button=$(audio?'#mic':'#cam')
 $('#'+kind).innerHTML=svg+label+' '+(on[kind]?'on':'off')
 button.innerHTML=svg
 button.title=(on[kind]?'Turn off ':'Turn on ')+label.toLowerCase()
 button.setAttribute('aria-label',button.title)
 button.classList.toggle('off',!on[kind])
}
for(const kind of ['audio','video']){
 control(kind)
 $('#'+kind).onclick=()=>{
  on[kind]=!on[kind]
  control(kind)
 }
}
function tile(label){
 const el=document.createElement('div')
 el.className='tile'
 el.innerHTML='<span></span><video autoplay playsinline></video><em></em>'
 el.querySelector('span').textContent=Array.from(label)[0]?.toUpperCase()||'?'
 tiles.append(el)
 layout()
 return el
}
function layout(){
 const n=tiles.children.length
 tiles.style.setProperty('--cols',innerWidth<720&&n<=3?1:Math.ceil(Math.sqrt(n)))
 $('#count').textContent=n+(n===1?' person':' people')
}
window.addEventListener('resize',layout)
function show(el,info){
 el.querySelector('video').hidden=!info.video
 const caption=el.querySelector('em')
 caption.innerHTML=info.audio?'':icon('mic-off')
 caption.append(info.name+(info.screen?' · Presenting':''))
}
function bind(el,stream,mute=false){
 const video=el.querySelector('video')
 video.muted=mute
 video.srcObject=stream
 video.play().catch(()=>{
  if(video.srcObject!==stream)return
  feedback('Tap the video to resume playback.')
  el.onclick=()=>video.play().then(()=>feedback(''))
 })
}
const info=()=>({name:nameTag,audio:on.audio,video:on.video||!!display,screen:!!display})
function broadcast(data){
 for(const p of peers.values())if(p.conn.open)p.conn.send(data)
}
function refresh(){
 show(me,{...info(),name:nameTag+' (you)'})
 broadcast({type:'state',...info()})
}
function outgoing(){
 return new MediaStream([...local.getAudioTracks(),...(display||local).getVideoTracks()])
}
async function updateTracks(){
 for(const p of peers.values()){
  if(!p.call)continue
  for(const track of outgoing().getTracks()){
   const sender=p.call.peerConnection.getSenders().find(s=>s.track?.kind===track.kind)
   if(sender&&sender.track!==track)await sender.replaceTrack(track)
  }
 }
 bind(me,display||local,true)
 refresh()
}
// Reserve both sender slots without activating a device that was switched off.
function placeholder(kind){
 if(kind==='audio'){
  audioContext=new AudioContext()
  return audioContext.createMediaStreamDestination().stream.getAudioTracks()[0]
 }
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=16
 canvas.getContext('2d').fillRect(0,0,16,16)
 return canvas.captureStream(1).getVideoTracks()[0]
}
async function toggle(kind){
 const track=local.getTracks().find(t=>t.kind===kind)
 if(empty.has(kind)||track.readyState==='ended'){
  try{
   const stream=await navigator.mediaDevices.getUserMedia({[kind]:true})
   const fresh=stream.getTracks()[0]
   if(finished){fresh.stop();return}
   local.removeTrack(track)
   track.stop()
   local.addTrack(fresh)
   empty.delete(kind)
   on[kind]=true
   await updateTracks()
  }catch{return feedback('Device unavailable. Check your browser permissions.')}
 }else track.enabled=on[kind]=!on[kind]
 control(kind)
 refresh()
}
$('#mic').onclick=()=>toggle('audio')
$('#cam').onclick=()=>toggle('video')
$('#screen').onclick=async()=>{
 try{
  if(display){
   display.getTracks().forEach(t=>t.stop())
   display=null
  }else{
   if(!local.getVideoTracks().length)return feedback('Screen sharing requires a video track. Join with camera access.')
   display=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false})
   display.getVideoTracks()[0].onended=()=>{if(display)$('#screen').click()}
  }
  $('#screen').classList.toggle('active',!!display)
  $('#screen').title=display?'Stop sharing':'Share screen'
  $('#screen').setAttribute('aria-label',$('#screen').title)
  await updateTracks()
 }catch{feedback('Screen sharing was cancelled or unavailable.')}
}
if(!navigator.mediaDevices?.getDisplayMedia)$('#screen').hidden=true

function message(author,text){
 const line=document.createElement('p'), title=document.createElement('strong')
 title.textContent=author
 line.append(title,text)
 $('#messages').append(line)
 line.scrollIntoView({block:'nearest'})
 if($('aside').hidden)$('#toggle').classList.add('unread')
}
$('#toggle').onclick=$('#close').onclick=()=>{
 $('aside').hidden=!$('aside').hidden
 $('#toggle').classList.remove('unread')
 if(!$('aside').hidden)$('#chat input').focus()
}
$('#chat').onsubmit=e=>{
 e.preventDefault()
 const text=$('#chat input').value.trim()
 if(!text)return
 broadcast({type:'chat',text})
 message('You',text)
 e.target.reset()
}

// The first browser claims the room address. It introduces new peers to each other.
// Every pair has its own media and data connections.
function link(id){
 if(finished||id===peer.id||peers.has(id))return
 attach(peer.connect(id,{reliable:true,metadata:{key},serialization:'json'}),true)
}
function attach(conn,initiator){
 const id=conn.peer
 if(finished||peers.has(id)||(!initiator&&conn.metadata?.key!==key)){
  conn.close()
  return
 }
 const p={conn}
 peers.set(id,p)
 const drop=()=>{
  if(peers.get(id)!==p)return
  peers.delete(id)
  p.el?.remove()
  p.call?.close()
  conn.close()
  layout()
  if(finished)return
  if(id===host)leave('The host left or the connection was lost. You can rejoin.')
  else feedback(p.name?p.name+' left.':'Connection failed. Try another network or rejoin.')
 }
 conn.on('close',drop)
 conn.on('error',drop)
 setTimeout(()=>{if(!p.el)drop()},20000)
 conn.on('open',()=>{
  conn.send({type:'state',...info()})
  if(peer.id===host){
   const ids=[...peers.keys()].filter(other=>other!==id&&peers.get(other).conn.open)
   conn.send({type:'peers',ids})
  }
 })
 conn.on('data',data=>{
  if(!data||peers.get(id)!==p)return
  if(data.type==='peers'&&id===host&&Array.isArray(data.ids)){
   for(const other of data.ids)if(/^pxg-[a-f0-9-]{36}$/.test(other))link(other)
  }
  if(data.type==='chat'&&p.name&&typeof data.text==='string')message(p.name,data.text.slice(0,1000))
  if(data.type!=='state'||typeof data.name!=='string')return
  if(!p.el){
   p.name=data.name.slice(0,32)
   p.el=tile(p.name)
   feedback(p.name+' joined.')
   if(initiator)media(p,peer.call(id,outgoing(),{metadata:{key}}))
   if(p.stream)bind(p.el,p.stream)
  }
  show(p.el,{...data,name:p.name})
 })
}
function media(p,call){
 p.call=call
 call.on('stream',stream=>{
  p.stream=stream
  if(p.el)bind(p.el,stream)
 })
 call.on('error',()=>feedback('Media connection failed. Try rejoining.'))
 call.on('close',()=>p.conn.close())
 setTimeout(()=>{if(!p.stream&&p.el?.isConnected)feedback('Media unavailable. Try another network.')},16000)
}
function connect(first){
 const client=new Peer(first?host:'pxg-'+crypto.randomUUID(),{
  secure:true,config:{iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}]}
 })
 peer=client
 client.on('error',err=>{
  if(finished||client!==peer)return
  if(first&&err.type==='unavailable-id'){
   client.destroy()
   connect(false)
  }else if(err.type==='peer-unavailable'&&peers.size>1)feedback('A participant could not be reached.')
  else leave('Could not connect to the room. Check your network and try again.')
 })
 client.on('open',()=>{
  if(finished||client!==peer)return
  if(!first)link(host)
  feedback(first?'You’re the host. Invite others to join. Keep this tab open.':'Connecting to host…')
 })
 client.on('connection',conn=>attach(conn,false))
 client.on('call',call=>{
  const p=peers.get(call.peer)
  if(!p?.conn.open||p.call||call.metadata?.key!==key)return call.close()
  media(p,call)
  call.answer(outgoing())
 })
 client.on('disconnected',()=>{
  if(client!==peer||finished||client.destroyed||!client.id)return
  feedback('Reconnecting to the signaling service…')
  setTimeout(()=>{if(client===peer&&!finished&&client.disconnected&&!client.destroyed)client.reconnect()},1500)
 })
}
function leave(text){
 finished=true
 empty.clear()
 if(audioContext?.state!=='closed')audioContext?.close()
 $('#screen').classList.remove('active')
 $('#screen').title='Share screen'
 $('#screen').setAttribute('aria-label','Share screen')
 $('aside').hidden=true
 $('#toggle').classList.remove('unread')
 for(const stream of [local,display])stream?.getTracks().forEach(t=>t.stop())
 peer?.destroy()
 peers.clear()
 tiles.replaceChildren()
 $('#messages').replaceChildren()
 display=null
 stage.hidden=true
 $('main').hidden=false
 $('#start').disabled=false
 feedback(text)
}
$('#leave').onclick=()=>{leave('Meeting ended.');location.replace('meet.html')}
window.addEventListener('pagehide',()=>leave('Meeting ended.'))
$('#join').onsubmit=async e=>{
 e.preventDefault()
 nameTag=$('#name').value.trim()
 if(!nameTag)return feedback('Enter a display name.')
 sessionStorage.setItem('px-name',nameTag)
 $('#start').disabled=true
 feedback('Checking devices…')
 finished=false
 try{
  const unavailable=[]
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('primex-'+key))
  host='px-'+Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
  local=new MediaStream()
  for(const kind of ['audio','video']){
   if(!on[kind])continue
   try{
    const stream=await navigator.mediaDevices.getUserMedia({[kind]:kind==='video'?{width:{ideal:960},height:{ideal:540}}:true})
    local.addTrack(stream.getTracks()[0])
   }catch{on[kind]=false;control(kind);unavailable.push(kind)}
  }
  if(unavailable.length)return leave('Could not access '+unavailable.join(' and ')+'. Check permissions or join with those devices off.')
  for(const kind of ['audio','video']){
   if(on[kind])continue
   local.addTrack(placeholder(kind))
   empty.add(kind)
  }
  $('main').hidden=true
  stage.hidden=false
  me=tile(nameTag)
  bind(me,local,true)
  refresh()
  feedback('Connecting…')
  connect(true)
 }catch{leave('Could not start the meeting. Check browser permissions and try again.')}
}
