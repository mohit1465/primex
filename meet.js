const lobby=$('#lobby'), room=$('#room'), stage=$('#call')
const tiles=$('#tiles'), peers=new Map()
const feedback=text=>stage.hidden?$('main output').textContent=text:toast(text)
let key, host, peer, local, display, me, nameTag, audioContext, finished=false
const on={audio:false,video:false}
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
 previewDevices()
}
$('#new').onclick=()=>{$('#newPass').hidden=false;enter(Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>n.toString(16).padStart(2,'0')).join(''))}
$('#find').onsubmit=e=>{
 e.preventDefault()
 const value=$('#code').value.trim()
 enter(value.startsWith(location.href.split('#')[0]+'#')?value.split('#')[1]:value)
}

$('#share').onclick=$('#copy').onclick=async()=>{
 try{await navigator.clipboard.writeText($('#invite').value);feedback('Invite link copied.')}
 catch{window.prompt('Copy meeting link', $('#invite').value)}
}
function control(kind){
 const audio=kind==='audio', label=audio?'Microphone':'Camera'
 const svg=icon((audio?'mic':'video')+(on[kind]?'':'-off'))
 const button=$(audio?'#mic':'#cam')
 const pre=$('#'+kind)
 pre.innerHTML=svg
 pre.title=(on[kind]?'Turn off ':'Turn on ')+label.toLowerCase()
 pre.setAttribute('aria-label',pre.title)
 pre.classList.toggle('off',!on[kind])
 button.innerHTML=svg
 button.title=(on[kind]?'Turn off ':'Turn on ')+label.toLowerCase()
 button.setAttribute('aria-label',button.title)
 button.classList.toggle('off',!on[kind])
}
function tile(label){
 const el=document.createElement('div')
 el.className='tile'
 el.innerHTML='<span></span><video autoplay playsinline></video><em></em>'
 el.querySelector('span').textContent=Array.from(label)[0]?.toUpperCase()||'?'
 installPin(el,label)
 tiles.append(el)
 layout()
 return el
}
function layout(){
 const n=tiles.children.length
 tiles.style.setProperty('--cols',innerWidth<720&&n<=3?1:Math.ceil(Math.sqrt(n)))
 $('#count').innerHTML=icon('users')+n
 focusLayout()
}
window.addEventListener('resize',layout)
function show(el,info){
 el.querySelector('video').hidden=!info.video
 el.classList.toggle('presenting',!!info.screen)
 focusLayout()
 const caption=el.querySelector('em')
 caption.innerHTML=info.audio?'':icon('mic-off')
 caption.append(info.name+(info.screen?' · Presenting':''))
}
function bind(el,stream,mute=false){
 const video=el.querySelector('video')
 if(video.srcObject===stream)return
 video.muted=mute
 video.srcObject=stream
 video.play().catch(error=>{
  if(video.srcObject!==stream||error.name!=='NotAllowedError')return
  feedback('Tap the video to resume playback.')
  el.onclick=()=>video.play().then(()=>{feedback('');el.onclick=null})
 })
}
const info=()=>({name:nameTag,audio:on.audio,video:on.video,screen:false})
function broadcast(data){
 for(const p of peers.values())if(p.conn.open)p.conn.send(data)
}
function refresh(){
 show(me,{...info(),name:nameTag+' (you)'})
 roomUpdate()
 broadcast({type:'state',...info()})
}
function outgoing(){
 return new MediaStream([mix.stream.getAudioTracks()[0],videoTrack()])
}
async function updateTracks(){
 for(const p of peers.values()){
  if(!p.call)continue
  for(const track of outgoing().getTracks()){
   const sender=p.call.peerConnection.getSenders().find(s=>s.track?.kind===track.kind)
   if(sender&&sender.track!==track)await sender.replaceTrack(track)
  }
 }
 bind(me,outgoing(),true)
 refresh()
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
 attach(peer.connect(id,{reliable:true,metadata:{key,name:nameTag},serialization:'json'}),true)
}
function attach(conn,initiator,admit=false,verified=false){
 const id=conn.peer
 if(finished||peers.has(id)||(!initiator&&conn.metadata?.key!==key)){
  conn.close()
  return
 }
 if(isHost()&&passHash&&!admit&&!verified)return challenge(conn)
 if(isHost()&&locked&&!admit)return queueGuest(conn)
 const p={conn}
 peers.set(id,p)
 const drop=()=>{
  if(peers.get(id)!==p)return
  peers.delete(id)
  detachSpeech(id)
  endPeerSharing(p)
  disconnectAudio(p)
  p.cursor?.remove()
  if(pinned===p.el)pinned=null
  p.el?.remove()
  p.call?.close()
  conn.close()
  layout()
  if(finished)return
  roomUpdate()
  if(id===host)leave('The host left or the connection was lost. You can rejoin.')
  else feedback(p.name?p.name+' left.':'Connection failed. Try another network or rejoin.')
 }
 conn.on('close',drop)
 conn.on('error',drop)
 setTimeout(()=>{if(!p.el&&!p.waiting)drop()},20000)
 function welcome(){
  conn.send({type:'state',...info()})
  if(raised)conn.send({type:'hand',raised:true})
  if(isHost()){
   conn.send({type:'board',active:!boardView.hidden})
   conn.send({type:'recording',active:!!recorder})
   for(let i=0;i<lines.length;i+=120)conn.send({type:'ink',lines:lines.slice(i,i+120)})
  }
  if(peer.id===host){
   const ids=[...peers.keys()].filter(other=>other!==id&&peers.get(other).conn.open)
   conn.send({type:'peers',ids})
  }
 }
 if(conn.open)welcome();else conn.on('open',welcome)
 conn.on('data',data=>{
  if(!data||peers.get(id)!==p)return
  if(id===host&&sessionEvent(p,data))return
  if(id===host&&data.type==='wait'){p.waiting=true;waitingMode(true);return}
  if(id===host&&data.type==='denied'){leave('The host declined your request.');return}
  if(id===host&&data.type==='state'){p.waiting=false;waitingMode(false)}
  receive(id,p,data)
  if(data.type==='peers'&&id===host&&Array.isArray(data.ids)){
   for(const other of data.ids)if(/^pxg-[a-f0-9-]{36}$/.test(other))link(other)
  }
  if(data.type==='chat'&&p.name&&typeof data.text==='string'){message(p.name,data.text.slice(0,1000));if(rail.hidden||$('#conversation').hidden||document.hidden)toast(p.name+': '+data.text.slice(0,80))}
  if(data.type!=='state'||typeof data.name!=='string')return
  if(!p.el){
   p.name=data.name.slice(0,32)
   p.el=tile(p.name)
   feedback(p.name+' joined.')
   if(display)sendShare(p)
   if(initiator)media(p,peer.call(id,outgoing(),{metadata:{key}}))
   if(p.stream)bind(p.el,p.stream)
  }
  show(p.el,{...data,name:p.name})
  p.muted=!data.audio
  roomUpdate()
 })
}
function media(p,call){
 p.call=call
 call.on('stream',stream=>{
  p.stream=stream
  registerAudio(p)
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
  if(first)roomAddress=host
  $('#access').hidden=!first
  if(!first&&!peers.has(host))link(host)
  else if(first)waitingMode(false)
  $('#record').hidden=!first
  feedback(first?'You’re the host. Invite others to join. Keep this tab open.':'Connecting to host…')
 })
 client.on('connection',conn=>attach(conn,false))
 client.on('call',call=>{
  const p=peers.get(call.peer)
  if(!p?.conn.open||call.metadata?.key!==key||p.waiting)return call.close()
  if(call.metadata?.presentation)return receiveShare(p,call)
  if(p.call)return call.close()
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
 endSession()
 teardown()
 $('#screen').classList.remove('selected')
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
 document.querySelector('.sky').hidden=false
 document.body.append(panel)
 stage.hidden=true
 $('main').hidden=false
 $('#start').disabled=false
 feedback(text)
}
$('#leave').onclick=()=>askLeave()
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
  await prepareAudio()
  passHash=$('#hostPassword').value?await derivePass($('#hostPassword').value):''
  $('#hostPassword').value=''
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('primex-'+key))
  roomAddress=host='px-'+Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
  $('main').hidden=true
  document.querySelector('.sky').hidden=true
  stage.hidden=false
  stage.append(panel)
  $('time').textContent='0:00'
  me=tile(nameTag)
  bind(me,outgoing(),true)
  started=Date.now()
  $('#record').hidden=true
  refresh()
  feedback('Connecting…')
  connect(true)
 }catch{leave('Could not start the meeting. Check browser permissions and try again.')}
}


