const $=s=>document.querySelector(s)
const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>'
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon))
const state=JSON.parse(localStorage.getItem('primex')||'{"dark":true,"links":[],"stars":[],"recent":[]}')
for(const key of ['stars','recent'])state[key]=state[key].map(id=>id==='cut'?'clipper':id)
const save=()=>localStorage.setItem('primex',JSON.stringify(state))
document.body.classList.toggle('light',!state.dark)
if(!document.querySelector('#lobby')) dashboard()

function dashboard(){
 const grid=$('#cards'), search=$('input'), modal=$('dialog')
 let tab=0
 const artwork=document.createElement('canvas')
 artwork.className='loop'
 artwork.setAttribute('aria-hidden','true')
 drawLoop(artwork)
 function clock(){
  const now=new Date(), h=now.getHours()
  $('#date').textContent=now.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'})
  $('h1').textContent='Good '+(h<12?'morning':h<18?'afternoon':'evening')+', Mohit.'

 }
 clock();setInterval(clock,30000)
 function render(){
  document.querySelectorAll('nav button').forEach((button,index)=>button.setAttribute('aria-pressed',String(index===tab)))
  $('#theme').innerHTML=icon(state.dark?'sun':'moon')
  let list=[{name:'PrimeX Meet',id:'meet',url:'meet.html',desc:'Host or join a video meeting.'},{name:'PrimeX Code',id:'code',url:'code.html',desc:'Write, run and preview code.'},{name:'PrimeX Canvas',id:'canvas',url:'canvas.html',desc:'Sketch, map ideas and collaborate live.'},{name:'PrimeX Drop',id:'drop',url:'drop.html',desc:'Transfer files and notes between devices.'},{name:'PrimeX Clipper',id:'clipper',url:'clipper.html',desc:'Split videos into clips and frame your reels.'},...state.links]
  if(tab===1)list=list.filter(t=>state.stars.includes(t.id))
  if(tab===2)list=state.recent.map(id=>list.find(t=>t.id===id)).filter(Boolean)
  list=list.filter(t=>(t.name+' '+t.desc).toLowerCase().includes(search.value.trim().toLowerCase()))
  grid.textContent=list.length?'':search.value?'No matching tools.':tab===1?'Star a tool to keep it here.':'Recently opened tools will appear here.'
  for(const t of list){
   const meet=t.id==='meet',code=t.id==='code', star=state.stars.includes(t.id)
   const card=document.createElement('article')
   card.innerHTML='<div class="'+(meet?'camera':'shortcut')+'">'+(meet?'':icon('link-2'))+'</div><div class="details"><h3></h3><p></p></div><button class="star">'+icon('star')+'</button><a target="_blank" rel="noopener noreferrer">'+(meet?'Open Meet':'Open')+icon('arrow-up-right')+'</a>'
   const el=q=>card.querySelector(q)
   el('h3').textContent=t.name;el('p').textContent=t.desc
   el('a').href=t.url
   el('a').onclick=()=>{
    state.recent=[t.id,...state.recent.filter(id=>id!==t.id)]
    save()
    if(tab===2)setTimeout(render,100)
   }
   const button=el('button')
   button.setAttribute('aria-label','Favorite '+t.name)
   button.setAttribute('aria-pressed',star)
   button.onclick=()=>{
    state.stars=star?state.stars.filter(id=>id!==t.id):[...state.stars,t.id]
    save();pxToast(star?'Removed from favorites':'Added to favorites');render();grid.children[list.indexOf(t)]?.querySelector('button').focus()
   }
   if(!meet&&!code&&t.id!=='canvas'&&t.id!=='drop'&&t.id!=='clipper'){
    const remove=document.createElement('button')
    remove.innerHTML=icon('trash-2');remove.setAttribute('aria-label','Remove '+t.name)
    remove.onclick=()=>{
     if(!confirm('Remove '+t.name+'?'))return
     state.links=state.links.filter(l=>l.id!==t.id)
     for(const key of ['stars','recent'])state[key]=state[key].filter(id=>id!==t.id)
     save();render()
    }
    card.insertBefore(remove,button)
   }
   if(t.id==='canvas'){
    card.className='featured canvasCard'
    el('.shortcut').className='camera'
    el('.camera').innerHTML=icon('layers')
    el('a').innerHTML='Open Canvas'+icon('arrow-up-right')
    el('a').className='primary'
    card.insertAdjacentHTML('afterbegin','<div class="canvasArt" aria-hidden="true"><i></i><i></i><i></i>'+icon('mouse-pointer-2')+'</div>')
   }
   if(t.id==='drop'){
    card.className='featured dropCard'
    el('.shortcut').className='camera'
    el('.camera').innerHTML=icon('upload')
    el('a').innerHTML='Open Drop'+icon('arrow-up-right')
    el('a').className='primary'
    card.insertAdjacentHTML('afterbegin','<img class="dropArt" src="plane.svg" alt="">')
   }
   if(t.id==='clipper'){
    card.className='featured cutCard'
    el('.shortcut').className='camera'
    el('.camera').innerHTML=icon('audio-lines')
    el('a').innerHTML='Open Clipper'+icon('arrow-up-right')
    el('a').className='primary'
    card.insertAdjacentHTML('afterbegin','<div aria-hidden="true" class="cutArt">'+[21,40,64,35,79,120,84,56,98,62,38,50,23].map(h=>'<i style="height:'+h+'px"></i>').join('')+'</div>')
   }
   if(code){
    card.className='featured codeCard'
    el('.shortcut').className='camera'
    el('.camera').innerHTML=icon('code-xml')
    el('a').innerHTML='Open Code'+icon('arrow-up-right')
    el('a').className='primary'
    card.insertAdjacentHTML('afterbegin','<div class="codeArt" aria-hidden="true">&lt;/&gt;</div>')
   }
   if(meet){
    card.className='featured'
    card.prepend(artwork)
    el('.camera').innerHTML=icon('video')
    el('a').className='primary'
   }
   grid.append(card)
  }
 }
 document.querySelectorAll('nav button').forEach((b,i)=>b.onclick=()=>{
  $('.active').classList.remove('active');b.classList.add('active')
  tab=i;search.value='';render()
 })
 search.oninput=render
 document.onkeydown=e=>{
  if(!modal.open&&e.key==='/'&&e.target!==search){e.preventDefault();search.focus()}
 }
 $('#theme').onclick=()=>{state.dark=!state.dark;document.body.classList.toggle('light',!state.dark);save();render()}
 $('#add').onclick=()=>modal.showModal()
 $('.close').onclick=()=>modal.close()
 $('form').onsubmit=e=>{
  e.preventDefault()
  const [name,url]=e.target.elements
  if(!name.value.trim()||!/^https?:\/\//i.test(url.value))return pxToast('Enter a name and an HTTP or HTTPS URL.')
  state.links.push({id:crypto.randomUUID(),name:name.value.trim(),url:url.value,desc:new URL(url.value).hostname})
  save();modal.close();pxToast("Shortcut saved");e.target.reset();$('nav button').click()
 }
 render()
}
