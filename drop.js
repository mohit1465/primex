'use strict'
const $=s=>document.querySelector(s),limit=512*1024*1024
document.body.classList.toggle('light',JSON.parse(localStorage.primex||'{}').dark===false)
let unpause,paused=false,received=[]
let files=[],manifest=[],peer,conn,phase='idle',timer,link,urls=[],bytes=0,total=0,index=0,parts=[],used=0,startTime,resume
const size=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(1)+' MB'
const random=n=>String(crypto.getRandomValues(new Uint32Array(1))[0]%10**n).padStart(n,'0')
const status=t=>$('#status').textContent=t
const busy=()=>phase!=='idle'&&phase!=='done'
function reset(message='Direct transfer · Keep both tabs open until delivery.'){
 clearTimeout(timer);phase='idle'
 const old=peer;peer=conn=null;old?.destroy()
 resume?.();resume=null;unpause?.();unpause=null;paused=false;received=[]
 $('#pause').hidden=$('#bundle').hidden=true;$('#pause').textContent='Pause'
 bytes=used=index=0;parts=[];manifest=[]
 for(const url of urls)URL.revokeObjectURL(url)
 urls=[]
 $('#join h1').textContent='Receive a drop';$('#invite .bar').hidden=false
 $('#incoming').replaceChildren()
 $('#invite').hidden=$('#accept').hidden=$('#reset').hidden=$('progress').hidden=true
 $('#empty').hidden=$('#join form').hidden=false
 $('#reset').textContent='Cancel transfer'
 $('#start').onclick=offer;$('#start').hidden=false
 $('#join form button').disabled=false
 render();status(message)
}
function mode(receive){
 if(receive===!$('#join').hidden)return
 if(busy()&&!confirm('Cancel this transfer?'))return
 if(phase==='done'&&!$('#join').hidden&&!confirm('Saved your files? Switching clears these downloads.'))return
 reset()
 $('#compose').hidden=$('#pair').hidden=receive;$('#join').hidden=!receive
 for(const b of [$('#send'),$('#receive')])b.classList.toggle('active',(b.id==='receive')===receive)
}
$('#send').onclick=()=>mode(false);$('#receive').onclick=()=>mode(true)
$('#reset').onclick=()=>{if(confirm(phase==='done'?'Clear this transfer?':'Cancel this transfer?'))reset()}
$('#help').onclick=()=>$('#guide').showModal()
const button=(text,fn)=>{const b=document.createElement('button');b.textContent=text;b.onclick=fn;return b}
function item(f,parent){
 const row=document.createElement('div'),label=document.createElement('span'),meta=document.createElement('small')
 row.className='item';label.textContent=f.webkitRelativePath||f.name;meta.textContent=size(f.size);label.append(meta);row.append(label);parent.append(row);return row
}
function preview(row,file,url){
 if(file.size<12000000&&/\.(png|jpg|jpeg|webp|gif)$/i.test(file.name)){
  const img=new Image();img.src=url;img.alt='';row.prepend(img)
 }
}
function render(){
 const list=$('#queue')
 for(const img of list.querySelectorAll('img'))URL.revokeObjectURL(img.src)
 list.replaceChildren()
 files.forEach((f,i)=>{
  const row=item(f,list)
  if(/\.(png|jpg|jpeg|webp|gif)$/i.test(f.name)&&f.size<12000000)preview(row,f,URL.createObjectURL(f))
  if(phase==='idle'){const b=button('×',()=>{files.splice(i,1);render()});b.title='Remove '+f.name;row.append(b)}
 })
 total=files.reduce((n,f)=>n+f.size,0)
 $('#start').textContent=files.length?'Create transfer · '+size(total):'Create transfer'
 $('#start').disabled=!files.length||phase!=='idle'
 for(const b of document.querySelectorAll('#add button,#zone'))b.disabled=phase!=='idle'
}
function add(list){
 if(phase!=='idle'||!$('#join').hidden)return
 const next=files.concat([...list])
 if(next.length>200||next.reduce((n,f)=>n+f.size,0)>limit)return status('Choose up to 200 files totaling 512 MB or less.')
 files=next;render();status(files.length+' items · '+size(total)+' ready')
}
for(const id of ['files','folder']){
 const input=$('#'+id)
 $(id==='files'?'#browse':'#dir').onclick=()=>input.click()
 input.onchange=()=>{add(input.files);input.value=''}
}
$('#zone').onclick=()=>$('#files').click()
document.ondragover=e=>{e.preventDefault();$('#zone').classList.add('over')}
document.ondragleave=()=>$('#zone').classList.remove('over')
document.ondrop=e=>{e.preventDefault();document.ondragleave();add(e.dataTransfer.files)}
document.onpaste=e=>{
 if(e.target.matches('input,textarea')||busy()||!$('#join').hidden)return
 if(e.clipboardData.files.length)add(e.clipboardData.files)
 else if(e.clipboardData.getData('text'))note(e.clipboardData.getData('text'))
}
function note(text){$('textarea').value=text;$('#writer').showModal()}
$('#note').onclick=()=>note('')
$('#discard').onclick=()=>$('#writer').close()
$('#writer form').onsubmit=e=>{
 e.preventDefault();add([new File([$('textarea').value],'Note '+(files.length+1)+'.txt')]);$('#writer').close()
}
function expire(ms,message){
 clearTimeout(timer);timer=setTimeout(()=>reset(message),ms)
}
function open(id,ready){
 phase='connecting';$('#reset').hidden=false
 status('Connecting…');expire(30000,'Connection timed out. Check your network and retry.')
 const client=peer=new Peer(id,{secure:true})
 client.on('open',()=>{if(client===peer)ready(client)})
 client.on('error',err=>{if(peer===client&&phase!=='done')reset(err.type==='peer-unavailable'?'Code unavailable. Check the sender’s code.':'Could not connect. Try another network or a new code.')})
}
function offer(){
 const code=random(8)
 open('pxdrop-'+code,client=>{
  phase='waiting'
  link=location.href.split(/[?#]/)[0]+'#'+code
  const qr=qrcode(0,'M');qr.addData(link);qr.make()
  $('#qr').innerHTML=qr.createSvgTag(5,4)
  $('#digits').textContent=code.slice(0,4)+' '+code.slice(4)
  $('#empty').hidden=$('#start').hidden=true;$('#invite').hidden=false
  status('Waiting for a receiver · Code expires in 10 minutes')
  expire(600000,'Code expired. Create a new transfer.')
  client.on('connection',c=>{
   if(client!==peer||conn||phase!=='waiting'){c.close();return}
   bind(c,true)
  })
 })
 render()
}
$('#start').onclick=offer
$('#copy').onclick=async()=>{try{await navigator.clipboard.writeText(link);status('Transfer link copied')}catch{prompt('Copy transfer link',link)}}
$('#share').hidden=!navigator.share
$('#share').onclick=()=>navigator.share({title:'PrimeX Drop',url:link}).catch(()=>{})
$('#join form').onsubmit=e=>{
 e.preventDefault()
 const code=$('#code').value.split('#').pop().replace(/[\s-]/g,'')
 if(!/^\d{8}$/.test(code))return status('Enter the eight digits from the sender.')
 $('#join form button').disabled=true
 open(undefined,client=>bind(client.connect('pxdrop-'+code,{reliable:true}),false))
}
function bind(c,sender){
 conn=c
 c.on('open',()=>{
  if(conn!==c)return
  if(sender){
   phase='review'
   const match=random(4)
   c.send({type:'list',match,items:files.map(f=>({name:(f.webkitRelativePath||f.name).slice(-240),size:f.size}))})
   $('#invite').hidden=true;$('#empty').hidden=false
   status('Receiver connected · Match '+match)
   $('#digits').textContent='Match '+match
   $('#qr').replaceChildren();$('#invite').hidden=false
   $('#invite .bar').hidden=true;$('#empty').hidden=true
  }
 })
 const lost=()=>{if(c===conn&&phase!=='done')reset('Connection closed. Create a new transfer to retry.')}
 c.on('close',lost);c.on('error',lost)
 c.on('data',m=>{
  if(c!==conn||phase==='done')return
  try{
   if(sender){
    if(phase==='review'&&m.type==='accept'){
     phase='confirm'
     const b=$('#start');b.hidden=false;b.disabled=false;b.textContent='Numbers match · Send now'
     b.onclick=()=>{if(phase==='confirm'){begin('sending');b.hidden=true;stream(c).catch(lost)}}
     status('Check the matching number with the receiver before sending.')
    }else if(phase==='sending'&&m.type==='ack'&&resume){resume();resume=null}
    else if(phase==='sending'&&m.type==='saved'&&bytes===total)finish()
   }else receive(m)
  }catch{reset('Invalid transfer. Please reconnect.')}
 })
}
function begin(next){
 $('#pause').hidden=next!=='sending'
 phase=next;startTime=performance.now();$('progress').hidden=false;update()
}
function update(){
 if(paused)return
 const speed=bytes*1000/Math.max(1,performance.now()-startTime)
 $('progress').value=bytes/(total||1)
 status(size(bytes)+' of '+size(total)+' · '+size(speed)+'/s · '+Math.ceil((total-bytes)/(speed||Infinity))+'s left')
 expire(90000,'Transfer stalled. Please reconnect.')
}
async function stream(c){
 const step=12000
 let packets=0
 for(const file of files){
  for(let offset=0;offset<file.size;offset+=step){
   if(paused)await new Promise(resolve=>unpause=resolve)
   if(c!==conn)return
   const data=await file.slice(offset,offset+step).arrayBuffer()
   if(c!==conn)return
   bytes+=data.byteLength
   c.send({type:'part',data})
   if(++packets%48===0){update();await new Promise(resolve=>resume=resolve)}
  }
  if(c!==conn)return
  c.send({type:'end'})
 }
}
let count=0
function receive(m){
 if(phase==='connecting'&&m.type==='list'){
  if(!Array.isArray(m.items)||!m.items.length||m.items.length>200||!/^\d{4}$/.test(m.match))throw Error()
  total=0;count=0
  for(const f of m.items){
   if(typeof f.name!=='string'||f.name.length>240||!Number.isSafeInteger(f.size)||f.size<0||(total+=f.size)>limit)throw Error()
   item(f,$('#incoming'))
  }
  manifest=m.items;phase='review';$('#join form').hidden=true
  $('#join h1').textContent='Match '+m.match
  $('#accept').hidden=false;$('#accept').textContent='Accept · '+size(total)
  $('#accept').onclick=()=>{conn.send({type:'accept'});$('#accept').hidden=true;begin('receiving');status('Waiting for the sender to confirm…')}
  status('Verify this number with the sender. Only accept files you trust.')
  expire(600000,'Request expired.');return
 }
 if(phase!=='receiving')throw Error()
 if(m.type==='pause'){
  paused=!!m.value
  if(paused){status('Sender paused delivery');expire(600000,'Pause expired.')}
  else update()
  return
 }
 const f=manifest[index]
 if(m.type==='part'){
  if(!(m.data instanceof ArrayBuffer)||m.data.byteLength!==Math.min(12000,f.size-used)||!m.data.byteLength)throw Error()
  parts.push(m.data);used+=m.data.byteLength;bytes+=m.data.byteLength
  if(++count%48===0){conn.send({type:'ack'});update()}
 }else if(m.type==='end'&&used===f.size){
  const blob=new Blob(parts,{type:'application/octet-stream'}),url=URL.createObjectURL(blob)
  received.push({name:f.name,blob});urls.push(url)
  const row=$('#incoming').children[index],a=document.createElement('a')
  preview(row,f,url)
  a.className='save';a.download=f.name.split('/').pop();a.href=url;a.textContent='Save';row.append(a)
  if(/\.txt$/i.test(f.name)&&f.size<200000)row.append(button('Copy',async()=>{try{await navigator.clipboard.writeText(await blob.text());status('Text copied')}catch{status('Use Save to keep the text.')}}))
  parts=[];used=0
  if(++index===manifest.length){conn.send({type:'saved'});finish()}
 }else throw Error()
}
function finish(){
 $('#pause').hidden=true;$('#bundle').hidden=received.length<2&&!received[0]?.name.includes('/')
 clearTimeout(timer);phase='done';$('progress').value=1
 $('#reset').textContent='Done'
 status($('#join').hidden?'Delivered · '+size(total):'Received · Save your files before closing this tab.')
 if($('#join').hidden){peer.destroy();$('#digits').textContent='Delivered'}
}
window.onbeforeunload=e=>{if(busy()){e.preventDefault();e.returnValue=true}}
if(location.hash){mode(true);$('#code').value=location.hash.slice(1);history.replaceState(null,'',location.pathname);$('#join form').requestSubmit()}

$('#pause').onclick=()=>{
 if(phase!=='sending')return
 paused=!paused
 conn.send({type:'pause',value:paused})
 $('#pause').textContent=paused?'Resume':'Pause'
 if(paused){status('Paused · Resume within ten minutes');expire(600000,'Pause expired.')}
 else{unpause?.();unpause=null;update()}
}
$('#bundle').onclick=async()=>{
 const b=$('#bundle'),batch=received
 b.disabled=true;b.textContent='Packing…'
 try{
  const chunks=[],names=new Set()
  const zip=new fflate.Zip((err,data)=>{if(err)throw err;chunks.push(data)})
  for(const {name,blob} of batch){
   const path=name.split(/[\\/]/).map(s=>s.replace(/[<>:"|?*\x00-\x1f]/g,'_').replace(/^[. ]+|[. ]+$/g,'')).filter(Boolean).slice(0,32)
   const base=path.pop()||'file'
   let key=[...path,base].join('/'),i=1
   while(names.has(key.toLowerCase()))key=[...path,++i+'-'+base].join('/')
   names.add(key.toLowerCase())
   const entry=new fflate.ZipPassThrough(key)
   zip.add(entry)
   for(let n=0;n<blob.size;n+=1048576){
    if(received!==batch)return
    entry.push(new Uint8Array(await blob.slice(n,n+1048576).arrayBuffer()))
   }
   entry.push(new Uint8Array(),true)
  }
  zip.end()
  if(received!==batch)return
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob(chunks,{type:'application/zip'}))
  a.download='PrimeX Drop.zip';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 }catch{status('Could not create the ZIP. Save each file separately.')}
 finally{b.textContent='Save all as ZIP';b.disabled=false}
}
