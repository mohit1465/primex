'use strict'
const $=s=>document.querySelector(s),el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n}
const btn=(text,fn,cls)=>{const b=el('button',text,cls);b.onclick=fn;return b}
const icon=name=>'<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true">'+icons[name]+'</svg>'
icons.scan='<path d="M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6M3 12h18"/>'
icons.qr='<path d="M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM15 15h2v2h4v4M15 21h1M21 14h-1"/>'
for(const [id,name] of Object.entries({invite:'qr',enter:'key-round',scan:'scan',offline:'link-2',mic:'mic',cam:'video',copy:'copy',browse:'files',dir:'folder-open',note:'pencil'}))$('#'+id).insertAdjacentHTML('afterbegin',icon(name))
const pref=JSON.parse(localStorage.primex||'{"dark":true,"stars":[],"recent":[],"links":[]}')
function theme(){document.body.classList.toggle('light',!pref.dark);$('#theme').innerHTML=icon(pref.dark?'sun':'moon')}
theme()
$('#theme').onclick=()=>{pref.dark=!pref.dark;localStorage.primex=JSON.stringify({...JSON.parse(localStorage.primex||JSON.stringify(pref)),dark:pref.dark});theme()}
const uid=()=>crypto.randomUUID(),code=String(10000000+crypto.getRandomValues(new Uint32Array(1))[0]%90000000)
let nameTag=localStorage.dropName||(/Mobile/.test(navigator.userAgent)?'Phone ':'Desktop ')+code.slice(-3)
const sheet=$('#sheet'),body=$('#body')
let timer,scanner
function toast(t){const o=$('output');o.textContent=t;o.hidden=false;clearTimeout(timer);timer=setTimeout(()=>o.hidden=true,4200)}
function stopScan(){scanner?.getTracks().forEach(t=>t.stop());scanner=null}
function modal(title,...children){
 stopScan();$('#sheet h2').textContent=title;body.replaceChildren(...children)
 if(!sheet.open)sheet.showModal()
}
const para=t=>el('p',t)
$('.close').onclick=()=>sheet.close()
sheet.onclose=stopScan
sheet.onclick=e=>{if(e.target===sheet){const r=sheet.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)sheet.close()}}
function promptText(title,placeholder,value,action,fn,long=false){
 const input=el(long?'textarea':'input')
 input.placeholder=placeholder;input.value=value;input.setAttribute('aria-label',placeholder)
 const accept=()=>{if(!input.value.trim())return;sheet.close();fn(input.value.trim())}
 input.onkeydown=e=>{if(!long&&e.key==='Enter')accept()}
 modal(title,input,btn(action,accept,'primary'));input.focus()
}
function identity(){$('#identity').textContent=nameTag;$('#identity').insertAdjacentHTML('afterbegin',icon('monitor'))}
identity()
$('#identity').onclick=()=>promptText('Device name','Name',nameTag,'Save',n=>{localStorage.dropName=nameTag=n.slice(0,25);identity();announce()})
$('#help').onclick=()=>modal('Connecting devices',
 para('Scanning finds tabs in this browser and devices introduced by a connected peer. Pair the first device by code or QR. It cannot scan every device on Wi-Fi.'),
 para('Online pairing uses PeerJS. Anyone with your code can request a connection. Share it privately and check the device before accepting.'),
 para('For offline use, load Drop on both devices once online. Connect to the same Wi-Fi or hotspot, then exchange two offline QR codes. Some networks block direct connections.'),
 para('Select one or more paired devices to send. Files are streamed to browser storage where available. Keep both tabs open. Reconnect the same tabs to resume. Save received files before closing.'),
 para('Audio and video go to the selected devices. Each viewer must accept. Stop sharing before changing recipients.'))
function qr(text){
 const q=qrcode(0,'L');q.addData(text);q.make()
 const div=el('div');div.innerHTML=q.createSvgTag(5,4)
 const svg=div.firstChild;svg.style.width='min(100%, 350px)';return svg
}
const link=location.href.split(/[?#]/)[0]+'#'+code
async function copyText(text){try{await navigator.clipboard.writeText(text);toast('Copied')}catch{prompt('Copy this text',text)}}
$('#copy').onclick=()=>copyText(link)
$('#invite').onclick=()=>modal('Pair online · '+code,qr(link),para('Scan in Drop or open this link on the other device.'),btn('Copy link',()=>copyText(link)),...(navigator.share?[btn('Share',()=>navigator.share({url:link}).catch(()=>{}))]:[]))
$('#enter').onclick=()=>promptText('Connect a device','8-digit code or link','','Connect',connectCode)
$('#offline').onclick=()=>offlineMenu()
$('#scan').onclick=()=>scan()
async function scan(){
 const v=el('video'),msg=para('Allow camera access, then point at a Drop QR code.')
 v.muted=true;v.playsInline=true;modal('Scan QR',v,msg,btn('Paste pairing text',()=>promptText('Pair device','Code, link or pairing text','','Connect',decode,true)))
 try{
  const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}})
  if(!sheet.open||!v.isConnected){s.getTracks().forEach(t=>t.stop());return}
  scanner=s;v.srcObject=s;await v.play()
  const canvas=el('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true})
  canvas.width=v.videoWidth;canvas.height=v.videoHeight
  function read(){
   if(scanner!==s)return
   ctx.drawImage(v,0,0)
   const {width,height}=canvas
   const result=jsQR(ctx.getImageData(0,0,width,height).data,width,height)
   if(result){stopScan();decode(result.data)}else setTimeout(read,200)
  }
  read()
 }catch{msg.textContent='Camera unavailable. Paste the pairing text instead.'}
}
if('serviceWorker' in navigator)navigator.serviceWorker.register('drop-worker.js').then(()=>navigator.serviceWorker.ready).then(()=>$('#ready').textContent='Available offline').catch(()=>$('#ready').textContent='Offline cache unavailable')
else $('#ready').textContent='Offline cache unavailable'
