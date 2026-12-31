let unread=0,passHash='',roomAddress,alias,challengeLink
function setUnread(n){
 unread=n
 const b=$('#toggle')
 b.classList.toggle('unread',n>0)
 b.dataset.unread=n>99?'99+':String(n)
 b.setAttribute('aria-label',n?'Chat, '+n+' unread':'Chat')
}
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&!rail.hidden&&!$('#conversation').hidden)setUnread(0)
})
const handset=matchMedia('(max-width:820px)')
const hand=$('#hand'),chatButton=$('#toggle'),dock=$('#controls')
hand.append(document.createElement('span'))
function toolbar(){
 const compact=handset.matches
 const share=!!navigator.mediaDevices?.getDisplayMedia
 const topChat=compact&&share
 $('#more').title=compact?'Settings':'Meeting tools'
 $('#more').setAttribute('aria-label',$('#more').title)
 $('#count').hidden=topChat
 $('#screen').hidden=!share
 $('#call').classList.toggle('topChat',topChat)
 if(topChat)$('#count').after(chatButton)
 else dock.insertBefore(chatButton,$('#leave'))
 if(compact)$('#emojis').append(hand)
 else $('#react').after(hand)
 hand.querySelector('span').textContent=hand.title
 layout()
}
handset.addEventListener('change',toolbar)
toolbar()
new ResizeObserver(()=>layout()).observe($('#center'))
let drag
tiles.addEventListener('pointerdown',e=>{
 const el=e.target.closest('.selfFloat')
 if(!el)return
 const r=el.getBoundingClientRect()
 drag={el,x:e.clientX-r.left,y:e.clientY-r.top}
 el.setPointerCapture(e.pointerId)
})
tiles.addEventListener('pointermove',e=>{
 if(!drag)return
 const r=tiles.getBoundingClientRect(),{el,x,y}=drag
 el.style.setProperty('--floatX',Math.max(1,Math.min(99-el.offsetWidth/r.width*100,100*(e.clientX-r.left-x)/r.width))+'%')
 el.style.setProperty('--floatY',Math.max(1,Math.min(99-el.offsetHeight/r.height*100,100*(e.clientY-r.top-y)/r.height))+'%')
})
tiles.addEventListener('lostpointercapture',()=>drag=null)
window.addEventListener('beforeunload',e=>{
 if(!stage.hidden&&!finished){e.preventDefault();e.returnValue=true}
})
const exitDialog=$('#exit')
function askLeave(){
 panel.close()
 const owner=isHost(),next=[...peers.values()].find(p=>p.el&&p.conn.open)
 $('#endAll').hidden=!owner
 $('#exit p').textContent=owner&&next?'If you leave, '+next.name+' will host the call.':'Your microphone and camera will disconnect.'
 exitDialog.showModal()
}
$('#stay').onclick=()=>exitDialog.close()
exitDialog.onclick=e=>{if(e.target===exitDialog&&e.target.getBoundingClientRect().top>e.clientY)exitDialog.close()}
function finishCall(all){
 exitDialog.close()
 if(recorder)stopRecording()
 if(isHost()){
  const next=[...peers.values()].find(p=>p.el&&p.conn.open)
  if(all)broadcast({type:'end'})
  else if(next){
   for(const p of peers.values())if(p.conn.open)p.conn.send({type:'handover',id:next.conn.peer,locked,verifier:p===next?passHash:''})
  }
 }
 setTimeout(()=>leave(all?'Meeting ended.':'You left the meeting.'),400)
}
$('#justLeave').onclick=()=>finishCall(false)
$('#endAll').onclick=()=>finishCall(true)

// Keep the original invitation address after an orderly host handover.
function claimAddress(attempt=0){
 if(!isHost()||finished)return
 const a=alias=new Peer(roomAddress,{secure:true})
 a.on('error',err=>{
  if(a!==alias||finished)return
  if(err.type==='unavailable-id'&&attempt<12)setTimeout(()=>claimAddress(attempt+1),1100)
  else toast('The call can continue, but the invite link could not reconnect.')
 })
 a.on('connection',conn=>conn.on('open',()=>{
  if(conn.metadata?.key!==key)return conn.close()
  conn.send({type:'redirect',id:peer.id})
  setTimeout(()=>conn.close(),500)
 }))
}
function sessionEvent(p,data){
 if(data.type==='redirect'&&!p.el&&/^pxg-[a-f0-9-]{36}$/.test(data.id)){
  host=data.id
  peers.delete(p.conn.peer);p.conn.close();link(host)
  return true
 }
 if(data.type==='handover'&&(data.id===peer.id||peers.has(data.id))){
  host=data.id
  if(isHost()){
   locked=!!data.locked;passHash=data.verifier||''
   $('#record').hidden=$('#access').hidden=false
   $('#rec').hidden=true
   setTimeout(()=>claimAddress(),950)
   toast('You now host this meeting.')
  }
  roomUpdate();return true
 }
 if(data.type==='password'){
  p.waiting=true
  challengeLink=p.conn
  $('#gate').hidden=false
  $('#space').inert=true
  $('#verifyPass output').textContent=data.retry?'Incorrect password. Try again.':''
  $('#verifyPass input').focus()
  toast('')
  return true
 }
 if(data.type==='state'||data.type==='wait'){
  $('#gate').hidden=true
  challengeLink=null
 }
 return false
}
async function derivePass(password){
 const bytes=new TextEncoder()
 const secret=await crypto.subtle.importKey('raw',bytes.encode(password),'PBKDF2',false,['deriveBits'])
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:bytes.encode('PrimeX-'+key),iterations:600000,hash:'SHA-256'},secret,256)
 return Array.from(new Uint8Array(bits),n=>n.toString(16).padStart(2,'0')).join('')
}
function challenge(conn){
 let attempts=0,busy=false
 const request=()=>conn.send({type:'password',retry:attempts>0})
 async function check(data){
  if(busy||data?.type!=='answer'||typeof data.password!=='string'||data.password.length>128)return
  busy=true
  const candidate=await derivePass(data.password)
  busy=false
  if(!conn.open||finished)return
  if(!passHash||candidate===passHash){
   conn.off('data',check)
   if(locked)queueGuest(conn)
   else{attach(conn,false,false,true);conn.send({type:'admitted'})}
  }else if(++attempts<5)request()
  else{conn.send({type:'denied'});setTimeout(()=>conn.close(),400)}
 }
 conn.on('data',check)
 if(conn.open)request();else conn.on('open',request)
}
$('#verifyPass').onsubmit=e=>{
 e.preventDefault()
 challengeLink?.send({type:'answer',password:$('#verifyPass input').value})
 e.target.reset()
}
$('#backGate').onclick=()=>leave('Request cancelled.')
$('#access').onclick=()=>{
 $('#clearPass').hidden=!passHash
 menu('passForm',passHash?'Change password':'Meeting password')
}
$('#setPass').onclick=async()=>{
 const input=$('#passForm input')
 if(!input.value){problem.textContent='Enter a meeting password.';return}
 const current=session
 const value=await derivePass(input.value)
 if(session!==current||!isHost())return
 passHash=value;input.value='';panel.close();toast('Password set for new arrivals.')
}
$('#clearPass').onclick=()=>{passHash='';panel.close();toast('Password removed.')}
function endSession(){
 exitDialog.close();alias?.destroy();alias=null
 challengeLink=null;passHash='';$('#gate').hidden=true
 $('#verifyPass').reset();$('#passForm input').value=''
 setUnread(0)
}
