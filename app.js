const $ = s => document.querySelector(s)
const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>'
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon))
const state=JSON.parse(localStorage.getItem('primex') || '{"links":[],"stars":[],"recent":[]}')
const save=()=>localStorage.setItem('primex',JSON.stringify(state))
const dialog=$('dialog'), panel=$('#body'), search=$('header input'), filter=$('.bar select')
let view='Dashboard'
const now=new Date(), hour=now.getHours()
$('#date').innerHTML=icon('calendar-days')+now.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'})
$('h1').textContent='Good '+(hour<12?'morning':hour<18?'afternoon':'evening')+', Mohit!'
const tools=[
 ['notebook-pen','Quick Notes','Capture ideas and save notes instantly.','Productivity','#eee8ff','#7341dc',notes],
 ['braces','JSON Formatter','Format and validate JSON data.','Developer','#e4f0ff','#2464db',json],
 ['palette','Color Picker','Pick colors and copy HEX or RGB values.','Design','#ffe5f0','#cb2871',color],
 ['timer','Focus Timer','Stay focused with timed work sessions.','Productivity','#ffebdc','#d64a0a',timer],
 ['type','Word Counter','Count words, characters and reading time.','Writing','#dff7ef','#087d65',count],
 ['calculator','Calculator','Run quick everyday calculations.','Utilities','#fff3ce','#a46700',calc]
].map(([id,name,desc,category,bg,tone,run])=>({id,name,desc,category,bg,tone,run}))
function show(name,html){
 $('#title').textContent=name
 panel.innerHTML=html
 dialog.showModal()
}
$('.close').onclick=()=>dialog.close()
function render(){
 document.body.classList.toggle('dark',!!state.dark)
 $('#theme').innerHTML=icon(state.dark?'sun':'moon')
 const grid=$('#cards')
 grid.classList.toggle('rows',!!state.rows)
 document.querySelectorAll('.switch button').forEach((b,i)=>{
   b.classList.toggle('active',i===Number(!!state.rows))
   b.onclick=()=>{state.rows=!!i;save();render()}
 })
 let all=[...tools,...state.links]
 if(view==='Recent') all=state.recent.map(id=>all.find(t=>t.id===id)).filter(Boolean)
 const matches=all.filter(t=>(view!=='Favorites'||state.stars.includes(t.id))&&
 (!filter.selectedIndex||filter.value===t.category)&&
 [t.name,t.desc,t.category].join(' ').toLowerCase().includes(search.value.toLowerCase().trim()))
 $('main h2').textContent=view==='Dashboard'?'All tools':view
 $('small').textContent=matches.length
 grid.textContent=matches.length?'':search.value||filter.selectedIndex?'No matching tools.':view==='Favorites'?'Star a tool to see it here.':'Open a tool to see it here.'
 for(const t of matches){
  const card=document.createElement('article'), starred=state.stars.includes(t.id)
  card.innerHTML='<div class="tile">'+icon(t.url?'link-2':t.id)+'</div><div class="actions">'+
   (t.url?'<button aria-label="Remove shortcut">'+icon('trash-2')+'</button>':'')+
   '<button class="star '+(starred?'starred':'')+'">'+icon('star')+'</button></div><button class="open"></button><p></p><footer><span></span>'+icon('arrow-up-right')+'</footer>'
  card.style.setProperty('--color',t.bg||'#eee8ff')
  card.style.setProperty('--tone',t.tone||'#7341dc')
  const get=s=>card.querySelector(s)
  get('.open').textContent=t.name
  get('p').textContent=t.desc
  get('p').style.overflowWrap='anywhere'
  get('footer span').textContent=t.category
  get('.star').setAttribute('aria-label',(starred?'Unfavorite ':'Favorite ')+t.name)
  get('.star').onclick=()=>{
    state.stars=starred?state.stars.filter(id=>id!==t.id):[...state.stars,t.id]
    save();render()
    grid.children[matches.indexOf(t)]?.querySelector('.star').focus()
  }
  if(t.url)get('.actions button').onclick=()=>{
   if(!confirm('Remove '+t.name+' from this dashboard?'))return
   state.links=state.links.filter(l=>l.id!==t.id)
   for(const key of ['stars','recent'])state[key]=state[key].filter(id=>id!==t.id)
   save();render()
  }
  get('.open').onclick=()=>{
   state.recent=[t.id,...state.recent.filter(id=>id!==t.id)]
   save()
   if(t.url)window.open(t.url,'_blank','noopener,noreferrer')
   else t.run(t.name)
   if(view==='Recent')render()
  }
  grid.append(card)
 }
}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{
 $('nav .active').classList.remove('active');b.classList.add('active')
 view=b.dataset.view;filter.selectedIndex=0;search.value='';render()
})
search.oninput=filter.onchange=render
document.onkeydown=e=>{
 if(!dialog.open&&e.key==='/'&&e.target!==search){e.preventDefault();search.focus()}
}
$('#theme').onclick=()=>{state.dark=!state.dark;save();render()}
$('#add').onclick=()=>{
 show('Add tool','<form>Tool name<input required maxlength="45" placeholder="My tool">Website URL<input required type="url" placeholder="https://example.com">Category<select>'+filter.innerHTML+'</select><button class="primary">Save tool</button></form>')
 const form=$('form'),[name,url,category]=form.elements
 category.remove(0);category.value='Other'
 name.focus()
 form.onsubmit=e=>{
  e.preventDefault()
  if(!name.value.trim()||!/^https?:\/\//i.test(url.value))return alert('Enter a name and an HTTP or HTTPS URL.')
  state.links.push({id:crypto.randomUUID(),name:name.value.trim(),url:url.value,desc:new URL(url.value).hostname,category:category.value})
  save();dialog.close();$('nav button').click()
 }
}
function editor(name){
 show(name,'<textarea aria-label="Text" placeholder="Start typing..."></textarea><output></output>')
 $('textarea').focus()
 return $('textarea')
}
function notes(name){
 const area=editor(name)
 area.value=state.note||''
 $('output').textContent='Notes save automatically in this browser.'
 area.oninput=()=>{state.note=area.value;save()}
}
function count(name){
 const area=editor(name)
 area.oninput=()=>{
  const words=(area.value.match(/\S+/g)||[]).length
  $('output').textContent=words+' words · '+Array.from(area.value).length+' characters · '+Math.ceil(words/220)+' min read'
 }
 area.oninput()
}
function json(name){
 const area=editor(name)
 panel.insertAdjacentHTML('beforeend','<button class="primary">Format JSON</button>')
 $('#body button').onclick=()=>{
  try{area.value=JSON.stringify(JSON.parse(area.value),null,2);$('output').textContent='Valid JSON'}
  catch(e){$('output').textContent=e.message}
 }
}
function color(name){
 show(name,'<input type="color" value="#ef6023" aria-label="Color"><button></button><button></button><output>Click a value to copy it.</output>')
 const picker=$('#body input')
 picker.oninput=()=>{
  const v=picker.value
  panel.querySelectorAll('button').forEach((b,i)=>{
   b.textContent=i?'rgb('+v.slice(1).match(/../g).map(x=>parseInt(x,16)).join(', ')+')':v.toUpperCase()
   b.onclick=async()=>{await navigator.clipboard.writeText(b.textContent);$('output').textContent='Copied '+b.textContent}
  })
 }
 picker.oninput()
}
let end=0,remaining=1500
function timer(name){
 show(name,'<output style="font-size:48px"></output><button class="primary"></button><button>Reset</button>')
 const [toggle,reset]=panel.querySelectorAll('button')
 function tick(){
  if(end)remaining=Math.max(0,Math.ceil((end-Date.now())/1000))
  if(!remaining)end=0
  $('output').textContent=remaining?Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0'):'Time’s up!'
  toggle.textContent=end?'Pause':remaining===1500?'Start':remaining?'Resume':'Restart'
 }
 toggle.onclick=()=>{end=end?0:Date.now()+(remaining||1500)*1000;tick()}
 reset.onclick=()=>{end=0;remaining=1500;tick()}
 tick()
 const interval=setInterval(tick,250)
 dialog.addEventListener('close',()=>clearInterval(interval),{once:true})
}
function calc(name){
 show(name,'<form><input type="number" step="any" required aria-label="First number"><select aria-label="Operation"><option>+</option><option>−</option><option>×</option><option>÷</option></select><input type="number" step="any" required aria-label="Second number"><button class="primary">Calculate</button><output></output></form>')
 $('form').onsubmit=e=>{
  e.preventDefault()
  const [a,op,b]=$('form').elements,x=+a.value,y=+b.value
  $('output').textContent=[x+y,x-y,x*y,y?x/y:'Cannot divide by zero'][op.selectedIndex]
 }
}
render()
