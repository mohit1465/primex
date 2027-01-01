const github=(()=>{
 let token='',user='',repository='',branchName=''
 const encode=s=>s.split('/').map(encodeURIComponent).join('/')
 async function request(path,body,auth=token){
  const res=await fetch('https://api.github.com'+path,{method:body?'PUT':'GET',redirect:'error',cache:'no-store',headers:{Authorization:'Bearer '+auth,Accept:'application/vnd.github+json',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined})
  const value=await res.json()
  if(!res.ok)throw Object.assign(Error('GitHub '+res.status+' · '+value.message),{status:res.status})
  return value
 }
 const login=document.createElement('dialog')
 login.id='connect'
 login.innerHTML='<form><h2>Connect GitHub</h2><p>Use a fine-grained token for your selected repositories. Grant Contents read access for imports or read and write for commits.</p><a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">Create token on GitHub ↗</a><label>Access token<input type="password" autocomplete="off" required></label><p>Kept in memory until you disconnect or reload.</p><div class="row"><button type="button">Cancel</button><button class="primary">Connect</button></div></form>'
 document.body.append(login)
 const input=login.querySelector('input')
 login.onclose=()=>input.value=''
 login.querySelector('button').onclick=()=>login.close()
 login.querySelector('form').onsubmit=async e=>{
  e.preventDefault()
  const candidate=input.value.trim();input.value=''
  try{
   const profile=await request('/user',null,candidate)
   if(!login.open)return
   token=candidate;user=profile.login;login.close();await repositories()
  }catch(err){alert(err.message)}
 }
 async function repositories(page=1){
  const repos=await request('/user/repos?per_page=100&sort=updated&page='+page)
  const actions={}
  for(const r of repos)actions[r.full_name]=()=>{repository=r.full_name;branchName=r.default_branch;accountMenu()}
  if(repos.length===100)actions['Next page']=guard(()=>repositories(page+1))
  actions['Enter owner/repository']=guard(async()=>{
   const name=prompt('Owner/repository')
   if(!name||!/^[-.\w]+\/[-.\w]+$/.test(name))return
   const r=await request('/repos/'+encode(name));repository=r.full_name;branchName=r.default_branch;accountMenu()
  })
  choose('Repositories · @'+user,actions)
 }
 const base=()=>'/repos/'+encode(repository)
 async function branches(page=1){
  const refs=await request(base()+'/branches?per_page=100&page='+page)
  const actions=Object.fromEntries(refs.map(ref=>[ref.name,()=>{branchName=ref.name;accountMenu()}]))
  if(refs.length===100)actions['Next page']=guard(()=>branches(page+1))
  choose('Select branch',actions)
 }
 const read=p=>request(base()+'/contents'+(p?'/'+encode(p):'')+'?ref='+encodeURIComponent(branchName))
 async function browse(dir=''){
  const entries=await read(dir)
  const actions={}
  if(dir)actions['Parent folder']=guard(()=>browse(parentOf(dir).slice(0,-1)))
  for(const item of entries){
   if(item.type==='dir')actions[item.name+'/']=guard(()=>browse(item.path))
   if(item.type==='file')actions[item.name]=guard(async()=>{
    if(item.size>1000000)throw Error('Choose a text file smaller than 1 MB.')
    const data=await read(item.path)
    const body=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.from(data.content,'base64'))
    if(body.includes('\0'))throw Error('Choose a text file.')
    const name=prompt('Import as a new workspace file',item.path)
    if(!name)return
    validatePath(name)
    if(paths().some(p=>inside(p,name)||file(p)&&inside(name,p)))throw Error('Choose an unused file path.')
    await createOnDisk(name,false,body)
    model.files.push({name,body,lang:infer(name)});openFile(name)
   })
  }
  choose(repository+'/'+dir,actions)
 }
 async function commit(){
  const f=current(),body=f.body
  const path=prompt('Path in '+repository+' · '+branchName,f.name)
  if(!path)return
  validatePath(path)
  let previous
  try{previous=await read(path)}catch(e){if(e.status!==404)throw e}
  if(previous&&previous.type!=='file')throw Error('Choose a regular file.')
  const message=prompt('Commit message','Update '+path)?.trim()
  if(!message||!confirm('@'+user+' · '+repository+' · '+branchName+'\n'+(previous?'Replace ':'Create ')+path+' with '+f.name+'?\nOnly this file will be committed. Check for private information first.'))return
  const result=await request(base()+'/contents/'+encode(path),{message,branch:branchName,sha:previous?.sha,content:Buffer.from(body,'utf8').toString('base64')})
  alert('Committed '+result.commit.sha.slice(0,7)+' to '+repository+' · '+branchName)
 }
 return ()=>{
  const actions={}
  if(!token)actions['Connect GitHub']=()=>login.showModal()
  else{
   actions['Choose repository · @'+user]=guard(()=>repositories())
   if(repository){
    actions['Change branch · '+branchName]=guard(()=>branches())
    actions['Import file from '+repository]=guard(()=>browse())
    if(current())actions['Commit active file to '+repository+' · '+branchName]=guard(commit)
   }
   actions['Disconnect @'+user]=()=>{token=user=repository=branchName=''}
  }
  if(!project)actions['Browser Git · Local history']=guard(sourceControl)
  choose('Source control',actions)
 }
})()
function accountMenu(){github()}
extraCommands['GitHub · Connect, import or commit']=accountMenu
extraCommands['Save all to laptop']=guard(async()=>{
 if(!project?.handle)throw Error('Open a writable folder first.')
 for(const f of model.files)if(f.body!==baseline.get(f.name))await saveCurrent(f)
})
$('#rootName').onclick=()=>choose(project.name,{
 'New file':click('add'),'New folder':click('folder'),'Import files':click('upload'),
 'Save all':extraCommands['Save all to laptop'],
 'Reopen from disk':guard(async()=>{if(project.handle)await importRoot(project.name,walk(project.handle),project.handle);else $('#local').click()}),
 'Close folder':()=>{if(!dirty()||confirm('Discard unsaved changes?')){clearTimeout(timer);project=null;window.removeEventListener('pagehide',persist);location.reload()}}
})

// Extensions are bundled or declarative. Imported snippets never execute during installation.
const extensionSettings=JSON.parse(localStorage.getItem('primex-code-addons')||'{}')
const snippetPacks=JSON.parse(localStorage.getItem('primex-code-snippets')||'{}')
const addons={
 'Focus line':enabled=>editor.updateOptions({renderLineHighlight:enabled?'all':'line',renderLineHighlightOnlyWhenFocus:enabled}),
 'Indent guides':enabled=>editor.updateOptions({guides:{bracketPairs:enabled,highlightActiveBracketPair:enabled}}),
 'Visible whitespace':enabled=>editor.updateOptions({renderWhitespace:enabled?'all':'selection'}),
 'Sticky scope headers':enabled=>editor.updateOptions({stickyScroll:{enabled}}),
 'Rainbow brackets':enabled=>editor.updateOptions({bracketPairColorization:{enabled}}),
 'Column guides':enabled=>editor.updateOptions({rulers:enabled?[80,120]:[]})
}
function extensions(){
 const actions={}
 for(const [key,apply] of Object.entries(addons)){
  actions[(extensionSettings[key]?'Disable · ':'Enable · ')+key]=()=>{
   extensionSettings[key]=!extensionSettings[key];apply(extensionSettings[key])
   localStorage.setItem('primex-code-addons',JSON.stringify(extensionSettings));extensions()
  }
 }
 actions['Install snippet pack · JSON']=()=>{
  const picker=document.createElement('input');picker.type='file';picker.accept='.json,.code-snippets'
  picker.onchange=guard(async()=>{
   const input=picker.files[0]
   if(input.size>200000)throw Error('Snippet packs must be under 200 KB.')
   const entries=Object.entries(JSON.parse(await input.text())).map(([label,s])=>{
    const body=Array.isArray(s.body)?s.body.join('\n'):s.body
    if(typeof s.prefix!=='string'||typeof body!=='string')throw Error('Each snippet needs a prefix and a body.')
    return {label:s.prefix,detail:label,body,scope:String(s.scope||'')}
   })
   snippetPacks[input.name]=entries
   localStorage.setItem('primex-code-snippets',JSON.stringify(snippetPacks));extensions()
  });picker.click()
 }
 for(const name of Object.keys(snippetPacks))actions['Uninstall · '+name]=()=>{
  delete snippetPacks[name];localStorage.setItem('primex-code-snippets',JSON.stringify(snippetPacks));extensions()
 }
 choose('Extensions',actions)
}
monaco.languages.registerCompletionItemProvider('*',{provideCompletionItems(m,p){
 const word=m.getWordUntilPosition(p)
 return {suggestions:Object.values(snippetPacks).flat().filter(s=>!s.scope||s.scope.split(',').map(v=>v.trim()).includes(m.getLanguageId())).map(s=>({
  label:s.label,detail:s.detail,kind:monaco.languages.CompletionItemKind.Snippet,insertText:s.body,insertTextRules:monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,range:new monaco.Range(p.lineNumber,word.startColumn,p.lineNumber,p.column)
 }))}
}})
for(const [name,apply] of Object.entries(addons))apply(extensionSettings[name]??(extensionSettings[name]=['Rainbow brackets','Sticky scope headers'].includes(name)))
$('#extensions').onclick=extensions
extraCommands.Extensions=extensions


