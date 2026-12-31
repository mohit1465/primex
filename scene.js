// A loop of closely spaced glass fins, shaded from their depth and rotation.
function drawLoop(canvas){
 const ctx=canvas.getContext('2d')
 canvas.width=1440;canvas.height=960
 if(canvas.closest('#lobby')){ctx.fillStyle=getComputedStyle(document.body).backgroundColor;ctx.fillRect(0,0,1440,960)}
 ctx.scale(2,2)
 ctx.translate(335,219)
 ctx.rotate(-.24);ctx.scale(.94,.9)
 const tau=Math.PI*2
 for(let i=0;i<373;i++){
  const a=i<330?i*tau/330+Math.acos(.25):tau-Math.acos(.25)+(i-351)*tau/330
  if(i===330){
   // Restore the overpass where the two ends of the curve meet.
   ctx.beginPath();ctx.arc(-138,0,95,0,tau);ctx.clip()
  }
  const x=92*(Math.cos(a)+2*Math.cos(2*a)),y=62*(Math.sin(a)-2*Math.sin(2*a))
  const depth=Math.sin(3*a)
  const t=a*1.5
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate(-.8+.35*Math.cos(3*a))
  ctx.scale(.84+.18*depth,.84+.18*depth)
  const w=79+10*Math.sin(t*2),h=57+12*Math.cos(t*2)
  const g=ctx.createLinearGradient(-w,0,w,0)
  g.addColorStop(0,'#1b2803');g.addColorStop(.16,'#3e5705');g.addColorStop(.48,'#829900')
  g.addColorStop(.76,'#c7f832');g.addColorStop(.95,'#edff91');g.addColorStop(1,'#a3ca14')
  ctx.fillStyle=g
  ctx.beginPath();ctx.ellipse(0,0,w,h,0,0,tau);ctx.fill()
  ctx.lineWidth=1.8;ctx.strokeStyle='rgba(17,26,2,.52)';ctx.stroke()
  ctx.lineWidth=.7;ctx.strokeStyle='rgba(237,255,155,.8)';ctx.stroke()
  ctx.restore()
 }
}
document.querySelectorAll('.loop').forEach(drawLoop)



