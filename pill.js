// One moving surface per group. Retarget from the current position on fast taps.
for(const group of document.querySelectorAll('nav,#layouts,#side,#shapesBar')){
 if(group.querySelectorAll('button').length<2)continue
 const pill=document.createElement('span')
 pill.className='liquid'
 pill.setAttribute('aria-hidden','true')
 group.prepend(pill)
 let current,animation
 function sync(){
  const active=group.querySelector('button[aria-pressed=true],button.active')
  if(!active||!active.offsetWidth){pill.hidden=true;current=null;return}
  pill.hidden=false
  if(active===current&&pill.offsetWidth===active.offsetWidth&&pill.offsetHeight===active.offsetHeight&&pill.offsetLeft===active.offsetLeft&&pill.offsetTop===active.offsetTop)return
  const from=pill.getBoundingClientRect()
  animation?.cancel()
  Object.assign(pill.style,{width:active.offsetWidth+'px',height:active.offsetHeight+'px',left:active.offsetLeft+'px',top:active.offsetTop+'px'})
  const to=pill.getBoundingClientRect()
  if(current&&active!==current&&from.width&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   const dx=from.left-to.left,dy=from.top-to.top
   animation=pill.animate([
    {transform:'translate('+dx+'px,'+dy+'px) scaleX('+from.width/to.width+')'},
    {transform:'translate('+(dx*.43)+'px,'+(dy*.43)+'px) scale(1.18,.91)',offset:.38},
    {transform:'translate('+(-dx*.025)+'px,'+(-dy*.025)+'px) scale(.97,1.02)',offset:.78},
    {transform:'none'}
   ],{duration:330,easing:'cubic-bezier(.23,.7,.36,1)'})
  }
  current=active
 }
 new MutationObserver(sync).observe(group,{subtree:true,attributeFilter:['aria-pressed','class']})
 const observer=new ResizeObserver(sync)
 for(const child of group.querySelectorAll('button'))observer.observe(child)
 sync()
}
