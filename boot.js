require.config({paths:{vs:new URL('editor/vs',location.href).href}})
require(['vs/editor/editor.main'],async()=>{
 for(const src of ['disk','code','workspace','tools','accounts','execute','pill']){
  await new Promise((resolve,reject)=>{
   const tag=document.createElement('script')
   tag.src=src+'.js?v=14';tag.onload=resolve;tag.onerror=reject;document.body.append(tag)
  })
 }
})


