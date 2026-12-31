const reactions=['👏','❤️','😂','👍','🎉','😮','👋','🙌','💡','🔥']
function react(name,emoji){
 const el=document.createElement('div')
 el.className='reaction'
 el.style.left=10+Math.random()*42+'%'
 el.textContent=name.slice(0,16)+' '+emoji
 stage.append(el)
 setTimeout(()=>el.remove(),3000)
}
for(const emoji of reactions){
 const b=document.createElement('button')
 b.textContent=emoji
 b.onclick=()=>{broadcast({type:'reaction',emoji});react('You',emoji);panel.close()}
 $('#emojis').append(b)
}
$('#react').onclick=()=>menu('emojis','Reactions')
function button(text,action){
 const b=document.createElement('button')
 b.textContent=text;b.onclick=action
 return b
}
function roster(){
 const list=$('#roster')
 list.replaceChildren()
 if(isHost()){
  list.append(button(locked?'Unlock room':'Lock room',()=>{locked=!locked;roster()}),
   button('Mute everyone else',()=>broadcast({type:'mute'})),
   button('End meeting for all',()=>{
    if(!confirm('End the meeting for everyone?'))return
    broadcast({type:'end'})
    setTimeout(()=>leave('Meeting ended.'),300)
   }))
 }
 for(const [id,p] of [[peer.id,{name:nameTag+' (you)'}],...peers]){
  const row=document.createElement('div'), label=document.createElement('span')
  label.textContent=(p.name||'Connecting…')+(id===host?' · Host':'')
  row.append(label)
  if(isHost()&&p.conn?.open){
   row.append(button('Mute',()=>p.conn.send({type:'mute'})),button('Remove',()=>{
    if(!confirm('Remove '+p.name+' from this meeting?'))return
    p.conn.send({type:'remove'})
    setTimeout(()=>{p.conn.close();roster()},350)
   }))
  }
  list.append(row)
 }
}
$('#count').onclick=$('#people').onclick=()=>{roster();menu('roster','People')}
$('#count').title='People and host controls'
const board=$('#board canvas'), ctx=board.getContext('2d')
let lines=[],point
function ink(line){
 if(!Array.isArray(line)||line.length!==5||!line.slice(0,4).every(n=>Number.isFinite(n)&&Math.abs(n)<2000)||!/^#[a-f0-9]{6}$/i.test(line[4]))return
 lines.push(line)
 ctx.strokeStyle=line[4];ctx.lineWidth=5;ctx.lineCap='round'
 ctx.beginPath();ctx.moveTo(...line.slice(0,2));ctx.lineTo(...line.slice(2,4));ctx.stroke()
}
function wipe(){ctx.fillStyle='#fff';ctx.fillRect(0,0,1280,720);lines=[]}
wipe()
function position(e){
 const r=board.getBoundingClientRect()
 return [Math.round((e.clientX-r.left)*1280/r.width),Math.round((e.clientY-r.top)*720/r.height)]
}
board.onpointerdown=e=>{board.setPointerCapture(e.pointerId);point=position(e)}
board.onpointermove=e=>{
 if(!point)return
 const next=position(e),line=[...point,...next,$('#board input').value]
 ink(line);point=next;broadcast({type:'ink',lines:[line]})
}
board.onlostpointercapture=()=>point=null
$('#draw').onclick=()=>{menu('board','Whiteboard');broadcast({type:'board'})}
$('#clear').onclick=()=>{if(confirm('Clear the board for everyone?')){wipe();broadcast({type:'clear'})}}
function download(url,name){
 const a=document.createElement('a')
 a.href=url;a.download=name;a.click()
}
$('#save').onclick=()=>download(board.toDataURL(),'PrimeX-board.png')

let recognition,captionTimer
function caption(name,text){
 $('#caption').textContent=name+': '+text
 clearTimeout(captionTimer)
 captionTimer=setTimeout(()=>$('#caption').textContent='',5500)
}
function stopSpeech(){
 const service=recognition
 recognition=null
 service?.abort()
 $('#listen').textContent='Start captions'
}
$('#cc').onclick=()=>menu('speech','Live captions')
$('#listen').onclick=()=>{
 if(recognition){stopSpeech();return}
 const Service=window.SpeechRecognition||window.webkitSpeechRecognition
 if(!Service||!on.audio){problem.textContent='Use a supported browser and turn on your microphone.';return}
 const service=new Service()
 recognition=service
 service.continuous=true;service.lang=$('#lang').value
 service.onresult=e=>{
  if(!on.audio||recognition!==service)return
  for(let i=e.resultIndex;i<e.results.length;i++){
   const text=e.results[i][0].transcript.slice(0,450)
   caption('You',text);broadcast({type:'caption',text})
  }
 }
 service.onerror=e=>{
  if(recognition===service){
   stopSpeech()
   feedback('Captions stopped: '+e.error)
  }
 }
 service.onend=()=>{if(recognition===service)stopSpeech()}
 try{
  service.start()
  $('#listen').textContent='Stop captions'
  panel.close()
  feedback('Sharing your speech captions.')
 }catch{stopSpeech();problem.textContent='Speech recognition unavailable.'}
}
function receive(id,p,data){
 if(id===host){
  if(['end','remove','locked'].includes(data.type)){
   leave({end:'Meeting ended.',remove:'The host removed you.',locked:'The room is locked.'}[data.type]);return
  }
  if(data.type==='mute'&&on.audio){source('audio',false);feedback('The host muted your microphone.')}
  if(data.type==='recording')$('#rec').hidden=!data.active
 }
 if(!p.name)return
 if(data.type==='reaction'&&reactions.includes(data.emoji))react(p.name,data.emoji)
 if(data.type==='caption'&&typeof data.text==='string')caption(p.name,data.text.slice(0,450))
 if(data.type==='clear')wipe()
 if(data.type==='ink'&&Array.isArray(data.lines))data.lines.slice(0,120).forEach(ink)
 if(data.type==='board')feedback(p.name+' opened the whiteboard. Find it in More options.')
}

// Compose visible camera feeds without capturing browser chrome or private panels.
function compose(source){
 const canvas=document.createElement('canvas')
 canvas.width=1280;canvas.height=720
 const c=canvas.getContext('2d')
 function render(){
  const list=source==='all'?[...tiles.children]:[source==='screen'?tiles.querySelector('.presenting'):source]
  const cols=Math.ceil(Math.sqrt(list.length)),w=1280/cols,h=720/Math.ceil(list.length/cols)
  c.fillStyle='#101426';c.fillRect(0,0,1280,720)
  list.forEach((tile,i)=>{
   const x=i%cols*w,y=Math.floor(i/cols)*h
   const v=tile?.querySelector('video')
   if(v&&tile.isConnected&&!v.hidden&&v.readyState>=2&&v.videoWidth){
    const scale=Math.min(w/v.videoWidth,h/v.videoHeight)
    const width=v.videoWidth*scale,height=v.videoHeight*scale
    c.drawImage(v,x+(w-width)/2,y+(h-height)/2,width,height)
   }
   c.fillStyle='#0d1020cc';c.fillRect(x,y+h-48,w,48)
   c.fillStyle='white';c.font='22px sans-serif'
   c.fillText(tile?.isConnected?tile.querySelector('em').textContent:'Source unavailable',x+16,y+h-16,w-30)
  })
 }
 render()
 const interval=setInterval(render,66)
 const stream=canvas.captureStream(15)
 return {stream,close(){clearInterval(interval);stream.getVideoTracks()[0].stop()}}
}
let mini,recorder
$('#pip').onclick=()=>{
 const select=$('#source')
 select.replaceChildren(new Option('Full meeting','all'),new Option('Myself','self'),new Option('Screen sharing','screen'))
 for(const [id,p] of peers)if(p.el)select.add(new Option(p.name,id))
 menu('mini','Picture in picture')
}
$('#pop').onclick=async()=>{
 const value=$('#source').value
 const target=value==='self'?me:peers.get(value)?.el||value
 if(!document.pictureInPictureEnabled){problem.textContent='Picture in picture is unavailable here.';return}
 if(value==='screen'&&!tiles.querySelector('.presenting')){problem.textContent='Nobody is presenting yet.';return}
 if(typeof target==='string'&&!['screen','all'].includes(target))return
 const composite=compose(target)
 const video=document.createElement('video')
 video.muted=video.playsInline=true
 video.srcObject=composite.stream
 try{
  await video.play()
  await video.requestPictureInPicture()
  mini=video
  video.onleavepictureinpicture=()=>{composite.close();video.srcObject=null;if(mini===video)mini=null}
  panel.close()
 }catch{composite.close();problem.textContent='Unable to open picture in picture.'}
}
function recordStatus(active){
 $('#rec').hidden=!active
 $('#savecall').textContent=active?'Stop and save':'Start recording'
 broadcast({type:'recording',active})
}
function stopRecording(){
 if(!recorder)return
 if(recorder.state!=='inactive')recorder.stop()
 recorder=null
 recordStatus(false)
}
$('#record').onclick=()=>menu('capture','Local recording')
$('#savecall').onclick=()=>{
 if(!isHost())return
 if(recorder){stopRecording();panel.close();return}
 const grid=compose('all'),chunks=[]
 try{
  grid.stream.addTrack(recordMix.stream.getAudioTracks()[0])
  const writer=new MediaRecorder(grid.stream)
  writer.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
  writer.onstop=()=>{
   grid.close()
   if(recorder===writer)stopRecording()
   const url=URL.createObjectURL(new Blob(chunks,{type:writer.mimeType}))
   download(url,'PrimeX-'+Date.now()+(writer.mimeType.includes('mp4')?'.mp4':'.webm'))
   setTimeout(()=>URL.revokeObjectURL(url),60000)
  }
  writer.start(1000);recorder=writer;recordStatus(true);panel.close()
 }catch{grid.close();problem.textContent='Recording is unavailable in this browser.'}
}
function teardown(){
 session++
 meter=null
 stopSpeech()
 stopRecording()
 if(mini&&document.pictureInPictureElement===mini)document.exitPictureInPicture().catch(()=>{})
 panel.close()
 $('#rec').hidden=true
 on.audio=on.video=false
 control('audio');control('video')
 local.getTracks().forEach(t=>{t.stop();local.removeTrack(t)})
 preview.srcObject=cameraFeed.srcObject=null
 preview.hidden=true
 if(audioContext&&audioContext.state!=='closed')audioContext.close()
 audioContext=null
 pinned=null;locked=false;wipe()
 $('#caption').textContent=''
}
if(location.hash)enter(location.hash.slice(1))
