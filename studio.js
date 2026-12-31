const panel=$('#panel'), problem=$('#problem'), preview=$('#preview video')
let mix,recordMix,micNode,screenNode,started,pinned,locked=false
const isHost=()=>peer?.id===host&&!!host
function menu(id,title){
 panel.querySelectorAll('section').forEach(s=>s.hidden=s.id!==id)
 $('#panel h2').textContent=title
 problem.textContent=''
 if(!panel.open)panel.showModal()
}
$('#dismiss').onclick=()=>panel.close()
panel.onclose=()=>$('#setup').append($('#devices'))
$('#more').onclick=()=>menu('tools','Meeting tools')
$('#settings').onclick=$('#sources').onclick=$('#effects').onclick=()=>{
 if(!stage.hidden)$('#slot').append($('#devices'))
 menu('prefs','Devices & backgrounds')
}
$('#view').onclick=()=>menu('views','Adjust view')
$('#fit').onchange=()=>tiles.style.setProperty('--fit',$('#fit').value)
$('#layout').onchange=()=>{pinned=null;layout()}
function installPin(el,label){
 const button=document.createElement('button')
 button.title='Pin '+label
 button.setAttribute('aria-label',button.title)
 button.innerHTML=icon('pin')
 button.onclick=()=>{
  pinned=pinned===el?null:el
  $('#layout').value=pinned?'Focus':'Grid'
  layout()
 }
 el.append(button)
}
function focusLayout(){
 const target=pinned||($('#layout').value==='Focus'&&(tiles.querySelector('.presenting')||tiles.children[1]||me))
 for(const el of tiles.children){
  el.classList.toggle('focus',target===el)
  el.querySelector('button').classList.toggle('selected',pinned===el)
  el.querySelector('button').setAttribute('aria-pressed',String(pinned===el))
 }
}
$('#full').onclick=async()=>{
 panel.close()
 try{if(document.fullscreenElement)await document.exitFullscreen();else await stage.requestFullscreen()}
 catch{feedback('Full screen is unavailable in this browser.')}
}
setInterval(()=>{
 if(stage.hidden)return
 const t=Math.floor((Date.now()-started)/1000)
 $('time').textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
},1000)

local=new MediaStream()
const blank=document.createElement('canvas')
blank.width=blank.height=32
blank.getContext('2d').fillRect(0,0,32,32)
const silentVideo=blank.captureStream(1).getVideoTracks()[0]
const cameraFeed=document.createElement('video')
cameraFeed.muted=cameraFeed.playsInline=true
const processed=document.createElement('canvas')
processed.width=640;processed.height=360
const paint=processed.getContext('2d')
const processedTrack=processed.captureStream(24).getVideoTracks()[0]
let segmenter,background,effect='none',working=false
function videoTrack(){
 return display?.getVideoTracks()[0]||(!on.video?silentVideo:effect==='none'?local.getVideoTracks()[0]:processedTrack)
}
function crop(ctx,img){
 const w=img.videoWidth||img.width,h=img.videoHeight||img.height
 const scale=Math.max(640/w,360/h)
 ctx.drawImage(img,(640-w*scale)/2,(360-h*scale)/2,w*scale,h*scale)
}
function composite(r){
 if(!on.video||effect==='none')return
 paint.clearRect(0,0,640,360)
 paint.save()
 crop(paint,r.segmentationMask)
 paint.globalCompositeOperation='source-in'
 crop(paint,r.image)
 paint.globalCompositeOperation='destination-over'
 if(effect==='blur'){
  paint.filter='blur(14px)'
  paint.drawImage(r.image,-30,-30,700,420)
 }else crop(paint,effect==='image'?background:$('canvas.loop'))
 paint.restore()
}
async function frame(){
 if(working||!on.video||effect==='none')return
 working=true
 try{
  if(cameraFeed.readyState>=2)await segmenter.send({image:cameraFeed})
  setTimeout(frame,50)
 }catch{
  effect='none';$('#effect').value='none'
  $('#fxstatus').textContent='Background effects unavailable. Original camera restored.'
  await publish()
 }finally{working=false}
}
async function applyEffect(){
 const mode=$('#effect').value
 if(mode==='image'&&!background){$('#fxstatus').textContent='Choose an image below.';return}
 try{
  if(mode!=='none'&&!segmenter){
   $('#fxstatus').textContent='Loading on-device effects…'
   if(!window.SelfieSegmentation)await new Promise((resolve,reject)=>{
    const s=document.createElement('script')
    s.src='vision/selfie_segmentation.js';s.onload=resolve;s.onerror=reject;document.head.append(s)
   })
   segmenter=new SelfieSegmentation({locateFile:file=>'vision/'+file})
   segmenter.setOptions({modelSelection:1})
   segmenter.onResults(composite)
  }
  effect=mode
  $('#fxstatus').textContent='Effects run locally on this device.'
  frame()
  await publish()
 }catch{$('#fxstatus').textContent='Could not load effects. Try another browser.'}
}
$('#effect').onchange=applyEffect
$('#upload').onchange=async e=>{
 try{
  const file=e.target.files[0]
  if(!file)return
  background=await createImageBitmap(file)
  $('#effect').value='image'
  await applyEffect()
 }catch{$('#fxstatus').textContent='Choose a supported image.'}
}
async function prepareAudio(){
 audioContext??=new AudioContext()
 await audioContext.resume()
 mix=audioContext.createMediaStreamDestination()
 recordMix=audioContext.createMediaStreamDestination()
 audioContext.createMediaStreamSource(mix.stream).connect(recordMix)
 routeAudio()
}
function routeAudio(){
 micNode?.disconnect()
 screenNode?.disconnect()
 if(on.audio){
  micNode=audioContext.createMediaStreamSource(local)
  micNode.connect(mix)
 }
 if(display?.getAudioTracks().length){
  screenNode=audioContext.createMediaStreamSource(display)
  screenNode.connect(mix)
 }
}
function disconnectAudio(p){p.node?.disconnect()}
function registerAudio(p){
 disconnectAudio(p)
 if(p.stream.getAudioTracks().length){
  p.node=audioContext.createMediaStreamSource(p.stream)
  p.node.connect(recordMix)
  p.meter=analyze(p.node)
 }
}
async function publish(){
 if(stage.hidden){
  preview.hidden=!on.video
  preview.srcObject=on.video?new MediaStream([videoTrack()]):null
 }else{
  routeAudio()
  await updateTracks()
 }
}
const selects={audio:$('#microphone'),video:$('#camera')}
async function devices(){
 if(!navigator.mediaDevices)return
 const list=await navigator.mediaDevices.enumerateDevices()
 for(const [kind,select] of Object.entries(selects)){
  const active=local.getTracks().find(t=>t.kind===kind)?.getSettings().deviceId
  select.replaceChildren(new Option('Default '+(kind==='audio'?'microphone':'camera'),''))
  for(const device of list.filter(d=>d.kind===kind+'input'&&d.deviceId)){
   select.add(new Option(device.label||kind+' '+select.length,device.deviceId))
  }
  select.value=active||''
 }
}
async function source(kind,enable,id=''){
 const generation=session
 const old=local.getTracks().find(t=>t.kind===kind)
 try{
  if(enable){
   const constraint=kind==='video'?{width:{ideal:960},height:{ideal:540}}:{echoCancellation:true}
   if(id)constraint.deviceId={exact:id}
   const stream=await navigator.mediaDevices.getUserMedia({[kind]:constraint})
   const track=stream.getTracks()[0]
   if(generation!==session){track.stop();return}
   local.addTrack(track)
   track.onended=()=>source(kind,false)
  }
  if(old){local.removeTrack(old);old.stop()}
  on[kind]=enable
  if(kind==='video'){
   cameraFeed.srcObject=enable?new MediaStream(local.getVideoTracks()):null
   if(enable){await cameraFeed.play();frame()}
  }
  if(kind==='audio'){
   stopSpeech()
   if(enable){
    audioContext??=new AudioContext()
    meter=analyze(audioContext.createMediaStreamSource(local))
   }else meter=null
  }
  await publish()
 }catch{
  const msg=(kind==='audio'?'Microphone':'Camera')+' unavailable. Check permissions or choose another input.'
  if(panel.open)problem.textContent=msg
  else feedback(msg)
 }finally{control(kind);await devices()}
}
for(const kind of ['audio','video']){
 control(kind)
 const select=selects[kind]
 select.onchange=()=>source(kind,true,select.value)
 $('#'+kind).onclick=$(kind==='audio'?'#mic':'#cam').onclick=()=>source(kind,!on[kind],select.value)
}
navigator.mediaDevices?.addEventListener('devicechange',devices)
async function previewDevices(){
 preview.hidden=true
 $('#start').disabled=true
 try{await source('video',true);await source('audio',true)}
 finally{$('#start').disabled=false}
}
$('#screen').onclick=async()=>{
 try{
  if(display){
   display.getTracks().forEach(t=>t.stop())
   display=null
  }else{
   display=await navigator.mediaDevices.getDisplayMedia({video:true,audio:true,systemAudio:'include'})
   display.getVideoTracks()[0].onended=()=>{if(display)$('#screen').click()}
  }
  $('#screen').classList.toggle('selected',!!display)
  $('#screen').title=display?'Stop sharing':'Share screen and available audio'
  $('#screen').setAttribute('aria-label',$('#screen').title)
  await publish()
  feedback(!display?'Sharing stopped.':display.getAudioTracks().length?'Sharing screen and audio.':'Sharing screen without audio. Choose a tab and enable audio to share sound.')
 }catch{feedback('Screen sharing was cancelled or unavailable.')}
}
if(!navigator.mediaDevices?.getDisplayMedia)$('#screen').hidden=true

let session=0,meter
function analyze(node){
 const analyzer=audioContext.createAnalyser()
 analyzer.fftSize=512
 node.connect(analyzer)
 const samples=new Float32Array(512)
 return ()=>{
  analyzer.getFloatTimeDomainData(samples)
  return Math.min(1,Math.sqrt(samples.reduce((sum,x)=>sum+x*x,0)/samples.length)*6)
 }
}
document.addEventListener('pointerdown',()=>{
 if(audioContext?.state==='suspended')audioContext.resume()
})
setInterval(()=>{
 const level=meter?.()||0
 if(stage.hidden){
  $('#preview meter').value=level
  $('#preview meter').hidden=!on.audio
 }else{
  me.classList.toggle('speaking',level>.1)
  for(const p of peers.values())p.el?.classList.toggle('speaking',p.meter?.()>.1)
 }
},140)

