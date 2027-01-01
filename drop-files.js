'use strict'
const jobs=new Map(),chunk=49152,windowBytes=chunk*80
let queue=[]
function size(n){
 const units=['B','KB','MB','GB','TB']
 let i=0
 while(n>=1024&&i<4){n/=1024;i++}
 return (i?n.toFixed(1):n)+' '+units[i]
}
function fileRow(f){
 const row=el('div','','item')
 row.append(el('span',f.webkitRelativePath||f.name),el('small',size(f.size)))
 return row
}
function updateSend(){
 const peers=selectedPeers().length
 $('#send').textContent=!peers?'Pair a device':!queue.length?'Choose files':'Send '+size(queue.reduce((n,f)=>n+f.size,0))+' to '+peers+(peers===1?' device':' devices')
}
function renderQueue(){
 const list=$('#queue')
 for(const img of list.querySelectorAll('img'))URL.revokeObjectURL(img.src)
 list.replaceChildren()
 queue.forEach((file,i)=>{
  const row=fileRow(file)
  if(file.size<1e7&&/^image\/(png|jpeg|webp|gif)$/.test(file.type)){
   const img=el('img');img.src=URL.createObjectURL(file);row.prepend(img)
  }
  const b=btn('×',()=>{queue.splice(i,1);renderQueue()});b.title='Remove '+file.name
  row.append(b);list.append(row)
 })
 $('#clear').hidden=!queue.length;updateSend()
}
function add(list){
 if(queue.length+list.length>200)return toast('Choose up to 200 files at once.')
 queue.push(...list);renderQueue()
}
$('#clear').onclick=()=>{queue=[];renderQueue()}
for(const [id,b] of [['#files','#browse'],['#folder','#dir']]){
 $(id).onchange=e=>{add(e.target.files);e.target.value=''}
 $(b).onclick=()=>$(id).click()
}
$('#zone').onclick=()=>$('#files').click()
document.ondragover=e=>{e.preventDefault();$('#zone').classList.add('over')}
document.ondragleave=()=>$('#zone').classList.remove('over')
document.ondrop=e=>{e.preventDefault();document.ondragleave();add(e.dataTransfer.files)}
function note(text){promptText('Add a note','Message or link',text,'Add note',v=>add([new File([v],'Note '+(queue.length+1)+'.txt')]),true)}
$('#note').onclick=()=>note('')
document.onpaste=e=>{
 if(sheet.open)return
 if(e.clipboardData.files.length)add(e.clipboardData.files)
 else if(e.clipboardData.getData('text'))note(e.clipboardData.getData('text'))
}
function newJob(d,id,items,files){
 const j={id,d,items,files,total:items.reduce((n,f)=>n+f.size,0),pos:0,ack:0,index:0,offset:0,parts:[],received:[],urls:[],run:0}
 jobs.set(id,j)
 const box=j.box=el('div','','job'),row=el('div','','bar')
 j.buttons=el('div','','bar');j.info=el('small');j.progress=el('progress');j.progress.max=1
 row.append(el('strong',(files?'To ':'From ')+d.name+' · '+size(j.total)),j.buttons)
 const details=el('details');details.append(el('summary',items.length===1?items[0].name:items.length+' files'))
 for(const f of items)details.append(fileRow(f))
 box.append(row,j.progress,j.info,details)
 $('#empty').hidden=true;$('#jobs').prepend(box)
 return j
}
function msg(j,type,extra={}){sendMsg(j.d,{type,id:j.id,...extra})}
function state(j,text,...buttons){
 j.info.textContent=text;j.buttons.replaceChildren(...buttons)
 if(!j.done)j.buttons.append(btn('Cancel',()=>{msg(j,'cancel');clearJob(j)}))
}
async function cleanup(j){
 await j.writer?.abort().catch(()=>{})
 for(const url of j.urls)URL.revokeObjectURL(url)
 if(j.root)for(const path of j.paths)await j.root.removeEntry(path).catch(()=>{})
}
function clearJob(j){
 j.run++;j.done=true;j.box.remove();jobs.delete(j.id);cleanup(j)
 $('#empty').hidden=!!jobs.size
}
function finish(j){
 j.done=true;j.progress.value=1
 state(j,j.files?'Delivered':'Received · Save before closing',btn('Clear',()=>clearJob(j)))
 if(!j.files&&j.total<1024**3&&(j.items.length>1||j.items[0].name.includes('/')))j.buttons.prepend(btn('Save ZIP',e=>bundle(j.received,e.currentTarget)))
}
function offer(j){
 j.run++;state(j,'Waiting for approval')
 msg(j,'offer',{items:j.items})
}
$('#send').onclick=()=>{
 const peers=selectedPeers()
 if(!peers.length)return $('#invite').click()
 if(!queue.length)return $('#files').click()
 const items=queue.map(f=>({name:(f.webkitRelativePath||f.name).slice(-240),size:f.size}))
 if(JSON.stringify(items).length>19000)return toast('Split these long file names into smaller batches.')
 for(const d of peers)offer(newJob(d,uid(),items,queue.slice()))
 $('.activity').scrollIntoView({block:'nearest'})
}
function interrupted(d){
 d.request?.remove()
 for(const j of jobs.values())if(j.d===d&&!j.done){
  j.run++
  state(j,'Interrupted · Reconnect both tabs to resume',...(d.online?[btn('Reconnect',()=>connectCode(d.id))]:[]),btn('Offline',offlineMenu))
 }
}
function recover(d){
 for(const j of jobs.values())if(j.d.id===d.id&&!j.done){
  j.d=d
  if(j.files)state(j,'Device reconnected. Verify before resuming.',btn('Resume',()=>offer(j)))
  else state(j,'Connected · Waiting for sender')
 }
}
function progress(j){
 const n=j.files?j.ack:j.pos
 j.progress.value=n/(j.total||1)
 if(j.paused)return
 const rate=(n-j.base)*1000/Math.max(1,performance.now()-j.start)
 j.info.textContent=size(n)+' of '+size(j.total)+' · '+size(rate)+'/s'+(rate>0?' · '+Math.ceil((j.total-n)/rate)+'s left':'')
}
function active(j){
 j.start=performance.now();j.base=j.files?j.ack:j.pos;j.paused=false
 const pause=btn('Pause',()=>{
  j.paused=!j.paused
  pause.textContent=j.paused?'Resume':'Pause'
  msg(j,'pause',{value:j.paused})
  if(j.paused)j.info.textContent='Paused'
  else{j.start=performance.now();j.base=j.ack;progress(j)}
 })
 state(j,'Starting…',...(j.files?[pause]:[]));progress(j)
}
async function transmit(j,m){
 const run=++j.run,d=j.d
 if(!Number.isSafeInteger(m.index)||m.index<0||m.index>j.files.length||!Number.isSafeInteger(m.offset)||m.offset<0||m.offset>(j.files[m.index]?.size||0))return
 j.pos=j.ack=j.items.slice(0,m.index).reduce((n,f)=>n+f.size,0)+m.offset
 active(j)
 const header=new TextEncoder().encode(j.id)
 const current=()=>run===j.run&&d.ready&&!j.done
 try{
  for(let i=m.index;i<j.files.length;i++){
   const file=j.files[i]
   let offset=i===m.index?m.offset:0
   let block,base
   while(offset<file.size){
    while(current()&&(j.paused||j.pos-j.ack>=windowBytes||d.ch.bufferedAmount>windowBytes))await new Promise(r=>setTimeout(r,18))
    if(!current())return
    if(!block||offset-base>=block.length){
     base=offset
     block=new Uint8Array(await file.slice(offset,offset+chunk*32).arrayBuffer())
    }
    const bytes=block.subarray(offset-base,offset-base+chunk)
    if(!current())return
    if(!bytes.length)throw Error()
    const packet=new Uint8Array(36+bytes.length)
    packet.set(header);packet.set(bytes,36);d.ch.send(packet.buffer)
    j.pos+=bytes.length;offset+=bytes.length
   }
   if(!current())return
   msg(j,'end',{index:i})
  }
  if(current())msg(j,'complete')
 }catch{if(current()){state(j,'Could not read file or send data. Retry.',btn('Retry',()=>offer(j)));msg(j,'failed')}}
}
async function accept(j){
 if(!j.d.ready)return
 state(j,'Preparing storage…')
 if(!j.accepted){
  try{j.root=await navigator.storage.getDirectory();j.paths=[]}catch{}
  const estimate=await navigator.storage?.estimate?.().catch(()=>null)
  if(j.root&&estimate&&estimate.quota-estimate.usage<j.total)return state(j,'Free more browser storage to accept '+size(j.total),btn('Retry',()=>accept(j)))
  if(!j.root&&j.total>256*1024**2)return state(j,'Large transfers require browser file storage. Try a regular Chrome tab.')
 }
 if(j.done||!j.d.ready)return
 j.accepted=true;j.writing=true;active(j)
 msg(j,'accept',{index:j.index,offset:j.offset})
}
async function receiveChunk(d,data){
 if(!(data instanceof ArrayBuffer)||data.byteLength<=36||data.byteLength>chunk+36)return
 const id=new TextDecoder().decode(data.slice(0,36)),j=jobs.get(id)
 if(!j||j.files||j.d!==d||!j.writing||j.done)return
 const bytes=new Uint8Array(data,36)
 if(j.offset+bytes.length>j.items[j.index].size)throw Error()
 if(j.root){
  if(!j.writer){
   const path='pxdrop-'+uid()
   j.paths.push(path);j.handle=await j.root.getFileHandle(path,{create:true})
   j.writer=await j.handle.createWritable()
  }
 }
 j.parts.push(bytes)
 if(j.writer&&(j.parts.length>=24||j.offset+bytes.length===j.items[j.index].size)){
  await j.writer.write(new Blob(j.parts))
  j.parts=[]
 }
 j.offset+=bytes.length;j.pos+=bytes.length
 if(j.pos-j.ack>=chunk*12){j.ack=j.pos;msg(j,'ack',{pos:j.pos});progress(j)}
}
async function completeFile(j){
 const f=j.items[j.index]
 if(!f||j.offset!==f.size)throw Error()
 let blob
 if(j.writer){await j.writer.close();j.writer=null;blob=await j.handle.getFile()}
 else blob=new Blob(j.parts,{type:'application/octet-stream'})
 j.parts=[];j.offset=0;j.index++;j.received.push({name:f.name,blob})
 const row=fileRow(f),a=el('a','Save','save')
 a.download=f.name.split('/').pop();a.href=URL.createObjectURL(blob);j.urls.push(a.href);row.append(a)
 if(/\.txt$/i.test(f.name)&&f.size<200000)row.append(btn('Copy',async()=>copyText(await blob.text())))
 if(/\.(png|jpg|jpeg|webp|gif)$/i.test(f.name)&&f.size<12000000){const img=el('img');img.src=a.href;row.prepend(img)}
 j.box.append(row);msg(j,'ack',{pos:j.pos});progress(j)
}
async function fileMessage(d,m){
 if(!/^[a-f0-9-]{36}$/.test(m.id))return
 let j=jobs.get(m.id)
 if(j&&j.d!==d)return
 if(m.type==='offer'){
  if(!Array.isArray(m.items)||!m.items.length||m.items.length>200||m.items.some(f=>typeof f.name!=='string'||f.name.length>240||!Number.isSafeInteger(f.size)||f.size<0))return
  if(j&&(j.files||JSON.stringify(m.items)!==JSON.stringify(j.items)))return
  if(j?.done)return msg(j,'saved')
  if(!j)j=newJob(d,m.id,m.items)
  state(j,j.accepted?'Resume at '+size(j.pos)+'?':'Check the files before accepting',btn(j.accepted?'Resume':'Accept',()=>accept(j),'primary'))
  toast('Incoming from '+d.name);return
 }
 if(!j||j.done)return
 if(m.type==='cancel'){clearJob(j);toast('Transfer canceled');return}
 if(j.files){
  if(m.type==='accept')transmit(j,m)
  if(m.type==='ack'&&Number.isSafeInteger(m.pos)&&m.pos<=j.pos&&m.pos>=j.ack){j.ack=m.pos;progress(j)}
  if(m.type==='saved'&&j.pos===j.total)finish(j)
 }else if(j.writing){
  if(m.type==='end'&&j.index===m.index)await completeFile(j)
  if(m.type==='complete'&&j.index===j.items.length){msg(j,'saved');finish(j)}
  if(m.type==='failed')state(j,'Waiting for sender to retry')
  if(m.type==='pause'){j.paused=m.value;if(j.paused)j.info.textContent='Paused by sender';else progress(j)}
 }
}


async function bundle(batch,b){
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
   const entry=new fflate.ZipPassThrough(key);zip.add(entry)
   for(let n=0;n<blob.size;n+=1048576)entry.push(new Uint8Array(await blob.slice(n,n+1048576).arrayBuffer()))
   entry.push(new Uint8Array(),true)
  }
  zip.end()
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob(chunks,{type:'application/zip'}));a.download='PrimeX Drop.zip';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 }catch{toast('Could not create ZIP. Save files separately.')}
 finally{b.textContent='Save ZIP';b.disabled=false}
}
window.onbeforeunload=e=>{
 if([...jobs.values()].some(j=>!j.done||!j.files)||Object.values(own).some(Boolean)){e.preventDefault();e.returnValue=true}
}
window.addEventListener('pagehide',()=>{for(const j of jobs.values())cleanup(j)})
renderDevices();announce()
if(navigator.onLine)startHub();else $('#digits').textContent='Offline'
