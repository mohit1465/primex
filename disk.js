let project=null
const baseline=new Map()
function dirty(){return project&&(!project.handle||model.files.some(f=>baseline.get(f.name)!==f.body))}
function diskStatus(){
 $('#saveState').textContent=(dirty()?'Unsaved · ':'')+project.name+(project.handle?' · Disk':' · Copy')
}
window.addEventListener('beforeunload',e=>{if(dirty()){e.preventDefault();e.returnValue=true}})
function activate(name,handle,files,dirs){
 if(project&&(!project.handle||dirty())&&!confirm('Discard unsaved workspace changes?'))return
 clearTimeout(timer);clearTimeout(liveTimer);if(!project)persist()
 project={name,handle}
 if(running)stop()
 web.srcdoc='';previewId=null;log.replaceChildren();showOutput(false)
 $('#second')?.dispose()
 $('#tests').hidden=true
 for(const s of sessions.values())s.dispose()
 sessions.clear();states.clear();folded.clear();baseline.clear();points.clear();results.clear()
 model.files=files;model.tabs=[];model.dirs=dirs;model.active=''
 for(const f of files){baseline.set(f.name,f.body);if(['js','ts'].includes(f.lang))session(f)}
 const root=$('#rootName')
 root.hidden=false;root.textContent=name+(handle?' · On disk':' · Browser copy')
 openFile(file('index.html')?.name||files[0]?.name)
}
function validatePath(p){
 if(!p||p.split('/').some(n=>!n||n==='.'||n==='..'||n.toLowerCase()==='.git'||n.includes('\\')))throw Error('Invalid workspace path.')
}
async function locate(p,create=false){
 validatePath(p)
 const parts=p.split('/'),name=parts.pop()
 let dir=project.handle
 for(const part of parts)dir=await dir.getDirectoryHandle(part,{create})
 return {dir,name}
}
async function unused(dir,name){
 try{await dir.getFileHandle(name)}
 catch(e){if(e.name==='NotFoundError')return;throw e}
 throw Error(name+' already exists. Choose a different name.')
}
async function writeFile(h,data){
 const stream=await h.createWritable()
 try{await stream.write(data);await stream.close()}catch(e){await stream.abort().catch(()=>{});throw e}
}
async function createOnDisk(path,isFolder,body=''){
 if(!project?.handle)return
 const {dir,name}=await locate(path,true)
 await unused(dir,name)
 if(isFolder)await dir.getDirectoryHandle(name,{create:true})
 else{
  const h=await dir.getFileHandle(name,{create:true})
  if(body)await writeFile(h,body)
  baseline.set(path,body)
 }
}
async function unchanged(path){
 const {dir,name}=await locate(path)
 const h=await dir.getFileHandle(name)
 if(await (await h.getFile()).text()!==baseline.get(path))throw Error(path+' changed on disk. Download your changes and reopen the folder before replacing it.')
 return h
}
async function saveCurrent(f){
 if(!f)return
 const h=await unchanged(f.name),body=f.body
 await writeFile(h,body);baseline.set(f.name,body);persist()
}
async function renameDisk(path,next){
 if(!project?.handle)return
 const {dir,name}=await locate(path),target=await locate(next,true)
 await unused(target.dir,target.name)
 const h=file(path)?await unchanged(path):await dir.getDirectoryHandle(name)
 let moved=false
 if(h.move){try{await h.move(target.dir,target.name);moved=true}catch(e){if(e.name!=='NotSupportedError')throw e}}
 if(!moved){
  const entries=[]
  async function scan(item,p){
   if(item.kind==='directory'){
    entries.push([p,null])
    for await(const child of item.values())await scan(child,p+'/'+child.name)
   }else{
    if(!baseline.has(p))throw Error('This folder contains unlisted files. Rename it in your file manager and reopen it.')
    await unchanged(p);entries.push([p,await item.getFile()])
   }
  }
  await scan(h,path)
  if(!confirm('Rename '+path+' to '+next+' on disk? Your browser will copy, verify and then remove the originals.'))throw Error('Rename cancelled.')
  for(const [p,blob] of entries){
   const dest=next+p.slice(path.length)
   await createOnDisk(dest,!blob,blob)
   if(blob){
    baseline.set(dest,baseline.get(p))
    const copy=await (await unchanged(dest)).getFile()
    const a=new Uint8Array(await copy.arrayBuffer()),b=new Uint8Array(await blob.arrayBuffer())
    if(a.length!==b.length||!a.every((n,i)=>b[i]===n))throw Error('Copy verification failed. Original kept.')
   }
  }
  for(const [p,blob] of entries.reverse()){
   if(blob)await unchanged(p)
   const from=await locate(p)
   await from.dir.removeEntry(from.name)
  }
 }
 for(const [p,body] of [...baseline])if(inside(p,path)){baseline.delete(p);baseline.set(next+p.slice(path.length),body)}
}
async function removePath(path){
 if(!path)return
 const disk=project?.handle
 if(!confirm((disk?'Permanently delete from your computer? ':'Delete from this workspace? ')+path))return
 if(disk){
  const {dir,name}=await locate(path)
  if(file(path))await unchanged(path)
  else{
   const folder=await dir.getDirectoryHandle(name)
   const children=[]
   for await(const entry of folder.values())children.push(entry.name)
   if(children.length){
    if(!confirm('Permanently delete ALL contents of '+path+', including hidden or unlisted items? Top level contains '+children.length+' entries.'))return
    await dir.removeEntry(name,{recursive:true})
   }else await dir.removeEntry(name)
  }
  if(file(path))await dir.removeEntry(name)
 }
 for(const f of model.files.filter(f=>inside(f.name,path))){
  sessions.get(f)?.dispose();sessions.delete(f);baseline.delete(f.name)
 }
 model.files=model.files.filter(f=>!inside(f.name,path))
 model.tabs=model.tabs.filter(t=>!inside(t,path))
 model.dirs=model.dirs.filter(d=>!inside(d,path))
 openFile(current()?.name||model.tabs.at(-1)||model.files[0]?.name)
}

