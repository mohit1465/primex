'use strict'
const storage=new Promise((resolve,reject)=>{
 const req=indexedDB.open('primex-drop',1)
 req.onupgradeneeded=()=>{for(const k of ['devices','identity','transfers','blocks','sources'])req.result.createObjectStore(k)}
 req.onsuccess=()=>resolve(req.result)
 req.onerror=()=>reject(req.error)
})
async function storeTx(tables,write,action){
 const db=await storage
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(tables,write?'readwrite':'readonly')
  const result=action(...tables.map(t=>tx.objectStore(t)))
  tx.oncomplete=()=>resolve(result?.result)
  tx.onabort=()=>reject(tx.error)
 })
}
const readDrop=(table,key)=>storeTx([table],false,s=>key===undefined?s.getAll():s.get(key))
const saveDrop=(table,key,value)=>storeTx([table],true,s=>s.put(value,key))
const remembered=new Map(),suppressed=new Set()
const signing={name:'ECDSA',hash:'SHA-256'}
let identityKey,publicKey,primaryTab=false
async function startIdentity(){
 const pair=await readDrop('identity','key')||await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify'])
 await saveDrop('identity','key',pair)
 identityKey=pair.privateKey
 publicKey=await crypto.subtle.exportKey('jwk',pair.publicKey)
 if(!primaryTab)return
 for(const d of await readDrop('devices'))remembered.set(d.id,d)
 await restoreJobs()
}
function claim(){
 const persistent=()=>{primaryTab=true;code=localStorage.dropId||(localStorage.dropId=code);if(!localStorage.dropName){nameTag=nameTag.slice(0,-3)+code.slice(-3);identity()}}
 if(!navigator.locks){persistent();return}
 return new Promise(resolve=>navigator.locks.request('primex-drop-primary',{ifAvailable:true},lock=>{
  if(lock)persistent()
  resolve()
  if(lock)return new Promise(done=>window.addEventListener('pagehide',done,{once:true}))
 }))
}
function fingerprint(sdp){return sdp.match(/a=fingerprint:sha-256 ([^\r\n]+)/i)?.[1]||''}
function proofBytes(d,local){
 const pc=d.pc,first=fingerprint(pc.localDescription.sdp),second=fingerprint(pc.remoteDescription.sdp)
 return new TextEncoder().encode(JSON.stringify(local?[code,first,second]:[d.id,second,first]))
}
async function identify(d){
 const proof=identityKey?[...new Uint8Array(await crypto.subtle.sign(signing,identityKey,proofBytes(d,true)))]:null
 sendMsg(d,{type:'hello',id:code,name:nameTag,key:publicKey,proof,auto:!!d.auto})
}
async function verifyDevice(d,m){
 const saved=remembered.get(d.id)
 if(m.key&&m.proof){
  const key=await crypto.subtle.importKey('jwk',m.key,{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
  if(!await crypto.subtle.verify(signing,key,new Uint8Array(m.proof),proofBytes(d,false)))throw Error('Invalid identity')
  d.key=m.key
 }
 if(saved){
  if(!d.key||saved.key.x!==d.key.x||saved.key.y!==d.key.y){toast('Device identity changed. Forget the old pairing before pairing again.');return false}
  if(scanning&&!suppressed.has(d.id))d.accepted=true
 }
 if((m.auto||d.auto)&&(!saved||!scanning||suppressed.has(d.id)))return false
 return true
}
function rememberDevice(d){
 if(!primaryTab||!d.key)return
 const record={id:d.id,name:d.name,key:d.key,online:!!(d.online||remembered.get(d.id)?.online)}
 remembered.set(d.id,record)
 saveDrop('devices',d.id,record).catch(()=>toast('Pairing could not be saved.'))
}
function forgetDevice(id){
 suppressed.add(id);remembered.delete(id)
 if(devices.has(id))drop(devices.get(id))
 storeTx(['devices'],true,s=>s.delete(id));renderDevices()
}
function reconnectKnown(){
 if(!scanning||document.hidden)return
 for(const {id,online:viaCloud} of remembered.values()){
  if(!devices.has(id)&&!suppressed.has(id)&&!outgoing.has(id)&&code<id&&(known.has(id)||online&&viaCloud))connectCode(id,true)
 }
}
const blockRange=id=>IDBKeyRange.bound([id],[id,Infinity])
const fileRange=(id,n)=>IDBKeyRange.bound([id,n],[id,n,Infinity])
function record(j,done=false){
 return {id:j.id,device:j.d.id,name:j.d.name,key:j.d.key,online:j.d.online,items:j.items,out:!!j.files,done,time:Date.now(),index:j.index,offset:j.offset,pos:j.pos}
}
async function saveOutgoing(j){
 if(!primaryTab)return
 try{
  await storeTx(['sources','transfers'],true,(files,log)=>{files.put(j.files,j.id);log.put(record(j),j.id)})
 }catch{toast('Storage full. Keep this tab open to send.')}
}
async function saveBlock(j){
 if(!j.parts.length)return
 const block=new Blob(j.parts),offset=j.offset-block.size
 await storeTx(['blocks','transfers'],true,(blocks,log)=>{
  blocks.put(block,[j.id,j.index,offset]);log.put(record(j),j.id)
 })
 j.parts=[]
}
async function readFile(j,n){
 const blobs=await storeTx(['blocks'],false,s=>s.getAll(fileRange(j.id,n)))
 return new Blob(blobs,{type:'application/octet-stream'})
}
async function eraseJob(j){
 if(j.temporary)return
 await storeTx(['transfers','sources','blocks'],true,(log,files,blocks)=>{
  log.delete(j.id);files.delete(j.id);blocks.delete(blockRange(j.id))
 })
}
function saveFinished(j){
 if(j.temporary)return
 storeTx(['transfers','sources'],true,(log,files)=>{log.put(record(j,true),j.id);files.delete(j.id)}).catch(()=>toast('History could not be saved.'))
}
async function restoreJobs(){
 for(const r of (await readDrop('transfers')).sort((a,b)=>a.time-b.time)){
  const d={id:r.device,key:r.key,name:r.name,online:r.online}
  const files=r.out?(r.done?[]:await readDrop('sources',r.id)):null
  if(r.out&&!files)continue
  const j=newJob(d,r.id,r.items,files)
  Object.assign(j,{index:r.index,pos:r.pos,offset:r.offset,ack:r.pos,accepted:!r.out})
  j.progress.value=r.pos/(j.total||1)
  j.box.append(el('small',new Date(r.time).toLocaleString()))
  if(!r.out)for(let n=0;n<r.index;n++)showFile(j,r.items[n],await readFile(j,n))
  if(r.done)finish(j,true)
  else interrupted(d)
 }
}
async function bootDrop(){
 try{await claim();await startIdentity()}catch(e){console.warn(e);toast('Device storage unavailable. Keep Drop open.')}
 renderDevices();announce()
 if(navigator.onLine)startHub();else $('#digits').textContent='Offline'
 setInterval(reconnectKnown,16000)
 document.addEventListener('visibilitychange',reconnectKnown)
}
