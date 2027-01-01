'use strict'
const devices=new Map(),known=new Map(),local=new BroadcastChannel('primex-drop-v2')
let scanning=localStorage.pxScan!=='false',hub,pending,online=false
function announce(){
 if(scanning)local.postMessage({code,name:nameTag})
}
function notice(id,name,source){
 if(!scanning||!/^\d{8}$/.test(id)||id===code||typeof name!=='string'||devices.has(id))return
 if(!known.has(id)&&known.size>=10)return
 known.set(id,{name:name.slice(0,25),source,time:Date.now()})
 renderDevices()
}
local.onmessage=e=>{
 const m=e.data
 if(m?.to===code){if(m.sdp)signal(m,answer=>local.postMessage({...answer,to:m.code}));return}
 if(!m?.to&&m?.code!==code&&scanning){
  const fresh=!known.has(m.code)
  notice(m.code,m.name,'tab')
  if(fresh&&!devices.has(m.code))announce()
 }
}
function roster(){
 const peers=[...devices.values()].filter(d=>d.ready&&d.online&&d.discoverable).map(d=>[d.id,d.name])
 for(const d of devices.values())if(d.ready&&d.online)sendMsg(d,{type:'peers',peers})
}
setInterval(()=>{
 announce();roster()
 for(const [id,k] of known)if(Date.now()-k.time>13500){known.delete(id);renderDevices()}
},6000)
function toggleDiscovery(){
 scanning=!scanning
 const b=$('#scanToggle');b.setAttribute('aria-pressed',scanning);b.lastChild.textContent=scanning?'Auto scan':'Scan off'
 for(const d of devices.values())if(d.ready)sendMsg(d,{type:'visibility',visible:scanning})
 localStorage.pxScan=String(scanning)
 if(!scanning){endCircle();known.clear()}else{announce();reconnectKnown()}
 renderDevices()
}
function renderDevices(){
 const sky=$('#satellites'),targets=$('#targets')
 sky.replaceChildren();targets.replaceChildren()
 const entries=[...devices,...known].filter(([id,d])=>devices.get(id)===d||!devices.has(id))
 entries.slice(0,6).forEach(([id,d],i)=>{
  const node=el('div','','node')
  const [x,y]=[[18,34],[82,63],[75,18],[28,80],[50,13],[55,85]][i]
  node.style.left=x+'%';node.style.top=y+'%'
  const b=btn('',()=>devices.has(id)?inspect(d):connectCode(id))
  if(d.ready)b.ondrop=e=>{
   e.preventDefault();e.stopPropagation();document.ondragleave()
   if(e.dataTransfer.files.length){add(e.dataTransfer.files);for(const peer of devices.values())peer.selected=peer===d;renderDevices()}
  }
  b.innerHTML=icon(d.ready?'user-round':d.pc?'timer':'monitor');b.title=d.name
  b.setAttribute('aria-pressed',!!d.ready&&d.selected)
  node.append(b,el('span',d.name));sky.append(node)
 })
 for(const [id,d] of entries){
  const b=btn(d.name,()=>{
   if(!devices.has(id))connectCode(id)
   else if(!d.ready)inspect(d)
   else{d.selected=!d.selected;renderDevices()}
  })
  b.setAttribute('aria-pressed',!!d.ready&&d.selected)
  if(d.ready&&d.selected)b.insertAdjacentHTML('afterbegin',icon('check'))
  b.title=d.ready?'Toggle recipient':'Pair device';targets.append(b)
 }
 if(!entries.length)targets.textContent='Pair by code or QR to send.'
 updateSend();updateScene()
}
function inspect(d){
 modal(d.name,para(d.ready?'Connected · '+d.id:'Pairing · '+d.id),
 ...(!d.accepted?[btn('Accept connection',()=>approve(d),'primary')]:[]),
 btn('Disconnect',()=>{suppressed.add(d.id);sheet.close();drop(d)}))
}
function approve(d){
 d.accepted=true;sheet.close();sendMsg(d,{type:'yes'});activate(d)
}
function activate(d){
 if(d.closed||!d.remote||!d.accepted||d.ready)return
 d.ready=true;d.selected=!d.auto&&!d.passive;rememberDevice(d);sendMsg(d,{type:'visibility',visible:scanning});renderDevices();toast(d.name+' connected');roster();recover(d)
 if(d.initiator){
  for(const kind of ['audio','video'])d.pc.addTransceiver(kind,{direction:'sendrecv'})
  d.pc.setLocalDescription().then(()=>sendMsg(d,{type:'tracks',sdp:d.pc.localDescription.sdp})).catch(()=>toast('Live media unavailable'))
 }
}
function drop(d){
 if(d.closed)return
 d.closed=true;d.ready=false
 if(devices.get(d.id)===d){devices.delete(d.id);interrupted(d)}
 d.pc.close();d.figure?.remove()
 if(d.broadcast&&![...devices.values()].some(a=>a.broadcast)){
  for(const [kind,id] of [['audio','#mic'],['video','#cam']]){
   own[kind]?.stop();own[kind]=null;$(id).setAttribute('aria-pressed','false')
  }
  $('#self')?.remove()
 }
 renderDevices()
}
function sendMsg(d,data){
 if(d.ch?.readyState==='open')d.ch.send(JSON.stringify(data))
}
function attach(d,ch){
 d.ch=ch;ch.binaryType='arraybuffer'
 ch.onopen=()=>{
  if(pending===d){pending=null;sheet.close()}
  identify(d).catch(()=>drop(d))
 }
 ch.onclose=()=>drop(d)
 let chain=Promise.resolve()
 ch.onmessage=e=>{
  chain=chain.then(async()=>{
   if(d.closed)return
   if(typeof e.data!=='string'){if(d.ready)await receiveChunk(d,e.data);return}
   const m=JSON.parse(e.data)
   if(m.type==='hello'&&!d.id){
    if(!/^\d{8}$/.test(m.id)||m.id===code||devices.has(m.id)||d.expected&&d.expected!==m.id)return drop(d)
    d.passive=!!m.auto;d.id=m.id;d.name=String(m.name).slice(0,25);if(!await verifyDevice(d,m)||devices.has(d.id))return drop(d)
    devices.set(d.id,d);known.delete(d.id)
    renderDevices()
    if(d.accepted)sendMsg(d,{type:'yes'})
    else if(!sheet.open)inspect(d)
    else toast('Tap '+d.name+' to review pairing')
   }else if(m.type==='yes'&&d.id){d.remote=true;activate(d)}
   else if(d.ready){
    if(m.type==='visibility'){d.discoverable=!!m.visible;roster()}
    else if(m.type==='tracks'&&!d.negotiated){
     d.negotiated=true
     await d.pc.setRemoteDescription({type:d.initiator?'answer':'offer',sdp:m.sdp})
     if(!d.initiator){
      for(const t of d.pc.getTransceivers())t.direction='sendrecv'
      await d.pc.setLocalDescription()
      sendMsg(d,{type:'tracks',sdp:d.pc.localDescription.sdp})
     }
     publish(d)
    }else if(m.type==='peers'&&d.online)for(const [id,n] of m.peers.slice(0,10))notice(id,n,'room')
    else if(m.type==='live'||m.type==='watch')mediaMessage(d,m)
    else await fileMessage(d,m)
   }
  }).catch(err=>{console.warn(err);toast('Transfer interrupted. Check storage and reconnect.');drop(d)})
 }
}
function makePeer(initiator,network,expected){
 const pc=new RTCPeerConnection({iceServers:network?[{urls:'stun:stun.l.google.com:19302'}]:[]})
 const d={pc,initiator,accepted:initiator,online:network,expected,stream:new MediaStream()}
 pc.ontrack=e=>d.stream.addTrack(e.track)
 pc.onconnectionstatechange=()=>{if(['closed','failed'].includes(pc.connectionState))drop(d)}
 if(initiator){

  attach(d,pc.createDataChannel('drop'))
 }else pc.ondatachannel=e=>attach(d,e.channel)
 setTimeout(()=>{if(!d.id)drop(d)},180000)
 return d
}
async function describe(d,offer){
 const pc=d.pc
 if(offer){
  await pc.setRemoteDescription({type:'offer',sdp:offer})
  for(const t of pc.getTransceivers())t.direction='sendrecv'
 }
 await pc.setLocalDescription(await (offer?pc.createAnswer():pc.createOffer()))
 if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
  pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')resolve()}
  setTimeout(resolve,3500)
 })
 return {code,sdp:pc.localDescription.sdp,answer:!!offer}
}
const outgoing=new Map()
async function signal(m,reply,network=false){
 try{
  if(m.answer){
   const d=outgoing.get(m.code);if(!d)return
   outgoing.delete(m.code);await d.pc.setRemoteDescription({type:'answer',sdp:m.sdp})
  }else{
   if(devices.has(m.code)||typeof m.sdp!=='string'||m.sdp.length>50000)return
   const d=makePeer(false,network,m.code)
   reply(await describe(d,m.sdp))
  }
 }catch{toast('Pairing failed. Request a new code.')}
}
function socket(c){
 c.on('data',m=>{if(c.peer==='pxd2-'+m?.code)signal(m,r=>c.send(r),true)})
 c.on('error',()=>toast('Pairing unavailable. Try offline pairing.'))
 setTimeout(()=>c.close(),45000)
}
function startHub(){
 if(hub&&!hub.destroyed){if(hub.disconnected)hub.reconnect();return}
 hub=new Peer('pxd2-'+code,{secure:true})
 hub.on('open',()=>{online=true;$('#digits').textContent=code.slice(0,4)+' '+code.slice(4)
  setTimeout(reconnectKnown,700)
  if(location.hash){const id=location.hash.slice(1);history.replaceState(null,'',location.pathname);connectCode(id)}
 })
 hub.on('connection',socket)
 hub.on('disconnected',()=>{online=false;$('#digits').textContent='Offline'})
 hub.on('error',e=>{
  if(e.type==='peer-unavailable'&&![...outgoing.values()].some(d=>d.auto))toast('Device unavailable. Check the code.')
  else if(!online)$('#digits').textContent='Offline'
 })
}
window.addEventListener('online',startHub)
async function connectCode(text,auto=false){
 const id=text.split('#').pop().replace(/[\s-]/g,'')
 if(!/^\d{8}$/.test(id)||id===code)return toast('Enter another device’s eight digits.')
 if(devices.has(id))return inspect(devices.get(id))
 const network=known.get(id)?.source!=='tab'
 if(network&&!online){startHub();return toast('Online code unavailable. Use Offline to pair directly.')}
 const d=makePeer(true,network,id);d.auto=auto;outgoing.set(id,d)
 if(!auto)toast('Connecting to '+id+'…')
 try{
  const msg=await describe(d)
  if(network){
   const c=hub.connect('pxd2-'+id,{reliable:true});socket(c);c.on('open',()=>c.send(msg))
  }else local.postMessage({...msg,to:id})
  setTimeout(()=>{if(!d.id){if(outgoing.get(id)===d)outgoing.delete(id);drop(d);if(!auto)toast('No connection. Check both devices and retry.')}},25000)
 }catch{drop(d);toast('Could not connect.')}
}
function offlineMenu(){
 modal('Offline pairing',para('Use the same Wi-Fi, hotspot or wired network. Choose Create on one device and Scan on the other. Scan the reply back on the first device.'),
 btn('Create offline QR',()=>offlineExchange(),'primary'),btn('Scan offline QR',()=>scan()),...(pending?[btn('Show current QR',()=>showOffline(pending))]:[]))
}
async function offlineExchange(offer){
 try{
  if(pending)drop(pending)
  const d=pending=makePeer(!offer,false,offer?.code)
  modal('Preparing QR',para('Gathering local connection information…'))
  const data=await describe(d,offer?.sdp)
  d.payload='PXD2:'+btoa(String.fromCharCode(...fflate.deflateSync(fflate.strToU8(JSON.stringify(data)))))
  d.reply=!!offer;showOffline(d)
 }catch{modal('Could not pair',para('Check your network and create a fresh QR.'))}
}
function showOffline(d){
 const text=d.reply?'Scan this reply on the first device.':'Scan with Drop on the second device, then scan its reply here.'
 modal(d.reply?'Reply QR':'Offline QR',para(text),btn('Copy pairing text',()=>copyText(d.payload)),...(!d.reply?[btn('Scan reply',()=>scan(),'primary')]:[]))
 try{body.children[0].after(qr(d.payload))}catch{body.append(para('QR too large. Exchange the pairing text instead.'))}
}
async function decode(text){
 sheet.close()
 try{
  if(!text.startsWith('PXD2:'))return connectCode(text)
  if(text.length>16000)throw Error()
  const m=JSON.parse(fflate.strFromU8(fflate.inflateSync(Uint8Array.from(atob(text.slice(5)),c=>c.charCodeAt(0)),{out:new Uint8Array(60000)})))
  if(!/^\d{8}$/.test(m.code)||m.code===code)throw Error()
  if(!m.answer)return offlineExchange(m)
  if(!pending||pending.reply)throw Error()
  pending.expected=m.code
  await pending.pc.setRemoteDescription({type:'answer',sdp:m.sdp})
 }catch{toast('Invalid or expired QR. Start offline pairing again.')}
}


const own={audio:null,video:null}
const selectedPeers=()=>[...devices.values()].filter(d=>d.ready&&d.selected)
function showStream(d){
 if(!d.figure){
  const fig=d.figure=el('figure'),video=el('video')
  video.autoplay=true;video.controls=true;video.playsInline=true;video.srcObject=d.stream
  fig.append(video,el('figcaption',d.name),btn('Stop watching',()=>{
   sendMsg(d,{type:'watch',allow:false});fig.remove();d.figure=null;video.srcObject=null
  }))
  $('#live').append(fig)
 }
}
function publish(d){
 for(const t of d.pc.getTransceivers()){
  const track=own[t.receiver.track.kind]
  t.sender.replaceTrack(d.allowed&&d.broadcast?track:null).catch(()=>toast('Media unavailable.'))
 }
}
function mediaMessage(d,m){
 if(m.type==='watch'){d.allowed=d.broadcast&&!!m.allow;publish(d);return}
 if(!m.active){d.request?.remove();d.figure?.remove();d.figure=null;return}
 if(d.figure||d.request?.isConnected)return
 showActivity()
 const row=d.request=el('div','','item')
 row.append(el('span',d.name+' · Live audio / video'),btn('Watch',()=>{row.remove();sendMsg(d,{type:'watch',allow:true});showStream(d)},'primary'),btn('Dismiss',()=>row.remove()))
 $('#live').append(row)
}
for(const [kind,id] of [['audio','#mic'],['video','#cam']]){
 const b=$(id)
 b.onclick=async()=>{
  const list=selectedPeers()
  if(!own[kind]&&!list.length)return toast('Select paired devices first.')
  if(!own[kind]&&Object.values(own).some(Boolean)&&[...devices.values()].some(d=>!!d.broadcast!==list.includes(d)))return toast('Stop live sharing before changing recipients.')
  b.disabled=true
  try{
   if(own[kind]){own[kind].stop();own[kind]=null}
   else{
    own[kind]=(await navigator.mediaDevices.getUserMedia({[kind]:true})).getTracks()[0]
    own[kind].onended=()=>b.click()
   }
   const active=Object.values(own).some(Boolean)
   const existing=[...devices.values()].some(d=>d.broadcast)
   b.setAttribute('aria-pressed',!!own[kind])
   for(const d of devices.values())if(d.ready&&(existing?d.broadcast:list.includes(d))){
    d.broadcast=active;publish(d);sendMsg(d,{type:'live',active})
    if(!active)d.allowed=false
   }
   $('#self')?.remove()
   if(active){
    const fig=el('figure');fig.id='self'
    if(own.video){
     const v=el('video');v.autoplay=v.muted=v.playsInline=true;v.srcObject=new MediaStream([own.video]);fig.append(v)
    }
    fig.append(el('figcaption','Sharing '+Object.keys(own).filter(k=>own[k]).join(' + ')+' with '+[...devices.values()].filter(d=>d.broadcast).map(d=>d.name).join(', ')))
    $('#live').prepend(fig)
   }
  }catch{toast('Check browser permissions and device availability.')}
  b.disabled=false
 }
}
