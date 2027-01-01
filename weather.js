'use strict'
;(()=>{
 const motion=matchMedia('(prefers-reduced-motion: reduce)')
 const clock=$('time'),digits=clock.querySelector('canvas'),ctx=digits.getContext('2d')
 digits.width=378;digits.height=86
 const template=document.createElement('canvas')
 template.width=40;template.height=60
 const brush=template.getContext('2d',{willReadFrequently:true}),shapes={}
 brush.font='bold 51px monospace';brush.textBaseline='middle'
 for(const ch of '0123456789:'){
  brush.clearRect(0,0,40,60);brush.fillText(ch,4,30)
  const pixels=brush.getImageData(0,0,40,60).data
  shapes[ch]=[]
  for(let y=0;y<60;y+=3)for(let x=0;x<40;x+=3)if(pixels[(40*y+x)*4+3]>80)shapes[ch].push([x,y])
 }
 let previous='',clockFrame
 function tick(force=false){
  const str=new Date().toTimeString().slice(0,8)
  if(str===previous&&!force)return
  clock.dateTime=str;clock.setAttribute('aria-label',str)
  const from=previous,start=performance.now()
  previous=str;cancelAnimationFrame(clockFrame)
  function paint(now){
   const t=!from||motion.matches?1:Math.min(1,(now-start)/480)
   ctx.clearRect(0,0,378,86);ctx.fillStyle=getComputedStyle(clock).color
   for(let i=0;i<8;i++){
    const x=15+i*44
    if(t===1||from[i]===str[i]){ctx.font='bold 51px monospace';ctx.textBaseline='middle';ctx.fillText(str[i],x+4,43);continue}
    const a=shapes[from[i]],b=shapes[str[i]],n=Math.max(a.length,b.length)
    for(let j=0;j<n;j++){
     const l=a[j%a.length],r=b[j%b.length],scatter=Math.sin(Math.PI*t)*15
     ctx.beginPath();ctx.arc(x+l[0]*(1-t)+r[0]*t+Math.sin(j*83)*scatter,13+l[1]*(1-t)+r[1]*t+Math.cos(j*31)*scatter,1.5,0,Math.PI*2);ctx.fill()
    }
   }
   if(t<1)clockFrame=requestAnimationFrame(paint)
  }
  paint(start)
 }
 const scene=$('#landscape'),sky=$('#conditions'),c=sky.getContext('2d')
 let phase='',effect='',serial=0,weatherFrame,lightHours=[6,18],last=0
 function parallax(){
  const t=motion.matches?0:1-Math.exp(-scrollY/650)
  for(const [i,layer] of [...scene.children].entries())layer.style.transform='translateY('+(-t*[12,46,95,170][i])+'px)'
 }
 addEventListener('scroll',parallax,{passive:true})
 async function landscape(){
  const now=new Date(),hour=now.getHours()+now.getMinutes()/60,[rise,set]=lightHours
  const next=hour<rise-.45||hour>=set+.6?'night':hour<rise+1.3?'dawn':hour>=set-1.25?'dusk':hour<12?'morning':'day'
  if(next===phase)return
  const turn=++serial
  const source=await fetch(next==='night'?'night.svg':'hills.svg')
  if(!source.ok||turn!==serial)return
  const svg=new DOMParser().parseFromString(await source.text(),'image/svg+xml').documentElement
  const stops={morning:['#92c7eb','#ffefcd','#ffe5ba','#d99863'],day:['#5ea6e3','#b6e0f9','#e1efd8','#74afac'],dusk:['#695e91','#ec9d84','#ffc06b','#c17366']}[next]
  if(stops)svg.querySelectorAll('#sky stop').forEach((stop,i)=>stop.setAttribute('stop-color',stops[i]))
  const parts=[[],[],[],[]]
  for(const node of [...svg.children].slice(1)){
   const forest=node.querySelector('use')
   const mountain=node.tagName==='path'&&!node.getAttribute('fill')?.startsWith('url')&&node.getAttribute('d').length>350
   const group=forest?(parts[2].length?3:2):mountain||parts[1].length&&!parts[2].length?1:0
   parts[group].push(node)
  }
  const layers=parts.map((nodes,i)=>{
   const layer=svg.cloneNode(false)
   layer.setAttribute('preserveAspectRatio',innerWidth<700?'xMaxYMin slice':'xMidYMin slice')
   layer.append(svg.firstElementChild.cloneNode(true),...nodes)
   const img=new Image()
   img.src=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(layer)],{type:'image/svg+xml'}))
   img.alt='';return img
  })
  await Promise.all(layers.map(img=>img.decode()))
  if(turn!==serial){layers.forEach(i=>URL.revokeObjectURL(i.src));return}
  for(const old of scene.children)URL.revokeObjectURL(old.src)
  scene.replaceChildren(...layers);phase=scene.dataset.phase=next;parallax()
 }
 const particles=Array.from({length:200},()=>[Math.random(),Math.random(),Math.random()])
 function weatherFrameAt(t){
  if(!effect)return
  if(!motion.matches)weatherFrame=requestAnimationFrame(weatherFrameAt)
  if(t&&t-last<35)return
  last=t
  const w=sky.width,h=sky.height
  c.clearRect(0,0,w,h)
  const snow=effect==='snow',rain=effect==='rain'||effect==='storm'
  if(rain||snow){
   c.fillStyle='#fff9';c.strokeStyle='#def3ff65'
   for(const [x,y,z] of particles){
    const v=(y+t*(rain?.0008:.00011)*(z+.5))%1
    const px=((x+1-v*.08)%1)*w,py=v*h
    c.beginPath()
    if(snow){c.arc(px,py,1+z*2,0,2*Math.PI);c.fill()}
    else{c.moveTo(px,py);c.lineTo(px-3,py+9+z*8);c.stroke()}
   }
  }else{
   for(const [x,y,z] of particles.slice(0,14)){
    const px=((x+t*.000012)%1)*w,py=y*h*.36,r=w*(.12+z*.23)
    const cloud=c.createRadialGradient(px,py,0,px,py,r)
    cloud.addColorStop(0,'#f3f5ff35');cloud.addColorStop(1,'#ffffff00')
    c.fillStyle=cloud;c.fillRect(px-r,py-r,2*r,2*r)
   }
  }
 }
 function repaint(){
  sky.width=innerWidth;sky.height=innerHeight;cancelAnimationFrame(weatherFrame);weatherFrameAt(0);parallax()
 }
 const weather=$('#weather'),credit=$('#credit')
 let request=0
 function clear(){
  request++;delete localStorage.pxWeather;weather.textContent='Local weather';credit.hidden=true
  lightHours=[6,18];effect=scene.dataset.weather='';repaint();landscape()
 }
 function refresh(){
  const id=++request
  const failed=()=>{if(id===request){weather.textContent='Weather unavailable';pxToast('Could not load weather. Check location access and your connection.')}}
  if(!navigator.geolocation)return failed()
  weather.textContent='Checking weather…'
  navigator.geolocation.getCurrentPosition(async({coords})=>{
   try{
    const params=new URLSearchParams({latitude:coords.latitude.toFixed(2),longitude:coords.longitude.toFixed(2),current:'temperature_2m,weather_code',daily:'sunrise,sunset',timezone:'auto',forecast_days:'1'})
    const res=await fetch('https://api.open-meteo.com/v1/forecast?'+params,{signal:AbortSignal.timeout(12000)})
    if(!res.ok)throw Error()
    const {current,daily}=await res.json()
    if(id!==request)return
    const n=current.weather_code
    const kind=n>=95?'storm':n>=85||n>=71&&n<=77?'snow':n>=51?'rain':n>=45?'fog':n>=1?'clouds':''
    effect=scene.dataset.weather=kind
    weather.textContent=Math.round(current.temperature_2m)+'°C · '+({storm:'Thunderstorms',rain:'Rain',snow:'Snow',clouds:n<3?'Partly cloudy':'Cloudy',fog:'Fog'}[kind]||'Clear')
    credit.hidden=false;localStorage.pxWeather='on'
    const times=[daily.sunrise[0],daily.sunset[0]].map(s=>{const [h,m]=s.split('T')[1].split(':').map(Number);return h+m/60})
    if(times.every(Number.isFinite))lightHours=times
    repaint();landscape()
   }catch{failed()}
  },failed,{maximumAge:900000,timeout:12000})
 }
 weather.onclick=()=>{
  if(localStorage.pxWeather==='on'){
   if(confirm('Turn off local weather and stop location updates?'))clear()
   else refresh()
  }else if(confirm('Use your approximate location for weather? Rounded coordinates are sent to Open-Meteo while this page is open.'))refresh()
 }
 if(localStorage.pxWeather==='on')refresh()
 setInterval(()=>{if(localStorage.pxWeather==='on'&&!document.hidden)refresh()},900000)
 tick();setInterval(()=>tick(),200);landscape().catch(()=>{});setInterval(landscape,60000)
 new MutationObserver(()=>tick(true)).observe(document.body,{attributes:true,attributeFilter:['class']})
 addEventListener('resize',repaint);motion.onchange=repaint;repaint()
})()
