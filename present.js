const queue=new Map(),presentation=$('#presentation'),slide=$('#slide'),screenVideo=$('#slide video')
const layer=$('#slide canvas'), pen=layer.getContext('2d')
let presenter=null,shareID,remoteAudio,drawing,marks=[]
function waitingMode(wait){
 $('#waiting').hidden=!wait
 $('#space').inert=wait
 if(wait){panel.close();toast('')}
}
$('#cancelRequest').onclick=()=>leave('Request cancelled.')
function refreshQueue(){
 $('#count').classList.toggle('requests',!!queue.size)
 $('#count').dataset.pending=queue.size
 roomUpdate()
}
function queueGuest(conn){
 const id=conn.peer
 function add(){
  if(!locked){attach(conn,false,true);return}
  const name=String(conn.metadata?.name||'Guest').slice(0,32)
  queue.set(id,{name,conn})
  conn.send({type:'wait'})
  toast(name+' is waiting. Open People to admit or decline.')
  refreshQueue()
  if(innerWidth>820)sidebar('roster')
 }
 conn.on('close',()=>{if(queue.delete(id))refreshQueue()})
 if(conn.open)add();else conn.on('open',add)
}
function decide(id,allow){
 const item=queue.get(id)
 if(!item)return
 queue.delete(id)
 if(allow){
  attach(item.conn,false,true)
  item.conn.send({type:'admitted'})
 }else{
  item.conn.send({type:'denied'})
  setTimeout(()=>item.conn.close(),450)
 }
 refreshQueue()
}
function waitingRows(list){
 for(const [id,item] of queue){
  const row=document.createElement('div'),label=document.createElement('span')
  label.textContent=item.name+' · Waiting'
  row.append(label,button('Admit',()=>decide(id,true)),button('Decline',()=>decide(id,false)))
  row.className='request'
  list.append(row)
 }
}
function admitAll(){for(const id of [...queue.keys()])decide(id,true)}
function clearWaiting(){queue.clear();waitingMode(false);$('#count').classList.remove('requests')}

const viewControls=['layout','fit','strip','placement','hideOff','hideSelf','tileLimit']
const saved=JSON.parse(localStorage.getItem('pxViews')||'{}')
for(const id of viewControls){
 const control=$('#'+id)
 if(id in saved){
  if(control.type==='checkbox')control.checked=saved[id]
  else control.value=saved[id]
 }
 control.oninput=()=>{
  if(id==='layout')pinned=null
  saved[id]=control.type==='checkbox'?control.checked:control.value
  localStorage.setItem('pxViews',JSON.stringify(saved))
  layout()
 }
}
for(const opt of $('#layout').options){
 const b=document.createElement('button')
 b.innerHTML='<i></i><span></span><b aria-hidden="true"></b>'
 b.querySelector('span').textContent=opt.value
 b.dataset.mode=opt.value
 b.onclick=()=>{$('#layout').value=opt.value;$('#layout').oninput()}
 $('#layouts').append(b)
}
function arrangeViews(mode,active){
 const sharing=!presentation.hidden
 const floating=!sharing&&mode==='Floating'
 const narrow=tiles.clientWidth<620||tiles.clientHeight>tiles.clientWidth
 const all=[...tiles.children]
 const limit=$('#tileLimit')
 const max=innerWidth<600?6:innerWidth<1000?12:16
 if(+limit.max!==max){limit.max=max;limit.value=Math.min(max,saved.tileLimit||9)}
 const count=Number(limit.value)
 const allowed=all.filter(el=>el===pinned||!(($('#hideSelf').checked&&el===me)||($('#hideOff').checked&&el.querySelector('video').hidden)))
 const priority=pinned||((mode==='Speaker'||floating)&&active?.isConnected&&allowed.includes(active)&&active!==me?active:null)
 if(priority)allowed.sort((a,b)=>Number(b===priority)-Number(a===priority))
 if(!allowed.length&&!sharing&&all.length)allowed.push(all[0])
 const shown=allowed.slice(0,count)
 const target=priority||(floating&&allowed.find(el=>el!==me))||shown.find(el=>el!==me)||shown[0]
 const solo=!sharing&&mode==='Spotlight'
 const side=!sharing&&mode==='Sidebar'&&!narrow
 const focus=!floating&&!sharing&&!solo&&!!(priority||['Speaker','Sidebar','Focus'].includes(mode))&&shown.length>1
 const n=shown.length
 for(const el of all){
  el.hidden=floating?el!==target&&(el!==me||!allowed.includes(el)):!shown.includes(el)||(solo&&el!==target)
  el.classList.toggle('selfFloat',floating&&el===me&&el!==target)
  el.classList.toggle('focus',focus&&el===target)
  const pin=el.querySelector('button')
  pin.classList.toggle('selected',pinned===el)
  pin.setAttribute('aria-pressed',String(pinned===el))
 }
 tiles.classList.toggle('floating',floating)
 tiles.classList.toggle('portrait',narrow)
 tiles.classList.toggle('focused',focus)
 tiles.classList.toggle('sideFocus',side&&focus)
 tiles.classList.toggle('trio',!sharing&&!focus&&!solo&&mode==='Auto'&&n===3)
 tiles.classList.toggle('single',solo||n===1)
 tiles.style.setProperty('--others',Math.max(1,n-1))
 tiles.style.setProperty('--cols',narrow&&n<=2?1:Math.max(1,Math.ceil(Math.sqrt(n))))
 tiles.style.setProperty('--fit',$('#fit').value)
 $('#stageGrid').style.setProperty('--strip',$('#strip').value+'%')
 $('#stageGrid').dataset.share=sharing?(n?$('#placement').value:'solo'):''
 $('#tileNumber').textContent=count
 for(const b of document.querySelectorAll('#layouts button'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode))
}
$('#isolate').onclick=()=>{
 const select=$('#placement')
 select.value=select.value==='solo'?'side':'solo'
 select.oninput()
}
function sendShare(p){
 if(!display||!p.el||p.outShare)return
 const call=peer.call(p.conn.peer,display,{metadata:{key,presentation:shareID}})
 p.outShare=call
 call.on('close',()=>{if(p.outShare===call)p.outShare=null})
 call.on('error',()=>toast('Presentation connection failed for '+p.name))
}
function receiveShare(p,call){
 if(display||(!presentation.hidden&&presenter!==p)){call.close();return}
 p.inShare?.close()
 p.inShare=call
 call.on('stream',stream=>{
  if(call!==p.inShare||screenVideo.srcObject===stream)return
  showShare(p,stream,call.metadata.presentation)
  p.conn.send({type:'syncDrawing',token:shareID})
 })
 call.on('close',()=>{if(p.inShare===call){p.inShare=null;if(presenter===p)closePresentation()}})
 call.on('error',()=>toast('Unable to receive the presentation.'))
 call.answer()
}
function endPeerSharing(p){
 if(presenter===p)closePresentation()
 p.inShare?.close();p.outShare?.close()
}
function showShare(owner,stream,token){
 presenter=owner;shareID=token
 clearMarks()
 screenVideo.muted=!owner
 screenVideo.srcObject=stream
 screenVideo.play().catch(()=>toast('Tap the presentation to play it.'))
 if(owner&&stream.getAudioTracks().length){
  remoteAudio=audioContext.createMediaStreamSource(stream)
  remoteAudio.connect(recordMix)
 }
 $('#pens strong').textContent=(owner?.name||'You')+' · Presenting'
 presentation.hidden=false
 layout()
 sizeSlide()
}
function closePresentation(){
 presenter=null;shareID=null
 presentation.hidden=true
 screenVideo.srcObject=null
 remoteAudio?.disconnect();remoteAudio=null
 layer.classList.remove('drawing')
 $('#annotate').setAttribute('aria-pressed','false')
 clearMarks();layout()
}
function switchShare(){
 if(display){
  showShare(null,display,crypto.randomUUID())
  for(const p of peers.values())sendShare(p)
 }else{
  broadcast({type:'endShare',token:shareID})
  for(const p of peers.values()){p.outShare?.close();p.outShare=null}
  closePresentation()
 }
}
function sizeSlide(){
 const ratio=screenVideo.videoWidth/(screenVideo.videoHeight||1)||16/9
 const width=Math.min(slide.clientWidth,slide.clientHeight*ratio)
 layer.style.width=width+'px'
 layer.style.height=width/ratio+'px'
}
new ResizeObserver(sizeSlide).observe(slide)
screenVideo.onresize=sizeSlide
screenVideo.onclick=()=>screenVideo.play()
function clearMarks(){marks=[];drawing=null;pen.clearRect(0,0,1600,900)}
function mark(line){
 if(!Array.isArray(line)||line.length!==5||!line.slice(0,4).every(Number.isFinite)||!/^#[0-9a-f]{6}$/i.test(line[4]))return
 marks.push(line)
 pen.lineWidth=5;pen.strokeStyle=line[4];pen.lineCap='round'
 pen.beginPath();pen.moveTo(line[0],line[1]);pen.lineTo(line[2],line[3]);pen.stroke()
}
function receivePresentation(id,p,data){
 if(data.type==='admitted'&&id===host){p.conn.send({type:'state',...info()});return}
 if(!shareID||data.token!==shareID)return
 if(data.type==='endShare'&&presenter===p)closePresentation()
 if(data.type==='syncDrawing'&&display){
  for(let i=0;i<marks.length;i+=80)p.conn.send({type:'marks',token:shareID,marks:marks.slice(i,i+80)})
 }
 if(data.type==='marks'&&Array.isArray(data.marks))data.marks.slice(0,80).forEach(mark)
 if(data.type==='clearMarks')clearMarks()
}
function xy(e){
 const r=layer.getBoundingClientRect()
 return [(e.clientX-r.left)*1600/r.width,(e.clientY-r.top)*900/r.height]
}
layer.onpointerdown=e=>{layer.setPointerCapture(e.pointerId);drawing=xy(e)}
layer.onpointermove=e=>{
 if(!drawing)return
 const next=xy(e),line=[...drawing,...next,$('#pens input').value]
 mark(line);drawing=next
 broadcast({type:'marks',token:shareID,marks:[line]})
}
layer.onlostpointercapture=()=>drawing=null
$('#annotate').onclick=()=>$('#annotate').setAttribute('aria-pressed',String(layer.classList.toggle('drawing')))
$('#clean').onclick=()=>{clearMarks();broadcast({type:'clearMarks',token:shareID})}
function drawPresentation(c){
 c.fillStyle='#101110';c.fillRect(0,0,1280,720)
 if(!screenVideo.videoWidth)return
 const scale=Math.min(1280/screenVideo.videoWidth,720/screenVideo.videoHeight)
 const w=screenVideo.videoWidth*scale,h=screenVideo.videoHeight*scale
 for(const img of [screenVideo,layer])c.drawImage(img,(1280-w)/2,(720-h)/2,w,h)
}
layout()

