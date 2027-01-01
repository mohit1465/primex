const github=(()=>{
 let token='',user='',repository='',branchName=''
 const encode=s=>s.split('/').map(encodeURIComponent).join('/')
 async function request(path,body,auth=token,method=body?"PUT":"GET"){
  const res=await fetch('https://api.github.com'+path,{method,redirect:'error',cache:'no-store',headers:{Authorization:'Bearer '+auth,Accept:'application/vnd.github+json',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined})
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
   token=candidate;user=profile.login;login.close();$('#github').setAttribute('aria-pressed','true');await repositories()
  }catch(err){pxToast(err.message)}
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
 async function review(){
  const auth=token,repo=repository,ref=branchName,api=base(),who=user
  const call=(path,body,method)=>{
   if(auth!==token||repository!==repo||branchName!==ref)throw Error('GitHub selection changed. Review again.')
   return request(api+path,body,auth,method)
  }
  const head=await call('/commits/'+encodeURIComponent(ref))
  const tree=await call('/git/trees/'+head.commit.tree.sha+'?recursive=1')
  if(tree.truncated)throw Error('Repository is too large for full review. Use Commit active file.')
  const entries=new Map(tree.tree.map(item=>[item.path,item]))
  const changes=[]
  for(const {name:path,body} of model.files){
   const old=entries.get(path)
   if(old&&!['100644','100755'].includes(old.mode))continue
   if(old&&(await git.hashBlob({object:Buffer.from(body)})).oid===old.sha)continue
   changes.push({path,body,old})
  }
  const box=document.createElement('dialog')
  box.id='review'
  box.innerHTML='<form><div class="reviewTop"><h2>Review changes</h2><button type="button" aria-label="Close">'+icon('x')+'</button></div><p class="target"></p><p class="summary"></p><div class="changes"></div><input required maxlength="180" placeholder="Commit message" aria-label="Commit message"><p role="status"></p><button class="primary" disabled>Commit selection</button></form>'
  document.body.append(box)
  const find=s=>box.querySelector(s),send=find('.primary'),message=find('input'),status=find('[role=status]')
  find('.target').textContent='@'+who+'  ·  '+repo+'  /  '+ref
  find('.summary').textContent=changes.length?changes.length+' changed · Select files to publish. Missing files won’t be deleted.':'No new or modified files.'
  const selected=new Set()
  let busy=false
  function update(){
   send.textContent='Commit '+selected.size+(selected.size===1?' file':' files')
   send.disabled=!selected.size||!message.value.trim()||busy
  }
  for(const item of changes){
   const row=document.createElement('div'),label=document.createElement('label'),check=document.createElement('input'),btn=document.createElement('button')
   check.type='checkbox'
   check.onchange=()=>{if(check.checked)selected.add(item);else selected.delete(item);update()}
   label.append(check,item.path)
   btn.type='button';btn.textContent=item.old?'Diff':'New'
   btn.title='Review '+item.path
   btn.onclick=guard(async()=>{
    const original=item.old?await call('/git/blobs/'+item.old.sha):null
    if(original&&original.encoding!=='base64')throw Error('Cannot display this blob.')
    const text=original?new TextDecoder('utf-8',{fatal:true}).decode(Buffer.from(original.content,'base64')):''
    const view=document.createElement('dialog')
    view.className='reviewDiff'
    view.innerHTML='<div class="reviewTop"><strong></strong><button aria-label="Close diff">'+icon('x')+'</button></div><div class="compareArea"></div>'
    view.querySelector('strong').textContent=item.path+' · GitHub → Workspace'
    document.body.append(view);view.showModal()
    const diff=M.createDiffEditor(view.querySelector('.compareArea'),{automaticLayout:true,readOnly:true,renderSideBySide:innerWidth>700})
    const left=M.createModel(text),right=M.createModel(item.body)
    diff.setModel({original:left,modified:right})
    view.querySelector('button').onclick=()=>view.close()
    view.onclose=()=>{diff.dispose();left.dispose();right.dispose();view.remove()}
   })
   row.append(label,btn);find('.changes').append(row)
  }
  message.oninput=update
  find('.reviewTop button').onclick=()=>{if(!busy)box.close()}
  box.oncancel=e=>{if(busy)e.preventDefault()}
  box.onclose=()=>box.remove()
  find('form').onsubmit=async e=>{
   e.preventDefault()
   if(busy||send.disabled)return
   const files=[...selected],title=message.value.trim()
   if(!confirm('Commit to '+repo+' · '+ref+' as @'+who+'?\n'+files.map(f=>f.path).join('\n')+'\nCheck for private information before publishing.'))return
   busy=true;update()
   for(const el of box.querySelectorAll('input'))el.disabled=true
   status.textContent='Checking branch…'
   try{
    const latest=await call('/git/ref/heads/'+encode(ref))
    if(latest.object.sha!==head.sha)throw Error('Branch changed. Close and review again.')
    const updates=files.map(({path,body,old})=>{
     validatePath(path)
     if(file(path)?.body!==body)throw Error(path+' changed. Close and review again.')
     return {path,content:body,type:'blob',mode:old?.mode||'100644'}
    })
    status.textContent='Creating commit…'
    const next=await call('/git/trees',{base_tree:head.commit.tree.sha,tree:updates},'POST')
    const created=await call('/git/commits',{message:title,tree:next.sha,parents:[head.sha]},'POST')
    await call('/git/refs/heads/'+encode(ref),{sha:created.sha,force:false},'PATCH')
    box.close()
    pxToast('Committed '+created.sha.slice(0,7)+' to '+repo+' · '+ref)
   }catch(err){
    status.textContent=err.message+' Check GitHub before retrying.'
   }finally{busy=false}
  }
  box.showModal()
 }
 async function history(){
  const path=current()?.name
  if(!path)return
  const list=await request(base()+'/commits?sha='+encodeURIComponent(branchName)+'&path='+encodeURIComponent(path)+'&per_page=25')
  if(!list.length)throw Error('No commits found for '+path)
  choose('Compare '+path+' with…',Object.fromEntries(list.map(c=>[c.sha.slice(0,7)+' · '+c.commit.message.split('\n')[0],guard(async()=>{
   const data=await request(base()+'/contents/'+encode(path)+'?ref='+c.sha)
   if(data.encoding!=='base64')throw Error('File too large for comparison.')
   openFile(path)
   await compare(new TextDecoder().decode(Buffer.from(data.content,'base64')))
  })])))
 }
 async function createBranch(){
  const ref=prompt('New branch in '+repository+' from '+branchName)?.trim()
  if(!ref)return
  const api=base(),auth=token,from=branchName
  const head=await request(api+'/git/ref/heads/'+encode(from))
  if(token!==auth||base()!==api||from!==branchName||!confirm('Create '+ref+' in '+repository+' from '+from+'?'))return
  await request(api+'/git/refs',{ref:'refs/heads/'+ref,sha:head.object.sha},auth,'POST')
  if(token===auth&&base()===api){branchName=ref;accountMenu()}
 }


 async function commit(){
  const f=current(),body=f.body,api=base(),from=branchName,account=token
  const path=prompt('Path in '+repository+' · '+branchName,f.name)
  if(!path)return
  validatePath(path)
  let previous
  try{previous=await read(path)}catch(e){if(e.status!==404)throw e}
  if(account!==token||api!==base()||branchName!==from)throw Error('GitHub selection changed. Try again.')
  if(previous&&previous.type!=='file')throw Error('Choose a regular file.')
  const message=prompt('Commit message','Update '+path)?.trim()
  if(!message||!confirm('@'+user+' · '+repository+' · '+branchName+'\n'+(previous?'Replace ':'Create ')+path+' with '+f.name+'?\nOnly this file will be committed. Check for private information first.'))return
  const result=await request(base()+'/contents/'+encode(path),{message,branch:branchName,sha:previous?.sha,content:Buffer.from(body,'utf8').toString('base64')})
  pxToast('Committed '+result.commit.sha.slice(0,7)+' to '+repository+' · '+branchName)
 }
 return ()=>{
  const actions={}
  if(!token)actions['Connect GitHub']=()=>login.showModal()
  else{
   actions['Choose repository · @'+user]=guard(()=>repositories())
   if(repository){
    actions['Review & commit files · '+repository+' / '+branchName]=guard(review)
    if(current())actions['Compare file with GitHub history']=guard(history)
    actions['Create branch']=guard(createBranch)
    actions['Change branch · '+branchName]=guard(()=>branches())
    actions['Import file from '+repository]=guard(()=>browse())
    if(current())actions['Commit active file to '+repository+' · '+branchName]=guard(commit)
   }
   actions['Disconnect @'+user]=()=>{token=user=repository=branchName='';$('#github').removeAttribute('aria-pressed')}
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



$('#github').onclick=accountMenu
function searchWorkspace(){
 choose('Find text across files',{})
 let timer
 query.oninput=()=>{
  clearTimeout(timer)
  items.replaceChildren()
  const term=query.value.toLowerCase()
  if(!term)return
  timer=setTimeout(()=>{
   if(!menu.open||query.placeholder!=='Find text across files')return
   for(const f of model.files){
    const lines=f.body.split(/\r?\n/)
    for(let i=0;i<lines.length;i++){
     const line=lines[i],pos=line.toLowerCase().indexOf(term)
     if(pos<0)continue
     const b=document.createElement('button')
     b.textContent=f.name+' · '+(i+1)+'   '+line.slice(Math.max(0,pos-18),pos+55).trim()
     b.onclick=()=>{
      menu.close();openFile(f.name)
      document.body.classList.remove('drawer')
      $('#desk').classList.remove('expanded')
      editor.setSelection(new monaco.Range(i+1,pos+1,i+1,pos+1+term.length))
      editor.revealLineInCenter(i+1);editor.focus()
     }
     items.append(b)
     if(items.childElementCount>=150)return
    }
   }
   if(!items.childElementCount)items.textContent='No matches'
  },140)
 }
}
extraCommands['Find across files · Ctrl Shift F']=searchWorkspace
extraCommands['Compare current file with saved disk version']=()=>{
 if(!project?.handle||!current())return pxToast('Open a laptop folder and choose a file first.')
 compare(baseline.get(model.active)??'')
}
extraCommands['Copy file path']=guard(async()=>{if(current())await navigator.clipboard.writeText(model.active)})
extraCommands['Close other tabs']=()=>{if(current()){model.tabs=[model.active];drawFiles();persist()}}
window.addEventListener('keydown',e=>{
 if(!(e.metaKey||e.ctrlKey)||!e.shiftKey||document.querySelector('dialog[open]'))return
 if(e.code==='KeyF'){e.preventDefault();e.stopImmediatePropagation();searchWorkspace()}
},true)


extraCommands['Insert color or gradient · Color picker']=()=>{
 if(!editor.getModel())return
 const range=editor.getSelection(),doc=editor.getModel()
 const selected=doc.getValueInRange(range)
 primePicker({color:/^#[0-9a-f]{6}$/i.test(selected)?selected:'#d4fb51',gradients:true,label:'Insert CSS'},p=>{
  if(doc===editor.getModel()){editor.focus();editor.executeEdits('paint',[{range,text:p.css}]);editor.pushUndoStop()}
 })
}
