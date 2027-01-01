'use strict'
let switching=false
let guest=/^#pxcanvas-[a-f0-9-]{36}$/.test(location.hash),live=false,client=null,room=guest?location.hash.slice(1):'',mic=null,myName=localStorage.canvasName||'Guest '+Math.floor(Math.random()*900+100),lastCursor=0,ready=false
const channels=new Map(),calls=new Map(),audio=new Map()
function paintMembers(){
 const el=$('#members');el.replaceChildren()
 for(const user of [...peers.values()].slice(0,4)){
  const b=document.createElement('button');b.title='Go to '+user.name;b.textContent=user.name[0];b.style.setProperty('--c',user.color)
  b.onclick=()=>{if(user.p)moveView({...view,x:innerWidth/2-user.p.x*view.z,y:innerHeight/2-user.p.y*view.z})}
  el.append(b)
 }
 if(panel==='share')show('share')
}
function send(msg){
 if(!live||!client?.open)return
 const packet={...msg,by:client.id,name:msg.type==='title'?msg.name:myName}
 for(const c of channels.values())if(c.open)c.send(packet)
}
function cursor(p){
 if(!ready||performance.now()-lastCursor<50)return
 lastCursor=performance.now();send({type:'cursor',p,page})
}
function broadcastChanges(changes){if(ready)send({type:'changes',changes})}
function previewObjects(list){
 if(!ready||!list.length||list.some(o=>o.src))return
 send({type:'preview',changes:list.map(o=>[o.id,o])})
}
function person(id,name){
 if(!id||id===client?.id||typeof id!=='string')return
 const n=String(name||'Guest').slice(0,26)
 if(peers.has(id)){peers.get(id).name=n;paintMembers();return}
 const color=palette[[0,1,2,3,4,5][[...id].reduce((s,c)=>s+c.charCodeAt(0),0)%6]]
 peers.set(id,{name:n,color});paintMembers();toast(n+' joined')
 if(mic)callPeer(id)
}
function departed(id){
 const user=peers.get(id)
 if(user)toast(user.name+' left')
 for(const [key,g] of ghosts)if(g.by===id)ghosts.delete(key)
 peers.delete(id);calls.get(id)?.close();calls.delete(id);audio.get(id)?.remove();audio.delete(id);paintMembers();paint()
}
function receive(c,m){
 if(!m||typeof m!=='object')return
 if(!guest){
  m.by=c.peer
  if(!['page','cursor','changes','preview','hello','timer','title','talk','meet'].includes(m.type))return
 }
 if(m.type==='snapshot'&&guest){
  loadBoard(m.board);loaded=true;ready=true;timer(Number(m.deadline)||0,false,+m.totalSeconds||300,+m.paused||0)
  for(const [id,n] of m.people)person(id,n)
  save();paintMembers();return
 }
 if(m.type==='hello')person(m.by,m.name)
 if(m.type==='left'&&guest)departed(m.id)
 if(m.type==='cursor'&&peers.has(m.by)){peers.get(m.by).p=m.p;peers.get(m.by).page=m.page;paint()}
 if(['changes','preview'].includes(m.type)&&Array.isArray(m.changes)){
  if(m.type==='preview'){
   for(const [id,value] of m.changes){
    const o=clean(value)
    if(!o||id!==o.id)continue
    const ghost={o,by:m.by}
    ghosts.set(id,ghost)
    setTimeout(()=>{if(ghosts.get(id)===ghost){ghosts.delete(id);paint()}},2500)
   }
  }else{
   for(const [id] of m.changes)ghosts.delete(id)
   apply(m.changes,true)
  }
  if(m.type==='changes'){save();redraw()}else paint()
 }
 if(m.type==='title'){boardName=String(m.name).slice(0,70);redraw();save()}
 if(m.type==='page'&&typeof m.item?.id==='string'){
  const list=pages.filter(p=>p.id!==m.item.id);setPages([...list,m.item]);save();redraw()
 }
 if(m.type==='timer')timer(Number(m.t)||0,false,+m.duration||300,+m.remaining||0)
 if(m.type==='talk'&&mic&&peers.has(m.by))callPeer(m.by)

 if(!guest)for(const other of channels.values())if(other!==c&&other.open)other.send(m)
}
function attach(c){
 c.on('open',()=>{
  channels.set(c.peer,c)
  if(!guest)c.send({type:'snapshot',board:snapshot(),deadline,totalSeconds,paused,people:[[client.id,myName],...[...peers].map(([id,v])=>[id,v.name])]})
  else send({type:'hello'})
 })
 c.on('data',m=>{try{receive(c,m)}catch{toast('Could not read a shared edit.')}})
 c.on('error',()=>toast('Connection interrupted.'))
 c.on('close',()=>{
  if(channels.get(c.peer)!==c)return
  channels.delete(c.peer)
  if(!guest){departed(c.peer);send({type:'left',id:c.peer})}
  else{disconnect();toast('Host disconnected. Your copy is available locally.')}
 })
}
function connect(){
 if(live)return
 room=guest?room:'pxcanvas-'+uid()
 live=true;ready=false
 client=new Peer(guest?'pxdraw-'+uid():room,{secure:true,config:{iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}]}})
 const active=client
 setTimeout(()=>{if(client===active&&!ready){disconnect();toast('Session timed out. Check the link and retry.')}},25000)
 client.on('open',()=>{
  if(active!==client)return
  if(guest)attach(client.connect(room,{reliable:true}))
  else{ready=true;toast('Sharing is ready');if(panel==='share')show('share')}
 })
 client.on('connection',c=>{if(!guest)attach(c);else c.close()})
 client.on('call',call=>{
  if(!peers.has(call.peer)||!mic){call.close();return}
  call.answer(mic);listen(call)
 })
 client.on('error',err=>{
  if(active!==client)return
  if(!ready){disconnect();toast('Could not join. Check the host is online.');return}
  toast('Connection error · '+err.type)
 })
}
function disconnect(){
 live=ready=false;channels.clear();client?.destroy();client=null
 stopVoice();ghosts.clear();peers.clear();paintMembers();paint()
}
function sharing(){
 section.replaceChildren()
 row('Your name · '+myName,'user-round',()=>ask('Display name',myName,t=>{
  if(t){myName=localStorage.canvasName=t.slice(0,26);send({type:'hello'});show('share')}
 }))
 if(!live)row(guest?'Reconnect to host':'Start live session','users',()=>{connect();show('share')})
 else if(!ready)info('Connecting…')
 else{
  info('Anyone with this link can edit. Keep the host tab open. Only share with people you trust.')
  row('Copy invitation link','link-2',async()=>{
   const url=location.href.split('#')[0]+'#'+room
   try{await navigator.clipboard.writeText(url);toast('Link copied')}catch{ask('Copy this link',url,()=>{})}
  }).className='primary'
  row(mic?'Leave voice chat':'Join voice chat',mic?'mic':'mic-off',voice)
  for(const u of peers.values())row(u.name,'user-round',()=>{if(u.p){moveView({...view,x:innerWidth/2-u.p.x*view.z,y:innerHeight/2-u.p.y*view.z});hide()}})
 }
 row('Open PrimeX Meet','video',actions.meet)
 if(live)row(guest?'Leave session':'Stop sharing','phone-off',()=>{disconnect();show('share')},true)
}
function listen(call){
 calls.set(call.peer,call)
 call.on('stream',stream=>{
  let el=audio.get(call.peer)
  if(!el){el=document.createElement('audio');el.autoplay=true;document.body.append(el);audio.set(call.peer,el)}
  el.srcObject=stream;el.play().catch(()=>toast('Tap to enable audio'))
 })
 call.on('close',()=>{if(calls.get(call.peer)===call){calls.delete(call.peer);audio.get(call.peer)?.remove();audio.delete(call.peer)}})
}
function callPeer(id){if(!calls.has(id)&&mic&&client?.open)listen(client.call(id,mic))}
function stopVoice(){
 mic?.getTracks().forEach(t=>t.stop());mic=null
 for(const call of calls.values())call.close()
 for(const el of audio.values())el.remove()
 calls.clear();audio.clear();updateMic()
}
function updateMic(){
 const b=$('[data-act=mic]');b.innerHTML=icon(mic?'mic':'mic-off');b.setAttribute('aria-pressed',String(!!mic))
 if(panel==='share')sharing()
}
async function voice(){
 if(!ready){show('share');return}
 if(mic){stopVoice();return}
 try{
  mic=await navigator.mediaDevices.getUserMedia({audio:true})
  if(!ready)return stopVoice()
  updateMic();send({type:'talk'});toast('Voice chat on')
 }catch{toast('Microphone unavailable. Check browser permissions.')}
}
window.addEventListener('pagehide',()=>{save();disconnect()})
let width=innerWidth,height=innerHeight
window.addEventListener('resize',()=>{
 cancelAnimationFrame(animation)
 setView({...view,x:view.x+(innerWidth-width)/2,y:view.y+(innerHeight-height)/2})
 width=innerWidth;height=innerHeight;paint()
})
init()
