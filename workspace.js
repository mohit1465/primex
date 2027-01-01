const menu=$('#menu'),query=$('#menu input'),items=$('#items')
function choose(title,actions,anchor){
 query.placeholder=title;query.value=''
 function fill(){
  items.replaceChildren()
  for(const [label,fn] of Object.entries(actions)){
   if(!label.toLowerCase().includes(query.value.toLowerCase()))continue
   const b=document.createElement('button')
   b.textContent=label;b.onclick=()=>{menu.close();fn()}
   items.append(b)
  }
 }
 query.oninput=fill;fill()
 query.onkeydown=e=>{if(e.key==='Enter')items.firstChild?.click();if(e.key==='ArrowDown'){e.preventDefault();items.firstChild?.focus()}}
 menu.style.cssText=''
 menu.showModal()
 if(anchor&&innerWidth>600){
  const r=anchor.getBoundingClientRect()
  menu.style.cssText='margin:0;left:'+Math.min(innerWidth-menu.offsetWidth-10,r.left)+'px;top:'+Math.max(10,r.top-menu.offsetHeight-6)+'px'
 }
 query.focus()
}
menu.onkeydown=e=>{
 if(e.target===query)return
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();(e.key==='ArrowDown'?e.target.nextSibling:e.target.previousSibling||query)?.focus()}
}
menu.onclick=e=>{if(e.target===menu)menu.close()}
const parentOf=name=>name.slice(0,name.lastIndexOf('/')+1)
const paths=()=>[...model.dirs,...model.files.map(f=>f.name)]
const inside=(p,d)=>p===d||p.startsWith(d+'/')
function inline(path,kind){
 document.body.classList.remove('collapsed')
 if(mobile())document.body.classList.add('drawer')
 const rename=kind==='rename',dir=kind==='folder'
 if(!rename&&path)folded.delete(path)
 for(const d of folded)if(inside(path,d))folded.delete(d)
 drawFiles()
 const row=[...document.querySelectorAll('.file')].find(b=>b.dataset.path===path)
 const input=document.createElement('input')
 input.placeholder=dir?'Folder name':'src/main.js'
 input.value=rename?path.split('/').pop():''
 input.className='inline'
 if(row&&rename)row.replaceWith(input);else if(row)row.after(input);else $('#tree').prepend(input)
 input.focus();input.select()
 input.onblur=()=>{if(input.isConnected)drawFiles()}
 input.onkeydown=e=>{
  if(e.key==='Escape')return input.blur()
  if(e.key!=='Enter')return
  const name=(rename?parentOf(path):path?path+'/':'')+input.value.trim()
  const other=paths().filter(p=>!rename||!inside(p,path))
  if(name===path&&rename)return input.blur()
  if(name.split('/').some(v=>!v||['.','..'].includes(v)||/[\\:*?"<>|]/.test(v))||other.some(p=>inside(p,name)||file(p)&&inside(name,p))||rename&&inside(name,path)){
   input.setCustomValidity('Enter a unique file or folder path.');input.reportValidity();return
  }
  input.onblur=null
  if(rename){
   const change=p=>inside(p,path)?name+p.slice(path.length):p
   for(const f of model.files.filter(f=>inside(f.name,path))){
    sessions.get(f)?.dispose();sessions.delete(f)
    f.name=change(f.name);f.lang=infer(f.name);session(f)
   }
   model.dirs=model.dirs.map(change);model.tabs=model.tabs.map(change);model.active=change(model.active)
  }else if(dir)model.dirs.push(name)
  else{model.files.push({name,lang:infer(name),body:''});model.active=name}
  openFile(model.active)
 }
 input.oninput=()=>input.setCustomValidity('')
}
function treeMenu(path,f){
 const d=f?parentOf(path).slice(0,-1):path
 choose(path,{'New file':()=>inline(d,'file'),'New folder':()=>inline(d,'folder'),'Rename':()=>inline(path,'rename'),...(f?{'Delete browser copy':()=>{openFile(path);$('#remove').click()}}:{})})
}
$('#add').onclick=()=>inline('','file')
$('#folder').onclick=()=>inline('','folder')
$('#rename').onclick=()=>inline(model.active,'rename')
const roots=new Map()
const excluded=name=>['node_modules','dist','build','vendor','target','__pycache__'].includes(name)||name.startsWith('.')
async function importRoot(name,entries,handle){
 let root=name,i=1
 while(paths().some(p=>inside(p,root)))root=name+'-'+(++i)
 const batch=[],dirs=[root]
 let bytes=0,skipped=0
 for await(const [path,entry] of entries){
  if(path.split('/').some(excluded))continue
  if(entry.kind==='directory'){dirs.push(root+'/'+path);continue}
  if(!/\.(html?|css|js|ts|mjs|json|md|txt|svg|c|cc|cpp|cxx|h|hpp|java|kt|py|jsx|cs|rs|rb|go|php|xml|ya?ml|scss|sql|lua|sh|swift|dart|ps1|r|pl)$/i.test(path)){skipped++;continue}
  const source=entry.getFile?await entry.getFile():entry
  if(bytes+source.size>2000000||batch.length>=400){skipped++;continue}
  const body=await source.text()
  if(body.includes('\0'))continue
  bytes+=source.size;batch.push({name:root+'/'+path,body,lang:infer(path)})
 }
 model.dirs.push(...dirs);model.files.push(...batch)
 if(handle)roots.set(root,handle)
 batch.filter(f=>['js','ts'].includes(f.lang)).forEach(session)
 openFile(batch.find(f=>f.name===root+'/index.html')?.name||batch[0]?.name||model.active)
 if(skipped)alert(skipped+' unsupported or oversized files skipped. Import limit per folder is 400 text files or 2 MB.')
}
async function* walk(dir,prefix=''){
 for await(const entry of dir.values()){
  if(excluded(entry.name))continue
  yield [prefix+entry.name,entry]
  if(entry.kind==='directory')yield*walk(entry,prefix+entry.name+'/')
 }
}
$('#local').onclick=async()=>{
 if(!window.showDirectoryPicker)return $('#directory').click()
 try{const h=await showDirectoryPicker();await importRoot(h.name,walk(h),h)}
 catch(e){if(e.name!=='AbortError')alert(e.message)}
}
$('#directory').onchange=async e=>{
 const all=Array.from(e.target.files,f=>f.webkitRelativePath)
 if(all.length)await importRoot(all[0].split('/')[0],all.map((p,i)=>[p.slice(p.indexOf('/')+1),e.target.files[i]]))
 e.target.value=''
}
async function saveDisk(){
 const f=current(),parts=f.name.split('/'),name=parts.pop()
 let dir=roots.get(parts.shift())
 try{
  let h
  if(dir){
   if(!confirm('Write '+f.name+' to your computer? This replaces any existing file at that path.'))return
   for(const part of parts)dir=await dir.getDirectoryHandle(part,{create:true})
   h=await dir.getFileHandle(name,{create:true})
  }else if(window.showSaveFilePicker)h=await showSaveFilePicker({suggestedName:name})
  else return downloadFile()
  const w=await h.createWritable();await w.write(f.body);await w.close();$('#saveState').textContent='Saved to disk'
 }catch(e){if(e.name!=='AbortError')alert(e.message)}
}
$('#save').setAttribute('aria-label','Save to computer');$('#save').title='Save to computer'
const downloadFile=$('#save').onclick
$('#save').onclick=saveDisk

const remote={c:'gcc-13.2.0-c',cpp:'gcc-13.2.0',java:'openjdk-jdk-21+35',cs:'mono-',go:'go-',rb:'ruby-',rs:'rust-',swift:'swift-',php:'php-',sh:'bash',pl:'perl-',r:'r-'}
async function compile(f){
 tab(false)
 if(!confirm('Run '+f.name+' on Wandbox? The active file and standard input will be sent to this third-party compiler. Do not send secrets or private code.'))return stop('Cancelled')
 const controller=new AbortController(),options={signal:controller.signal}
 const job=running={remove:()=>controller.abort()}
 run.innerHTML=icon('square')+'Stop';run.classList.add('running')
 $('#runtime').textContent='Compiling on Wandbox…'
 watchdog=setTimeout(()=>stop('Timed out'),45000)
 try{
  let compiler=remote[f.lang]
  if(compiler.endsWith('-'))compiler=(await (await fetch('https://wandbox.org/api/list.json',options)).json()).find(c=>c.name.startsWith(compiler)).name
  const response=await fetch('https://wandbox.org/api/compile.json',{...options,method:'POST',body:JSON.stringify({compiler,code:f.body,stdin:standardInput,save:false})})
  if(!response.ok)throw Error('Compiler returned HTTP '+response.status)
  const data=await response.json()
  if(job!==running)return
  if(data.compiler_message)print(data.compiler_message,true)
  if(data.program_message)print(data.program_message)
  if(data.error||data.signal)print(data.error||data.signal,true)
  stop(String(data.status)==='0'?'Completed':'Failed')
 }catch(e){if(job===running){print('Wandbox unavailable. '+e.message,true);stop('Run failed')}}
}
let standardInput=''
const relative=(name,src)=>{
 try{return decodeURIComponent(new URL(src,'https://local/'+parentOf(name)).pathname.slice(1))}catch{return ''}
}
function refresh(f){
 if(!model.live||running||$('#desk').classList.contains('shut')||(web.hidden&&!!previewId))return
 if(['html','md','svg'].includes(f.lang))preview(f)
 else if(['js','css'].includes(f.lang)){
  const page=model.files.find(x=>x.lang==='html'&&Array.from(new DOMParser().parseFromString(x.body,'text/html').querySelectorAll('script[src],link[href]')).some(t=>relative(x.name,t.getAttribute('src')||t.getAttribute('href'))===f.name))
  if(page)preview(page)
  else if(f.lang==='css')preview(f)
 }
}
function showOutput(show){
 $('#desk').classList.toggle('shut',!show)
 $('#panel').setAttribute('aria-pressed',String(show))
 if(!show)$('#desk').classList.remove('expanded')
}
$('#hide').onclick=()=>showOutput(false)
$('#panel').onclick=()=>showOutput($('#desk').classList.contains('shut'))
$('#live').title='Update the preview after edits'
$('#live').setAttribute('aria-pressed',model.live)
$('#live').onclick=()=>{model.live=!model.live;$('#live').setAttribute('aria-pressed',model.live);persist();if(model.live)refresh(current())}
$('#language').onclick=()=>choose('Select language',Object.fromEntries(Object.entries(modes).map(([key,label])=>[label+(remote[key]?' · Wandbox':webTypes.includes(key)||executable.includes(key)?'':' · Edit only'),()=>{
 current().lang=key;M.setModelLanguage(editor.getModel(),lang(current()));openFile(model.active)
}])), $('#language'))
$('#crumb').onclick=()=>choose('Go to file',Object.fromEntries(model.files.map(f=>[f.name,()=>openFile(f.name)])))
$('#theme').onclick=()=>{model.light=!model.light;theme();persist()}
const click=id=>()=>$('#'+id).click()
function palette(){
 const commands={...extraCommands,
 'Open folder':click('local'),'Go to file    Ctrl P':click('crumb'),'New file':click('add'),'New folder':click('folder'),'Rename file':click('rename'),'Save to computer    Ctrl S':saveDisk,'Export ZIP':click('archive'),
 'Run    Ctrl Enter':click('run'),'Set standard input for Wandbox':()=>{standardInput=prompt('Standard input',standardInput)??standardInput},
 'Toggle output':click('panel'),'Toggle live preview':click('live'),'Switch theme':click('theme'),'Choose language':click('language'),
 'Toggle minimap':()=>{model.map=model.map===false;editor.updateOptions({minimap:{enabled:model.map}});persist()},
 'Toggle word wrap':()=>{model.wrap=!model.wrap;editor.updateOptions({wordWrap:model.wrap?'on':'off'});persist()},
 'Zen mode    Ctrl K':()=>{document.body.classList.toggle('zen');editor.focus()},
 'Compare with clipboard':compare,
 'Split editor':splitView
 }
 for(const a of editor.getSupportedActions())if(a.label)commands[a.label]=()=>{editor.focus();a.run()}
 choose('Search commands',commands)
}
$('#commands').onclick=palette
window.addEventListener('keydown',e=>{
 if(e.key==='Escape')document.body.classList.remove('zen')
 if(!e.ctrlKey&&!e.metaKey)return
 const action={p:e.shiftKey?palette:click('crumb'),s:saveDisk,k:()=>document.body.classList.toggle('zen')}[e.key.toLowerCase()]
 if(action){e.preventDefault();e.stopImmediatePropagation();action()}
},true)
function splitView(){
 if($('#second')){$('#second').dispose();return}
 const node=document.createElement('div');node.id='second';$('#editor').after(node)
 const right=M.create(node,{model:editor.getModel(),automaticLayout:true,minimap:{enabled:false}})
 node.dispose=()=>{right.dispose();node.remove()}
}
async function compare(original){
 try{
 const left=M.createModel(original??await navigator.clipboard.readText(),lang(current()))
 const node=document.createElement('div');node.id='diff';document.body.append(node)
 const diff=M.createDiffEditor(node,{automaticLayout:true,readOnly:true})
 diff.setModel({original:left,modified:editor.getModel()})
 const x=document.createElement('button');x.textContent='Close diff';node.append(x);x.onclick=()=>{diff.dispose();left.dispose();node.remove()}
 }catch(e){alert(e.message)}
}
M.registerEditorOpener({openCodeEditor(_,uri,sel){
 const f=model.files.find(f=>session(f).uri.toString()===uri.toString())
 if(!f)return false
 openFile(f.name)
 if(sel){const p=sel.lineNumber?sel:{lineNumber:sel.startLineNumber,column:sel.startColumn};editor.setPosition(p);editor.revealPositionInCenter(p)}
 return true
}})
model.files.filter(f=>['js','ts'].includes(f.lang)).forEach(session)
theme();openFile(model.active);showOutput(true)



