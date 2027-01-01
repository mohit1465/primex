const log=$('#log'),web=$('#web'),run=$('#run')
let running,watchdog,startedAt,previewId
const webTypes=['html','css','md','svg']
const executable=['js','ts','py','sql','lua','json']
function tab(preview){
 if(preview)$('#shell').hidden=true;web.hidden=!preview;log.hidden=preview
 $('#preview').classList.toggle('active',preview)
 $('#consoleTab').classList.toggle('active',!preview)
}
$('#preview').onclick=()=>tab(true)
$('#consoleTab').onclick=()=>tab(false)
$('#copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(log.innerText);$('#runtime').textContent='Console copied'}
 catch{$('#runtime').textContent='Clipboard unavailable'}
}
$('#clear').onclick=()=>log.replaceChildren()
function print(text,error=false){
 if(log.childElementCount>=1000)return
 const line=document.createElement('div')
 line.textContent=String(text).slice(0,64000)
 if(error)line.className='err'
 log.append(line);log.scrollTop=log.scrollHeight
}
function stop(label='Stopped'){
 clearTimeout(watchdog)
 $('#debugBar').hidden=true;finishTest(label);running?.remove();running=null
 run.innerHTML=icon('play')+'Run';run.classList.remove('running')
 $('#runtime').textContent=label
 $('#timing').textContent=Math.round(performance.now()-startedAt)+' ms'
}
function resolvePage(f){
 if(f.lang==='md')return '<style>body{font:16px/1.6 system-ui;padding:20px;overflow-wrap:anywhere}pre{white-space:pre-wrap}</style>'+marked.parse(f.body)
 if(f.lang==='svg')return f.body
 const html=f.lang==='html'?f:file(relative(f.name,'index.html'))||file('index.html')||model.files.find(x=>x.lang==='html')
 const doc=new DOMParser().parseFromString(html?.body||'<main>CSS preview</main>','text/html')
 let linked=false
 for(const el of doc.querySelectorAll('link[href],script[src]')){
  const item=file(relative(html.name,el.getAttribute("src")||el.getAttribute("href")))
  if(!item)continue
  const tag=doc.createElement(el.tagName==='LINK'?'style':'script')
  tag.textContent=item.body
  el.replaceWith(tag)
  if(item.name===f.name)linked=true
 }
 if(f.lang==='css'&&!linked){
  const tag=doc.createElement('style');tag.textContent=f.body;doc.head.append(tag)
 }
 return '<!doctype html>'+doc.documentElement.outerHTML
}
function preview(f){
 previewId=crypto.randomUUID()
 const bridge=`<script>
 const out=(text,error)=>parent.postMessage({id:"${previewId}",text,error},'*')
 for(const k of ['log','info','error','warn','table'])console[k]=(...items)=>out(items.map(v=>typeof v==='string'?v:JSON.stringify(v)).join(' '),k==='error')
 onerror=m=>out(m,true)
 onunhandledrejection=e=>out(String(e.reason),true)
 <\/script>`
 web.srcdoc='<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; base-uri \'none\'; form-action \'none\'">'+bridge+resolvePage(f)
 tab(true);stop('Preview updated')
}
// Runs in a worker created inside an opaque, sandboxed document.
async function program({data:{lang,body,lib,wasm,files}}){
 const send=(text,error=false)=>postMessage({text:String(text),error})
 const format=v=>typeof v==='string'?v:typeof v==='bigint'?String(v):JSON.stringify(v,null,2)??String(v)
 for(const key of ['log','info','warn','error','table','debug'])console[key]=(...args)=>send(args.map(format).join(' '),key==='error')
 try{
  if(lib)importScripts(URL.createObjectURL(new Blob([lib],{type:'text/javascript'})))
   if(lang==='debug'){
   const vm=new JSInterpreter(body,(vm,scope)=>{
    const output=vm.nativeToPseudo({log:(...args)=>send(args.join(' '))})
    vm.setProperty(scope,'console',output)
   })
   const stack=vm.stateStack
   const skip=new Set(Object.getOwnPropertyNames(stack[0].scope.object.properties).filter(key=>!body.includes(key)||['console','undefined','NaN','Infinity'].includes(key)))
   const line=node=>body.slice(0,node.start).split('\n').length
   let steps=0
   function advance(step){
    try{
     while(vm.step()){
      if(++steps>500000)throw Error('Debug step limit reached')
      const state=stack.at(-1),node=state.node
      if(node.start==null||state.done_||!['ExpressionStatement','ReturnStatement','VariableDeclaration','IfStatement','ThrowStatement','ForStatement','WhileStatement'].includes(node.type))continue
      const row=line(node)
      if(!step&&!files.includes(row))continue
      const vars=[]
      for(let scope=state.scope;scope;scope=scope.parentScope){
       for(const key of Object.getOwnPropertyNames(scope.object.properties)){
        if(skip.has(key)||key==='arguments')continue
        const value=scope.object.properties[key]
        vars.push(key+' = '+(value?.class?'['+value.class+']':String(value)))
       }
      }
      const calls=stack.filter(s=>s.node.type==='CallExpression').map(s=>'line '+line(s.node))
      postMessage({paused:row,text:'Paused at line '+row+' · Stack: '+['main',...calls].join(' → ')+'\n'+vars.slice(0,50).join('\n')})
      return
     }
     postMessage({done:true})
    }catch(e){postMessage({error:true,text:String(e),done:true})}
   }
   self.onmessage=e=>advance(e.data==='step')
   advance(!files.length);return
  }


  if(lang==='ts'){
   const result=ts.transpileModule(body,{compilerOptions:{target:ts.ScriptTarget.ES2022},reportDiagnostics:true})
   if(result.diagnostics.length)throw Error(result.diagnostics[0].messageText)
   body=result.outputText
  }
  if(['ts','js'].includes(lang)){
   const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor
   console.assert=(pass,message)=>{if(!pass)throw Error(message||'Assertion failed')}
   const value=await new AsyncFunction(body)()
   if(value!==undefined)send(format(value))
  }
  if(lang==='py'){
   const indexURL='https://cdn.jsdelivr.net/pyodide/v0.27.7/full/'
   importScripts(indexURL+'pyodide.js')
   const py=await loadPyodide({indexURL,stdout:send,stderr:t=>send(t,true)})
   for(const f of files){if(f.name.includes('/'))py.FS.mkdirTree(f.name.slice(0,f.name.lastIndexOf('/')));py.FS.writeFile(f.name,f.body)}
   const result=await py.runPythonAsync(body)
   if(result!==undefined)send(result)
  }
  if(lang==='sql'){
   const SQL=await initSqlJs({wasmBinary:wasm}),db=new SQL.Database()
   for(const result of db.exec(body)){
    send(result.columns.join('  |  '));send('─'.repeat(25))
    for(const row of result.values)send(row.map(v=>v??'NULL').join('  |  '))
    send('('+result.values.length+' rows)')
   }
   db.close()
  }
  if(lang==='lua'){
   const {lua,lauxlib,lualib,to_luastring,to_jsstring}=fengari
   const L=lauxlib.luaL_newstate()
   lualib.luaL_openlibs(L)
   if(lauxlib.luaL_dostring(L,to_luastring(body))!==lua.LUA_OK)throw Error(to_jsstring(lua.lua_tostring(L,-1)))
  }
  if(lang==='json')send(format(JSON.parse(body)))
  postMessage({done:true})
 }catch(e){postMessage({error:true,text:String(e),done:true})}
}
async function execute(f){
 tab(false)
 const frame=document.createElement('iframe')
 frame.hidden=true;frame.sandbox='allow-scripts'
 running=frame
 run.innerHTML=icon('square')+'Stop';run.classList.add('running')
 const slow=f.lang==='py'
 $('#runtime').textContent=slow?'Loading Python…':'Running…'
 watchdog=setTimeout(()=>stop('Timed out'),slow?90000:15000)
 const libraries={debug:'interpreter.js',ts:'ts.js',sql:'sql-wasm.js',lua:'lua.js'}
 const lib=libraries[f.lang]?await (await fetch('editor/'+libraries[f.lang])).text():''
 const wasm=f.lang==='sql'?await (await fetch('editor/sql-wasm.wasm')).arrayBuffer():null
 if(running!==frame)return
 const allowed=slow?' https://cdn.jsdelivr.net/pyodide/v0.27.7/full/':''
 frame.srcdoc=`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:${allowed}; worker-src blob:; connect-src ${allowed||"'none'"}"><script>
 onmessage=e=>{
  if(e.source!==parent)return
  const worker=new Worker(URL.createObjectURL(new Blob([e.data.program],{type:'text/javascript'})))
  worker.onmessage=m=>parent.postMessage(m.data,'*')
  worker.onerror=err=>parent.postMessage({done:true,error:true,text:err.message},'*')
  worker.postMessage(e.data);onmessage=cmd=>{if(cmd.source===parent)worker.postMessage(cmd.data)}
 }
 <\/script>`
 frame.onload=()=>frame.contentWindow.postMessage({program:'self.onmessage='+program.toString(),lang:f.lang,body:f.body,lib,wasm,files:slow?model.files:f.points||[]},'*')
 document.body.append(frame)
}
window.addEventListener('message',e=>{
 const m=e.data
 if(!m||typeof m!=='object')return
 if(e.source===web.contentWindow&&m.id===previewId){
  if(typeof m.text==='string')print(m.text,m.error)
  if(m.error)$('#runtime').textContent='Preview error · See console'
 }else if(running&&e.source===running.contentWindow){
  if(typeof m.text==='string')print(m.text,m.error)
  if(m.paused){clearTimeout(watchdog);$('#debugBar').hidden=false;editor.revealLineInCenter(m.paused);$('#runtime').textContent='Paused · '+m.paused}
  if(m.done){
   if(!log.childElementCount)print('Completed without printed output.')
   stop(m.error?'Run failed':'Completed')
  }
 }
})
async function start(){
 if(!current())return
 showOutput(true)
 if(running){stop();return}
 persist();startedAt=performance.now();log.replaceChildren();previewId=null
 const f={...current()}
 try{
  const linked=f.lang==='js'&&model.files.find(x=>x.lang==='html'&&Array.from(new DOMParser().parseFromString(x.body,'text/html').querySelectorAll('script[src]')).some(t=>relative(x.name,t.getAttribute("src"))===f.name))
  if(linked||webTypes.includes(f.lang))preview(linked||f)
  else if(remote[f.lang])await compile(f)
  else if(executable.includes(f.lang))await execute(f)
  else{tab(false);print(modes[f.lang]+' has editing support only. Download this file to run it with your own toolchain.');stop('Editor only')}
 }catch(e){tab(false);print(e.message,true);stop('Run failed')}
}
run.onclick=start
document.addEventListener('keydown',e=>{
 if(!e.ctrlKey&&!e.metaKey)return
 if(e.key==='Enter'){e.preventDefault();start()}
 if(e.key.toLowerCase()==='s'){e.preventDefault();persist()}
},true)
if(model.active==='index.html'&&model.files.every(f=>samples[f.name]===f.body))start()
else{tab(false);print('Run the active file to see output here.')}


