'use strict'
;(()=>{
 let current,timeout
 window.pxToast=(message)=>{
  clearTimeout(timeout);current?.remove()
  if(!message)return
  const box=current=document.createElement('div'),text=document.createElement('span'),close=document.createElement('button')
  box.className='pxToast';box.setAttribute('role','status')
  text.textContent=message;close.type='button';close.setAttribute('aria-label','Dismiss notification')
  close.innerHTML='<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="16"/><path d="M13 13l10 10m0-10L13 23"/></svg>'
  const hide=()=>{box.classList.add('leaving');setTimeout(()=>box.remove(),230)}
  close.onclick=hide;box.append(text,close)
  const host=document.querySelector('dialog[open]')||document.fullscreenElement||document.body
  host.append(box)
  if(box.showPopover){box.popover='manual';box.showPopover()}
  timeout=setTimeout(hide,5000)
 }
})()
