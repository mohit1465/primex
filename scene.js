// Draw the landscape at display resolution, keeping the horizon aligned on resize.
function landscape(){
 const canvas=document.querySelector('canvas'), c=canvas.getContext('2d')
 const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio,2)
 canvas.width=w*d;canvas.height=h*d;c.scale(d,d)
 let seed=58
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const horizon=h*.74, sun=w*.735
 const sky=c.createLinearGradient(0,0,0,h)
 ;['#111431','#393878','#9860ad','#fe9990','#ffbf85','#7b598e','#121521'].forEach((color,i)=>sky.addColorStop([0,.25,.49,.65,.74,.81,1][i],color))
 c.fillStyle=sky;c.fillRect(0,0,w,h)
 for(let i=0;i<w/3;i++){
  c.fillStyle='rgba(255,255,255,'+rand()*.8+')'
  c.beginPath();c.arc(rand()*w,rand()*h*.52,rand()*1.12,0,7);c.fill()
 }
 const r=Math.min(w*.066,h*.175), y=h*.555
 const glow=c.createRadialGradient(sun,y,r,sun,y,r*3)
 glow.addColorStop(0,'#ffb57899');glow.addColorStop(1,'#ff938000')
 c.fillStyle=glow;c.fillRect(0,0,w,h)
 c.fillStyle='#ffedcf';c.beginPath();c.arc(sun,y,r,0,7);c.fill()
 for(let i=0;i<320;i++){
  const t=rand()
  c.fillStyle='rgba(255,211,153,'+(1-t)*rand()+')'
  c.fillRect(sun+(rand()-.5)*r*(1+t*3),horizon+t*h*.19,rand()*r*.5,rand()*2)
 }
 function pine(x,y,size){
  c.beginPath();c.moveTo(x,y-size)
  for(const side of [-1,1]){
   for(let j=1;j<9;j++){
    c.lineTo(x+side*size*j*.023,y-size*(1-j/9))
    c.lineTo(x+side*size*j*.012,y-size*(1-j/9))
   }
   c.lineTo(x,y);c.moveTo(x,y-size)
  }
  c.fill()
 }
 ;['#975592','#653f80','#402e68','#26234e','#151831','#0d1020'].forEach((color,k)=>{
  c.fillStyle=color
  let noise=0
  for(let x=0;x<w;x++){
   const t=x/w
   noise=noise*.94+(rand()-.5)*3
   const height=h*(.68+k*.052-Math.abs(t-.73)*.57+Math.sin(t*14+k)*.047+Math.sin(t*39+k)*.017)+noise
   const base=k<3?horizon+k*4:h
   if(height<base){
    c.fillRect(x,height,1.2,base-height)
    if(k>=3&&rand()<.33)pine(x,height+3,5+rand()**3*(k-2)*h*.065)
   }
  }
 })
 const shade=c.createLinearGradient(0,0,w,0)
 shade.addColorStop(0,'#0c102999');shade.addColorStop(.58,'#10102000')
 c.fillStyle=shade;c.fillRect(0,0,w,h)
}
landscape()
window.addEventListener('resize',landscape)
