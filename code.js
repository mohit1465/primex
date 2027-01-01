const $=selector=>document.querySelector(selector)
function icon(name){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>'}
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon))
const modes={html:'HTML',css:'CSS',js:'JavaScript',ts:'TypeScript',py:'Python',sql:'SQLite',lua:'Lua',json:'JSON',md:'Markdown',svg:'SVG',c:'C',cpp:'C++',cs:'C#',go:'Go',java:'Java',kt:'Kotlin',jsx:'JSX',php:'PHP',rb:'Ruby',rs:'Rust',sh:'Shell',swift:'Swift',xml:'XML',yaml:'YAML',scss:'SCSS',dart:'Dart',ps1:'PowerShell',r:'R',pl:'Perl',txt:'Plain text'}

const samples={
 'index.html':`<!doctype html>
<html lang="en">
<head>
  <title>Local time</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <main>
    <div class="dial"></div>
    <p>Local time</p>
    <h1 id="clock"></h1>
    <button>Switch format</button>
  </main>
  <script src="app.js"></script>
</body>
</html>`,
 'style.css':`body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: #121612;
  color: #f6f8ef;
  font-family: system-ui;
  text-align: center;
}
.dial {
  margin: auto;
  width: min(45vw, 30vh);
  aspect-ratio: 1;
  border-radius: 50%;
  background: repeating-conic-gradient(#d4fb51 0 3deg, transparent 3deg 8deg);
  mask: radial-gradient(transparent 42%, black 43%);
}
p { color: #b5bcae; margin: 22px 0 0; }
h1 { margin: 2px 0 18px; font-size: 10vw; }
button {
  border: none;
  padding: 12px 20px;
  border-radius: 40px;
  background: #d4fb51;
  cursor: pointer;
}`,
 'app.js':`let twelveHour = false;

function update() {
  document.querySelector('#clock').textContent =
    new Date().toLocaleTimeString('en-US', {
      hour12: twelveHour
    });
}

document.querySelector('button').onclick = () => {
  twelveHour = !twelveHour;
  update();
};
update();
setInterval(update, 1000);
console.log('Clock running');`,
 'hello.py':'for name in ["Earth", "Mars", "Venus"]:\n    print(f"Hello, {name}!")\n',
 'query.sql':"SELECT 'PrimeX' AS workspace, 6 * 7 AS answer;\n"
}
const storageKey='primex-code-1'
const infer=name=>{const ext=name.split('.').pop().toLowerCase();return Object.hasOwn(modes,ext)?ext:({htm:'html',mjs:'js',yml:'yaml',h:'c',cc:'cpp',cxx:'cpp',hpp:'cpp'})[ext]||'txt'}
const model=JSON.parse(localStorage.getItem(storageKey)||'null')||{
 files:Object.entries(samples).map(([name,body])=>({name,body,lang:infer(name)})),
 active:'index.html',tabs:['index.html','style.css','app.js'],wrap:true,size:15,
 light:JSON.parse(localStorage.getItem('primex')||'{}').dark===false
}
model.dirs??=[]
model.live??=true
const sessions=new Map(),states=new Map(),folded=new Set()
const file=name=>model.files.find(item=>item.name===name)
const current=()=>file(model.active)
const lang=f=>({js:'javascript',ts:'typescript',md:'markdown',py:'python',svg:'xml',cs:'csharp',kt:'kotlin',jsx:'javascript',rb:'ruby',rs:'rust',sh:'shell',ps1:'powershell',txt:'plaintext',pl:'perl'})[f.lang]||f.lang
const M=monaco.editor
M.defineTheme('graphite',{base:'vs-dark',inherit:true,rules:[],colors:{'editor.background':'#191B19','editor.lineHighlightBackground':'#232622','editorCursor.foreground':'#D4FB51','editorLineNumber.activeForeground':'#D4FB51'}})
const editor=M.create($('#editor'),{model:null,automaticLayout:true,fontSize:model.size,fontFamily:'Consolas,monospace',wordWrap:model.wrap?'on':'off',multiCursorModifier:'alt',padding:{top:14},minimap:{enabled:false},scrollBeyondLastLine:false,bracketPairColorization:{enabled:true},fixedOverflowWidgets:true})
for(const defaults of [monaco.languages.typescript.javascriptDefaults,monaco.languages.typescript.typescriptDefaults]){
 defaults.setEagerModelSync(true)
 defaults.setCompilerOptions({allowJs:true,allowNonTsExtensions:true,target:99,moduleResolution:2,module:99})
}
emmetMonaco.emmetHTML(monaco);emmetMonaco.emmetCSS(monaco)
new ResizeObserver(()=>editor.updateOptions({minimap:{enabled:model.map!==false&&$('#editor').clientWidth>620}})).observe($('#editor'))
function theme(){
 document.body.classList.toggle('light',model.light)
 M.setTheme(model.light?'vs':'graphite')
 $('#theme').innerHTML=icon(model.light?'moon':'sun')
}
function persist(){
 if(project)return diskStatus()
 try{localStorage.setItem(storageKey,JSON.stringify(model));$('#saveState').textContent='Saved locally'}
 catch{$('#saveState').textContent='Storage full · Export ZIP'}
}
let timer,liveTimer
function stats(){
 const pos=editor.getPosition()
 if(pos)$('#cursor').textContent='Ln '+pos.lineNumber+', Col '+pos.column
}
editor.onDidChangeCursorPosition(stats)
function session(f){
 if(!sessions.has(f)){
  const s=M.createModel(f.body,lang(f),monaco.Uri.file('/'+f.name))
  s.updateOptions({tabSize:2})
  s.onDidChangeContent(()=>{
   f.body=s.getValue()
   $('#saveState').textContent='Saving…'
   clearTimeout(timer);timer=setTimeout(persist,240)
   clearTimeout(liveTimer);liveTimer=setTimeout(()=>refresh(f),450)
  })
  sessions.set(f,s)
 }
 return sessions.get(f)
}
function openFile(name){
 document.body.classList.toggle('empty',!name)
 if(!name){
  model.active='';editor.setModel(null);$('#language').textContent='';$('#crumb').textContent='';$('#cursor').textContent=''
  drawFiles();persist();return
 }
 for(const d of folded)if(name.startsWith(d+"/"))folded.delete(d)
 if(editor.getModel())states.set(editor.getModel(),editor.saveViewState())
 model.active=name
 if(!model.tabs.includes(name))model.tabs.push(name)
 const s=session(current())
 editor.setModel(s);if(states.has(s))editor.restoreViewState(states.get(s))
 $('#language').innerHTML=modes[current().lang]+icon('down')
 $('#crumb').replaceChildren(...name.split('/').flatMap((p,i)=>i?[arrow(),p]:[p]))
 $('#crumb').title=name
 drawFiles();stats();persist()
}
function drawFiles(){
 const tree=$('#tree'),tabs=$('#tabs')
 tree.replaceChildren();tabs.replaceChildren()
 const roots=new Map()
 for(const path of [...model.dirs.map(d=>d+'/'),...model.files.map(f=>f.name)]){
  let level=roots
  for(const part of path.split('/').filter(Boolean)){
   if(!level.has(part))level.set(part,new Map())
   level=level.get(part)
  }
 }
 function render(nodes,prefix='',depth=0){
  for(const [part,children] of [...nodes].sort(([a],[b])=>Number(!!file(prefix+a))-Number(!!file(prefix+b))||a.localeCompare(b))){
   const path=prefix+part,f=file(path),b=document.createElement('button')
   b.className='file'+(path===model.active?' active':'')
   b.style.paddingLeft=8+depth*14+'px'
   b.style.setProperty('--tint',f?({html:'#ff9569',css:'#7bcaff',js:'#ffe37c',py:'#afabff',sql:'#7ae2be'})[f.lang]||'var(--accent)':'var(--muted)')
   b.innerHTML=(f?icon('file-code-2'):(icon(folded.has(path)?'right':'down'))+icon('folder-open'))+'<span></span>'
   b.querySelector('span').textContent=part;b.title=path;b.dataset.path=path
   b.onclick=()=>{
    if(f){openFile(path);document.body.classList.remove('drawer')}
    else{if(folded.has(path))folded.delete(path);else folded.add(path);drawFiles()}
   }
   b.oncontextmenu=e=>{e.preventDefault();treeMenu(path,f)}
   b.ondblclick=()=>inline(path,'rename')
   tree.append(b)
   if(!f&&!folded.has(path))render(children,path+'/',depth+1)
  }
 }
 render(roots)


 for(const name of model.tabs){
  const tab=document.createElement('div'),active=name===model.active
  tab.className='tab'+(active?' active':'')
  const b=document.createElement('button'),x=document.createElement('button')
  b.innerHTML=icon('file-code-2')+'<span></span>'
  b.querySelector('span').textContent=name.split("/").pop();b.title=name
  b.onclick=()=>openFile(name)
  x.innerHTML=icon('x');x.title='Close '+name;x.setAttribute('aria-label',x.title)
  x.disabled=model.tabs.length===1
  x.onclick=()=>{
   model.tabs=model.tabs.filter(t=>t!==name)
   openFile(active?model.tabs.at(-1):model.active)
  }
  tab.append(b,x);tabs.append(tab)
 }
 $('#tabs .active')?.scrollIntoView({block:'nearest',inline:'nearest'})
}
const mobile=()=>matchMedia('(max-width:820px)').matches
$('#sidebar').onclick=()=>{
 document.body.classList.remove(mobile()?'collapsed':'drawer')
 document.body.classList.toggle(mobile()?'drawer':'collapsed')
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('aside,#sidebar,dialog'))document.body.classList.remove('drawer')})
$('#remove').onclick=()=>guard(()=>removePath(model.active))()
function download(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
$('#save').onclick=()=>download(new Blob([current().body]),model.active)
$('#archive').onclick=async()=>{
 const zip=new JSZip()
 for(const d of model.dirs)zip.folder(d);for(const f of model.files)zip.file(f.name,f.body)
 download(await zip.generateAsync({type:'blob'}),'PrimeX-Code.zip')
}
$('#upload').onclick=()=>$('#import').click()
$('#import').onchange=async e=>{
 for(const source of e.target.files){
  if(source.size>1500000){pxToast('Choose a text file under 1.5 MB.');continue}
  let name=source.name
  while(paths().some(p=>inside(p,name)))name='copy-'+name
  let body;try{body=new TextDecoder('utf-8',{fatal:true}).decode(await source.arrayBuffer());if(body.includes('\0'))throw Error('Choose UTF-8 text files.');await createOnDisk(name,false,body)}catch(err){pxToast(err.message);continue}
  model.files.push({name,lang:infer(name),body})
  openFile(name)
 }
 e.target.value='';document.body.classList.remove('drawer')
}
$('#maximize').onclick=()=>$('#desk').classList.toggle('expanded')
const splitter=$('#split')
function resize(value){document.body.style.setProperty('--pane',Math.min(72,Math.max(22,value))+'%')}
splitter.onpointerdown=e=>splitter.setPointerCapture(e.pointerId)
splitter.onpointermove=e=>{
 if(!splitter.hasPointerCapture(e.pointerId))return
 const r=$('#desk').getBoundingClientRect()
 resize(100*(splitter.offsetWidth>splitter.offsetHeight?(r.bottom-e.clientY)/r.height:(r.right-e.clientX)/r.width))
}
splitter.onkeydown=e=>{
 if(e.key.startsWith('Arrow')){e.preventDefault();resize(parseFloat(getComputedStyle(document.body).getPropertyValue('--pane'))+(['ArrowLeft','ArrowUp'].includes(e.key)?4:-4))}
}
window.addEventListener('pagehide',persist)
