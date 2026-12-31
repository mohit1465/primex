const $=selector=>document.querySelector(selector)
function icon(name){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>'}
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon))
const modes={html:'HTML',css:'CSS',js:'JavaScript',ts:'TypeScript',py:'Python',sql:'SQLite',lua:'Lua',json:'JSON',md:'Markdown',svg:'SVG',c:'C',cpp:'C++',cs:'C#',go:'Go',java:'Java',kt:'Kotlin',jsx:'JSX',php:'PHP',rb:'Ruby',rs:'Rust',sh:'Shell',swift:'Swift',xml:'XML',yaml:'YAML',scss:'SCSS',dart:'Dart',ps1:'PowerShell',r:'R',pl:'Perl',txt:'Plain text'}
const aceModes={js:'javascript',ts:'typescript',py:'python',md:'markdown',svg:'xml',cpp:'c_cpp',c:'c_cpp',cs:'csharp',go:'golang',kt:'kotlin',rb:'ruby',rs:'rust',ps1:'powershell',pl:'perl',txt:'text'}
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
const infer=name=>{const ext=name.split('.').pop().toLowerCase();return Object.hasOwn(modes,ext)?ext:({htm:'html',mjs:'js',yml:'yaml',h:'c'})[ext]||'txt'}
const model=JSON.parse(localStorage.getItem(storageKey)||'null')||{
 files:Object.entries(samples).map(([name,body])=>({name,body,lang:infer(name)})),
 active:'index.html',tabs:['index.html','style.css','app.js'],wrap:true,size:15,
 light:JSON.parse(localStorage.getItem('primex')||'{}').dark===false
}
const sessions=new Map()
const file=name=>model.files.find(item=>item.name===name)
const current=()=>file(model.active)
const editor=ace.edit('editor')
ace.config.set('basePath','editor')
editor.setOptions({fontSize:model.size,fontFamily:'Consolas, monospace',showPrintMargin:false,enableBasicAutocompletion:true,enableLiveAutocompletion:true,scrollPastEnd:.3,displayIndentGuides:true})
editor.renderer.setPadding(14)
editor.renderer.setScrollMargin(14,14)
new ResizeObserver(()=>editor.resize()).observe($('#editor'))
for(const [key,label] of Object.entries(modes))$('#language').add(new Option(label,key))
function theme(){
 document.body.classList.toggle('light',model.light)
 editor.setTheme('ace/theme/'+(model.light?'textmate':'tomorrow_night'))
 $('#theme').innerHTML=icon(model.light?'moon':'sun')
}
function persist(){
 try{localStorage.setItem(storageKey,JSON.stringify(model));$('#saveState').textContent='Saved locally'}
 catch{$('#saveState').textContent='Storage full';$('#details').textContent='Not saved · Download ZIP'}
}
let timer
function stats(){
 const pos=editor.getCursorPosition()
 $('#cursor').textContent='Ln '+(pos.row+1)+', Col '+(pos.column+1)
 $('#details').textContent=editor.session.getLength()+' lines · UTF-8'
}
function configure(session,f){
 session.setUseWorker(false)
 session.setMode('ace/mode/'+(aceModes[f.lang]||f.lang))
 session.setUseWrapMode(model.wrap);session.setTabSize(2)
}
function openFile(name){
 const f=file(name)
 model.active=name
 if(!model.tabs.includes(name))model.tabs.push(name)
 if(!sessions.has(f)){
  const s=ace.createEditSession(f.body)
  configure(s,f)
  s.on('change',()=>{
   f.body=s.getValue()
   $('#saveState').textContent='Saving…'
   clearTimeout(timer);timer=setTimeout(persist,240);stats()
  })
  s.selection.on('changeCursor',stats)
  sessions.set(f,s)
 }
 editor.setSession(sessions.get(f))
 $('#language').value=f.lang
 $('#wrap').setAttribute('aria-pressed',String(model.wrap))
 drawFiles();stats();persist()
}
function drawFiles(){
 const tree=$('#tree'),tabs=$('#tabs')
 tree.replaceChildren();tabs.replaceChildren()
 for(const f of model.files){
  const b=document.createElement('button')
  b.className='file'+(model.active===f.name?' active':'')
  b.style.setProperty('--tint',({html:'#ff9569',css:'#7bcaff',js:'#ffe37c',py:'#afabff',sql:'#7ae2be'})[f.lang]||'var(--accent)')
  b.innerHTML=icon(f.lang==='json'?'file-json':'file-code-2')+'<span></span>'
  b.querySelector('span').textContent=b.title=f.name
  b.onclick=()=>{openFile(f.name);document.body.classList.remove('drawer')}
  tree.append(b)
 }
 for(const name of model.tabs){
  const tab=document.createElement('div'),active=name===model.active
  tab.className='tab'+(active?' active':'')
  const b=document.createElement('button'),x=document.createElement('button')
  b.innerHTML=icon('file-code-2')+'<span></span>'
  b.querySelector('span').textContent=b.title=name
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
$('#language').onchange=e=>{current().lang=e.target.value;configure(editor.session,current());persist();drawFiles()}
$('#wrap').onclick=()=>{
 model.wrap=!model.wrap
 for(const s of sessions.values())s.setUseWrapMode(model.wrap)
 openFile(model.active)
}
for(const id of ['undo','redo'])$('#'+id).onclick=()=>editor[id]()
for(const id of ['larger','smaller'])$('#'+id).onclick=()=>{
 model.size=Math.max(11,Math.min(28,model.size+(id==='larger'?1:-1)))
 editor.setFontSize(model.size);persist()
}
$('#theme').onclick=()=>{model.light=!model.light;theme();persist()}
$('#find').onclick=()=>editor.execCommand('replace')
const mobile=()=>matchMedia('(max-width:820px)').matches
$('#sidebar').onclick=()=>{
 document.body.classList.remove(mobile()?'collapsed':'drawer')
 document.body.classList.toggle(mobile()?'drawer':'collapsed')
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('aside,#sidebar,dialog'))document.body.classList.remove('drawer')})
const modal=$('dialog'),field=$('dialog input')
function filePrompt(rename){
 $('dialog h2').textContent=rename?'Rename file':'New file'
 $('dialog .primary').textContent=rename?'Rename':'Create'
 $('dialog p').textContent=''
 field.value=rename?model.active:''
 modal.showModal();field.focus();field.select()
 $('form').onsubmit=e=>{
  e.preventDefault()
  const name=field.value.trim()
  if(!name||/[\\/:*?"<>|]/.test(name)||['.','..'].includes(name)||file(name)){
   $('dialog p').textContent='Choose a unique file name without path separators.';return
  }
  if(rename){
   const f=current()
   model.tabs=model.tabs.map(n=>n===f.name?name:n)
   f.name=name;f.lang=infer(name);configure(editor.session,f)
  }else model.files.push({name,lang:infer(name),body:''})
  modal.close();document.body.classList.remove('drawer');openFile(name);editor.focus()
 }
}
$('#close').onclick=()=>modal.close()
modal.onclick=e=>{if(e.target===modal&&!modal.getBoundingClientRect().containsPoint?.(e)){
 const r=modal.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()
}}
$('#add').onclick=()=>filePrompt(false)
$('#rename').onclick=()=>filePrompt(true)
$('#remove').onclick=()=>{
 if(!confirm('Delete '+model.active+' from this browser?'))return
 sessions.delete(current());model.files=model.files.filter(f=>f.name!==model.active)
 model.tabs=model.tabs.filter(t=>t!==model.active)
 if(!model.files.length)model.files.push({name:'untitled.js',lang:'js',body:''})
 openFile(model.tabs.at(-1)||model.files[0].name)
}
function download(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
$('#save').onclick=()=>download(new Blob([current().body]),model.active)
$('#archive').onclick=async()=>{
 const zip=new JSZip()
 for(const f of model.files)zip.file(f.name,f.body)
 download(await zip.generateAsync({type:'blob'}),'PrimeX-Code.zip')
}
$('#upload').onclick=()=>$('#import').click()
$('#import').onchange=async e=>{
 for(const source of e.target.files){
  if(source.size>1500000){alert('Choose a text file under 1.5 MB.');continue}
  let name=source.name
  while(file(name))name='copy-'+name
  model.files.push({name,lang:infer(name),body:await source.text()})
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
theme();openFile(model.active)
