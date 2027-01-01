'use strict'
let installPrompt
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e})
window.addEventListener('appinstalled',()=>{$('#install').hidden=true;toast('Drop installed')})
if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)$('#install').hidden=true
$('#install').insertAdjacentHTML('afterbegin',icon('download'))
$('#install').onclick=async()=>{
 if(installPrompt){await installPrompt.prompt();installPrompt=null}
 else modal('Install PrimeX Drop',para('On iPhone or iPad, open this page in Safari, tap Share and choose Add to Home Screen.'),para('On Android or desktop, open the browser menu and choose Install app or Add to Home screen if available.'),para($('#ready').textContent))
}
$('#quick').innerHTML=icon('qr')
$('#past').innerHTML=icon('folder-open')
function closeDrawers(){
 for(const panel of document.querySelectorAll('.drawer'))panel.hidden=true
}
function openDrawer(selector){
 closeDrawers()
 const panel=$(selector)
 panel.hidden=false
 if(selector!=='.activity'){
  $('#outbox').setAttribute('aria-pressed',selector==='.compose')
  $('#inbox').setAttribute('aria-pressed',selector==='.receive')
 }
 if(selector==='.receive'){
  $('#bigQR').replaceChildren(online?qr(link):para('For local pairing, choose Offline below.'))
  updateScene()
 }
}
function updateScene(){
 const count=[...devices.values()].filter(d=>d.ready).length
 $('#summary').textContent=count?count+' connected':known.size?known.size+' available':remembered.size?remembered.size+' remembered':'Pair a device'
 $('.me h2').textContent=count?'Connected':known.size?'Device found':'Ready to share'
 $('.me p').textContent=count?'Choose Send to share files.':known.size?'Tap a device to pair.':'Scan a QR or enter a code.'
 $('#saved').replaceChildren()
 for(const record of remembered.values()){
  const row=el('div','','item')
  row.append(el('span',record.name),btn(devices.has(record.id)?'View':'Connect',()=>{suppressed.delete(record.id);connectCode(record.id)}),btn('Forget',()=>{forgetDevice(record.id);updateScene()}))
  $('#saved').append(row)
 }
}
function showActivity(){openDrawer('.activity')}
for(const panel of document.querySelectorAll('.drawer')){
 const b=btn('×',closeDrawers,'round');b.title='Close panel';panel.firstChild.append(b)
}
$('#past').onclick=showActivity
$('#outbox').onclick=()=>openDrawer('.compose')
$('#inbox').onclick=$('#summary').onclick=$('#plane').onclick=()=>openDrawer('.receive')
$('#quick').onclick=()=>modal('Pair a device',btn('Scan QR',()=>scan(),'primary'),btn('Enter code',()=>$('#enter').click()),btn('My QR',()=>$('#invite').click()),btn('Discovery room',circlePrompt),btn('Offline pairing',offlineMenu))
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.drawer,.dock,dialog,.node,header,.pxToast'))closeDrawers()})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!sheet.open)closeDrawers()})
if(!scanning){$('#scanToggle').setAttribute('aria-pressed','false');$('#scanToggle').lastChild.textContent='Scan off'}
new MutationObserver(()=>$('#past').classList.toggle('badge',!!jobs.size)).observe($('#jobs'),{childList:true})
// Layered light ribbons rising from the transfer dock.
;(()=>{
 const canvas=$('#waves'),ctx=canvas.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion: reduce)')
 const points=Array.from({length:520},()=>[Math.random(),Math.random()*2-1,Math.random(),Math.random()*6.28])
 let last=0,raf
 function resize(){
  canvas.width=innerWidth;canvas.height=innerHeight
  cancelAnimationFrame(raf);frame(0)
 }
 function frame(t){
  if(!reduce.matches)raf=requestAnimationFrame(frame)
  if(t&&t-last<34)return
  last=t;t/=1000
  const w=canvas.width,h=canvas.height,c=w/2,light=document.body.classList.contains('light')
  const tone=light?'10,144,103':'55,255,174'
  ctx.clearRect(0,0,w,h)
  ctx.globalCompositeOperation=light?'source-over':'lighter'
  const k=Math.min(w*.39,h*.44)
  const grad=ctx.createLinearGradient(0,h,0,0)
  for(const [at,a] of [[0,.012],[.17,.031],[.39,.01],[.7,.004],[1,0]])grad.addColorStop(at,'rgba('+tone+','+a+')')
  ctx.strokeStyle=grad;ctx.lineWidth=Math.max(1,k*.012)
  for(let i=-125;i<=125;i++){
   const x=i/125,phase=t*.42+x*4
   ctx.beginPath()
   ctx.moveTo(c+x*k*.88,h+30)
   ctx.bezierCurveTo(c+x*k*.14,h*.78,c+x*k*.13+Math.sin(phase)*k*.14,h*.52,c+x*w*.8+Math.sin(phase)*k*.38,-35)
   ctx.stroke()
  }
  for(const [a,b,s,f] of points){
   const p=(a+t*(.024+s*.025))%1
   const y=h*(1-p),x=c+b*(k*.19+p*p*w*.73)+Math.sin(t*.46+f+p*5)*k*.16
   ctx.fillStyle='rgba('+(light?'6,99,69':s>.74?'227,255,115':tone)+','+Math.sin(Math.PI*p)*(.12+s*.57)+')'
   ctx.beginPath();ctx.arc(x,y,.55+s*1.45,0,Math.PI*2);ctx.fill()
  }
 }
 window.addEventListener('resize',resize);reduce.onchange=resize;resize()
})()

let circle
function endCircle(){
 if(!circle)return
 const old=circle;circle=null
 clearInterval(old.tick);clearTimeout(old.expire)
 old.host?.destroy();old.uplink?.close()
 for(const [id,k] of known)if(k.source==='circle')known.delete(id)
 $('#scanToggle').lastChild.textContent=scanning?'Auto scan':'Scan off';renderDevices()
}
function circlePrompt(){
 promptText('Discovery room','Private phrase · at least 8 characters','','Join for 10 minutes',async phrase=>{
  if(phrase.length<8)return toast('Use at least eight characters.')
  if(!online)return toast('Connect to the internet or choose offline QR.')
  if(!scanning)toggleDiscovery()
  endCircle()
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('px-room/'+phrase))
  const id='pxroom-'+Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
  const room=circle={links:new Set()}
  const self=()=>[code,nameTag]
  const share=()=>{
   if(circle!==room)return
   if(room.uplink?.open)room.uplink.send(self())
   if(!room.host?.open)return
   const entries=[self()]
   for(const c of room.links)if(c.open&&c.entry){entries.push(c.entry);notice(...c.entry,'circle')}
   for(const c of room.links)if(c.open)c.send(entries)
  }
  const host=room.host=new Peer(id,{secure:true})
  host.on('connection',c=>{
   if(room.links.size>=10)return c.close()
   room.links.add(c)
   c.on('close',()=>room.links.delete(c))
   c.on('error',()=>room.links.delete(c))
   c.on('data',v=>{
    if(!Array.isArray(v)||c.peer!=='pxd2-'+v[0]||typeof v[1]!=='string')return
    c.entry=[v[0],v[1].slice(0,25)];share()
   })
  })
  host.on('error',e=>{
   if(circle!==room)return
   if(e.type!=='unavailable-id'){endCircle();return toast('Room unavailable. Pair by QR instead.')}
   const c=room.uplink=hub.connect(id,{reliable:true})
   c.on('open',share)
   c.on('data',list=>{
    if(circle!==room||!Array.isArray(list))return
    for(const v of list.slice(0,11))if(Array.isArray(v))notice(v[0],v[1],'circle')
   })
   const leave=()=>{if(circle===room){endCircle();toast('Room closed. Connected devices can keep sharing.')}}
   c.on('close',leave);c.on('error',leave)
  })
  room.tick=setInterval(share,5000)
  room.expire=setTimeout(()=>{if(circle===room)endCircle()},600000)
  $('#scanToggle').lastChild.textContent='Discovery room'
  toast('Use the same phrase on your other devices.')
 })
}
$('#scanToggle').onclick=()=>modal('Device discovery',
 para('Automatically reconnect to remembered devices when both apps are online. For new devices, use the same private phrase on each screen.'),
 para('Anyone with the phrase can see your name and code for ten minutes. The first device keeps the room open.'),
 circle?btn('Leave discovery room',()=>{sheet.close();endCircle()}):btn('Join a discovery room',circlePrompt,'primary'),
 btn(scanning?'Turn off auto scan':'Turn on auto scan',()=>{sheet.close();toggleDiscovery()}),
 btn('Rename this device',()=>$('#identity').click()))
