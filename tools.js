// Browser Git uses a dedicated IndexedDB filesystem. It never writes to a picked directory.
let repo
async function gitSync(){
 if(project)throw Error('Local sample Git is separate from opened folders. Use GitHub to commit a selected file.')
 if(!repo){
  const fs=new LightningFS('primex-code-git')
  repo={fs,dir:'/project'}
  await git.init({...repo,defaultBranch:'main'})
 }
 const io=repo.fs.promises
 const existing=await git.statusMatrix(repo)
 for(const [path,,work] of existing)if(work&&!file(path))await io.unlink('/project/'+path)
 for(const f of model.files){
  let dir='/project'
  if(f.name.split('/').some(n=>['.git','.','..',''].includes(n.toLowerCase())))throw Error('Invalid Git path')
  for(const part of f.name.split('/').slice(0,-1)){
   dir+='/'+part
   try{await io.mkdir(dir)}catch(e){if(e.code!=='EEXIST')throw e}
  }
  await io.writeFile('/project/'+f.name,f.body)
 }
 return git.statusMatrix(repo)
}
async function branch(ref,create=false){
 const matrix=await gitSync()
 if(matrix.some(([,h,w,s])=>h!==w||h!==s))throw Error('Commit your changes before switching branches.')
 if(create)await git.branch({...repo,ref})
 await git.checkout({...repo,ref})
 const files=[]
 for(const name of await git.listFiles(repo)){
  files.push({name,body:await repo.fs.promises.readFile('/project/'+name,'utf8'),lang:infer(name)})
 }
 if(!files.length)return
 for(const s of sessions.values())s.dispose()
 sessions.clear();states.clear();model.files=files;model.dirs=[];model.tabs=[]
 files.filter(f=>['js','ts'].includes(f.lang)).forEach(session)
 openFile(file(model.active)?.name||files[0].name)
 web.srcdoc='';previewId=null;showOutput(false)
}
async function sourceControl(){
 const matrix=await gitSync()
 const head=await git.currentBranch(repo)
 const changed=matrix.filter(([,h,w,s])=>h!==w||h!==s)
 async function stage([filepath,,w]){
  if(w)await git.add({...repo,filepath})
  else await git.remove({...repo,filepath})
 }
 const actions={
  ['Stage all changes · '+changed.length]:async()=>{for(const row of changed)await stage(row);await sourceControl()},
  'Commit staged changes':async()=>{
   if(!changed.some(([,h,,s])=>h!==s))throw Error('Stage your changes first.')
   const message=prompt('Commit message')?.trim()
   if(message){await git.commit({...repo,message,author:{name:'PrimeX user',email:'local@primex.invalid'}});await sourceControl()}
  },
  'Create branch':async()=>{const ref=prompt('Branch name')?.trim();if(ref)await branch(ref,true)}
 }
 for(const row of changed){
  const [filepath,h,w,s]=row
  if(s!==w)actions['Stage · '+filepath]=async()=>{await stage(row);await sourceControl()}
  if(s!==h)actions['Unstage · '+filepath]=async()=>{await git.resetIndex({...repo,filepath});await sourceControl()}
 }
 for(const ref of await git.listBranches(repo))if(ref!==head)actions['Switch to '+ref]=()=>branch(ref)
 const filepath=model.active
 if((await git.listBranches(repo)).length){
  for(const {oid,commit} of await git.log({...repo,depth:25})){
   actions['Diff '+filepath+' · '+oid.slice(0,7)+' '+commit.message.trim()]=async()=>{
    const {blob}=await git.readBlob({...repo,oid,filepath})
    compare(new TextDecoder().decode(blob))
   }
  }
 }
 choose('Local Git · '+head,Object.fromEntries(Object.entries(actions).map(([key,fn])=>[key,guard(fn)])))
}
function guard(fn){return async()=>{try{await fn()}catch(e){pxToast(e.message)}}}
$('#history').onclick=()=>accountMenu()
let activeTest
const results=new Map()
function finishTest(label){
 if(!activeTest)return
 results.set(activeTest,label==='Completed'?'Passed':label)
 activeTest=null
 if(!$('#tests').hidden)renderTests()
}
function tests(){
 document.body.classList.remove('collapsed')
 if(mobile())document.body.classList.add('drawer')
 $('#tests').hidden=false
 renderTests()
}
$('#testButton').onclick=()=>{if($('#tests').hidden)tests();else $('#tests').hidden=true}
function renderTests(){
 const pane=$('#tests')
 pane.replaceChildren()
 const list=model.files.filter(f=>/\.(test|spec)\.(js|ts)$/.test(f.name))
 const title=document.createElement('strong')
 title.textContent='Tests · '+list.length
 pane.append(title)
 for(const f of list){
  const b=document.createElement('button')
  b.textContent=(results.get(f)||'Run')+' · '+f.name
  b.onclick=async()=>{
   if(running)return
   openFile(f.name);showOutput(true);document.body.classList.remove('drawer')
   activeTest=f;startedAt=performance.now();log.replaceChildren();b.textContent='Running…'
   try{await execute({...f})}catch(e){print(e.message,true);stop('Failed')}
  }
  pane.append(b)
 }
 const add=document.createElement('button')
 add.textContent='+ New test'
 add.onclick=async()=>{
  let n=1,name='example.test.js'
  while(file(name))name='example'+(++n)+'.test.js'
  const sample={name,lang:'js',body:'function sum(a, b) { return a + b; }\nconsole.assert(sum(2, 3) === 5, "Unexpected sum");\n'};try{await createOnDisk(name,false,sample.body)}catch(e){pxToast(e.message);return}model.files.push(sample)
  openFile(name);renderTests()
 }
 pane.append(add)
}

async function tasks(){
 const config=model.files.find(f=>/(^|\/)tasks\.json$/.test(f.name))
 if(!config){
  const name='tasks.json'
  const body=JSON.stringify({tasks:[{label:'Run '+model.active,file:model.active}]},null,2);await createOnDisk(name,false,body);model.files.push({name,lang:'json',body})
  openFile(name);return
 }
 const actions={}
 for(const task of JSON.parse(config.body).tasks){
  if(!task.file||!file(task.file))continue
  actions[task.label||task.file]=()=>{openFile(task.file);start()}
 }
 if(!Object.keys(actions).length)throw Error('Each browser task needs a label and a workspace file path in the file field.')
 choose('Run task',actions)
}
function profiles(){
 const profiles=JSON.parse(localStorage.getItem('primex-code-profiles')||'{}')
 const actions={'Save current editor profile':()=>{
  const name=prompt('Profile name')?.trim()
  if(!name)return
  const {light,wrap,map,size}=model
  profiles[name]={light,wrap,map,size}
  localStorage.setItem('primex-code-profiles',JSON.stringify(profiles))
 }}
 for(const [name,pref] of Object.entries(profiles))actions['Use '+name]=()=>{
  Object.assign(model,pref);theme();editor.updateOptions({fontSize:model.size,wordWrap:model.wrap?'on':'off',minimap:{enabled:model.map!==false}});persist()
 }
 choose('Editor profiles',actions)
}
function font(delta){
 model.size=Math.max(11,Math.min(30,model.size+delta));editor.updateOptions({fontSize:model.size});persist()
}
const extraCommands={
 'Source control · Local Git':guard(sourceControl),
 'Run task · tasks.json':guard(tasks),
 'Run test file · .test.js or .spec.ts':tests,
 'Editor profiles':profiles,
 'Increase font size':()=>font(1),'Decrease font size':()=>font(-1),
 'Import files':click('upload'),'Download current file':downloadFile,
 'Clear console':click('clear'),'Copy console':click('copy'),
 'Toggle explorer':click('sidebar'),'Expand or restore output':click('maximize')
}

const points=new Map()
function debug(){
 if(running||!current())return
 if(current().lang!=='js')return pxToast('Step debugging supports ES5 JavaScript. Use Run for other files.')
 showOutput(true);startedAt=performance.now();log.replaceChildren()
 execute({...current(),lang:'debug',points:[...(points.get(current())||[])]}).catch(e=>{print(e.message,true);stop('Debug failed')})
}
editor.onMouseDown(e=>{
 if(e.target.type!==monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN||current().lang!=='js'||!e.target.position)return
 const rows=points.get(current())||new Set(),row=e.target.position.lineNumber
 if(rows.has(row))rows.delete(row);else rows.add(row)
 points.set(current(),rows)
 const s=editor.getModel()
 s.breaks=s.deltaDecorations(s.breaks||[],[...rows].map(n=>({range:new monaco.Range(n,1,n,1),options:{glyphMarginClassName:'breakpoint'}})))
})
function resume(cmd){
 running?.contentWindow?.postMessage(cmd,'*')
 $('#debugBar').hidden=true
 watchdog=setTimeout(()=>stop('Timed out'),15000)
}
$('#step').onclick=()=>resume('step')
$('#continue').onclick=()=>resume('continue')
function terminal(){
 showOutput(true);tab(false)
 $('#shell').hidden=false;$('#shell').focus()
}
const historyLines=[]
let index=0
$('#shell').onkeydown=e=>{
 const input=e.target
 if(e.key.startsWith('Arrow')&&['ArrowUp','ArrowDown'].includes(e.key)){
  e.preventDefault();index=Math.max(0,Math.min(historyLines.length,index+(e.key==='ArrowUp'?-1:1)));input.value=historyLines[index]||'';return
 }
 if(e.key==='Escape')input.hidden=true
 if(e.key!=='Enter'||!input.value.trim())return
 const line=input.value.trim(),[cmd,...args]=line.split(/\s+/),path=args.join(' ')
 historyLines.push(line);index=historyLines.length;input.value=''
 print('› '+line)
 const target=path?file(path):current()
 switch(cmd){
  case 'ls':print(paths().join('\n'));break
  case 'clear':log.replaceChildren();break
  case 'cat':print(target?.body??'File not found');break
  case 'open':case 'run':
   if(!target)return print('File not found',true)
   openFile(target.name);if(cmd==='run'&&!running)start();break
  case 'git':accountMenu();break
  case 'test':tests();break
  case 'tasks':guard(tasks)();break
  case 'exit':input.hidden=true;break
  default:print('Workspace commands · ls, cat [file], open <file>, run [file], git, test, tasks, clear, exit')
 }
}
extraCommands['Terminal · Workspace commands']=terminal
extraCommands['Debug JavaScript · ES5 · F5']=debug
window.addEventListener('keydown',e=>{
 if(e.key==='F5'){e.preventDefault();if(!$('#debugBar').hidden)resume('continue');else debug()}
 if(e.ctrlKey&&e.key==='`'){e.preventDefault();terminal()}
})
