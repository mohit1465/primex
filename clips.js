'use strict'
function paintTitle({title,size,width}){
 const w=cv.width,h=cv.height,limit=w*width/100
 ctx.save()
 const font=w*size/100
 ctx.font='800 '+font+'px system-ui'
 ctx.textAlign='center';ctx.fillStyle='white';ctx.lineWidth=font*.12;ctx.lineJoin='round';ctx.strokeStyle='#101110'
 let line='',y=h*.07+font
 function print(){ctx.strokeText(line,w/2,y,limit);ctx.fillText(line,w/2,y,limit);y+=font*1.2}
 for(const word of title.split(/\s+/)){
 if(line&&ctx.measureText(line+' '+word).width>limit){print();line=''}
 line+=(line?' ':'')+word
 }
 print();ctx.restore()
}
function clipsMenu(){
 let form=$('#split')

 function field(p,label,value,type='number'){
 const l=el('label',p,label),list=Array.isArray(value),n=el(list?'select':'input',l)
 if(list)value.forEach(v=>el('option',n,v))
 else{n.type=type;if(type==='checkbox')n.checked=value;else n.value=value}
 if(type==='number')n.step='any'
 return n
 }
 const mode=field(form,'Mode',['Split','Size','Ranges','Trim','Uncut'])
 const opts=el('div',form),seconds=field(opts,'Seconds',30),skip=field(opts,'Skip tail under 2s',true,'checkbox')
 const presets=row(opts)
 for(const v of [15,30,60,90])btn(presets,String(v),null,()=>{seconds.value=v;update()})
 const mb=field(form,'Maximum MB',25)
 const ranges=el('div',form)
 function range(start,end){
 const r=row(ranges);r.classList.add("rangeRow")
 field(r,'In · sec',start);field(r,'Out · sec',end)
 btn(r,'Set in',null,()=>{r.querySelector('input').value=t.toFixed(3);update()})
 btn(r,'Set out',null,()=>{r.querySelectorAll('input')[1].value=t.toFixed(3);update()})
 btn(r,'Remove range','x',()=>{r.remove();update()})
 }
 range(0,duration)
 const more=btn(form,'Add range at playhead','plus',()=>{range(t,duration);update()},true)
 mode.onchange=()=>{
 opts.hidden=mode.value!=='Split';mb.parentElement.hidden=mode.value!=='Size'
 ranges.hidden=!['Ranges','Trim'].includes(mode.value);more.hidden=mode.value!=='Ranges'
 ranges.classList.toggle('trim',mode.value==='Trim')
 };mode.onchange()
 form=$('#frame')
 const ratio=field(form,'Aspect ratio',['Original','9:16','16:9','1:1','4:5','4:3','21:9'])
 const fit=field(form,'Framing',['Fill crop','Blur','Pad','Stretch'])
 const focus=field(form,'Crop focus %',50,'range'),blur=field(form,'Blur',20,'range'),dim=field(form,'Dim %',40,'range'),bg=field(form,'Background','#101110','color')
 const caption=field(form,'Top caption','','text')
 let r=row(form)
 const size=field(r,'Size %',5),width=field(r,'Width %',88)
 const parts=field(form,'Number parts',true,'checkbox')
 form=$('#export')
 const original=el('a',form,'Download original · no edits');original.href=source.src;original.download=file.name
 const use=field(form,'Use caption as filename',false,'checkbox')
 const prefix=field(form,'Filename prefix','clip_','text')
 r=row(form)
 const audio=field(r,'Audio',['Keep','Fade','Mute']),speed=field(r,'Speed',['1','0.5','1.25','1.5','2'])
 Object.assign(ui,{ratio,fit,focus,blur,dim,bg,caption,size,width,parts,speed,audio,mode,ranges,seconds,skip})
 const formats=['webm','mp4','quicktime'].filter(f=>window.MediaRecorder?.isTypeSupported('video/'+f))
 if(!formats.length)return el('p',$('#submit'),'Video recording unavailable in this browser.')
 r=row(form)
 const fmt=field(r,'Format',formats),quality=field(r,'Quality',['Balanced','Studio','Compact'])
 const res=field(form,'Short edge',['720','Canvas','480','1080','1440','2160'])
 let folder
 if(window.showDirectoryPicker)btn(form,'Choose save folder',null,async e=>{
 const b=e.currentTarget
 try{folder=await showDirectoryPicker({mode:'readwrite'});b.textContent=folder.name}catch{pxToast('Folder unchanged')}
 })
 el('p',form,'Keep this tab visible. Clips render at playback speed. Size mode retries shorter cuts if needed.')
 btn($('#submit'),'Create clips',null,()=>{
 if(!duration)return
 const jobs=[],rate=({Balanced:6,Studio:12,Compact:2})[quality.value]*1e6
 const cap=mode.value==='Size'?+mb.value*1e6:Infinity
 if(cap<100000||+size.value<=0||+size.value>50||+width.value<=0||+width.value>100)return pxToast('Check size, width and MB values')
 if(!ranges.hidden){
 for(const r of ranges.children){
 const [a,b]=Array.from(r.querySelectorAll('input'),i=>i.valueAsNumber)
 if(!(a>=0&&b<=duration&&b>a))return pxToast('Check the in and out points')
 jobs.push([a,b]);if(more.hidden)break
 }
 }else{
 const step=mode.value==='Split'?+seconds.value:Math.min(duration,cap*7*Number(speed.value)/(rate+128000))
 if(!(step>0)||duration/step>1000)return pxToast('Choose a longer clip length')
 for(let a=0;a<duration-.00001;a+=step){
 if(a&&mode.value==='Split'&&skip.checked&&duration-a<2)break
 jobs.push([a,Math.min(a+step,duration)])
 }
 }
 if(!jobs.length)return pxToast('Add a range first')
 renderBatch(jobs,{rate,cap,folder,type:'video/'+fmt.value,res:+res.value,audio:audio.value,speed:+speed.value,size:+size.value,width:+width.value,caption:caption.value.trim(),parts:parts.checked,prefix:use.checked&&caption.value.trim()?caption.value.trim()+' ':prefix.value})
 }).className='primary'
}
async function renderBatch(jobs,o){
 pause();modal.showModal()
 const old=t,W=cv.width,H=cv.height,files=[]
 let stopped=false,stream,failure
 modal.replaceChildren()
 const heading=el('h2',modal)
 el('progress',modal).id='progress'
 modal.oncancel=e=>{e.preventDefault();stopped=true;pause();if(rec?.state==='recording')rec.stop()}
 btn(modal,'Cancel',null,modal.oncancel)
 try{
 await ac.resume()
 if(o.res){const k=o.res/Math.min(W,H);cv.width=2*Math.round(W*k/2);cv.height=2*Math.round(H*k/2)}
 while(jobs.length&&!stopped){
 const [start,end,retry]=jobs.shift(),i=files.length+1
 heading.textContent='Rendering '+i+' of '+(i+jobs.length)
 const title=o.caption+(o.parts&&o.caption?' (Part '+i+')':'')
 clip={...o,start,end,title};seek(start)
 if(source.seeking)await new Promise(ok=>{source.addEventListener("seeked",ok,{once:true});setTimeout(ok,2500)})
 if(stopped)break
 draw()
 stream=cv.captureStream(30)
 if(o.audio!=='Mute')stream.addTrack(mix.stream.getAudioTracks()[0].clone())
 const blob=await new Promise((resolve,reject)=>{
 const chunks=[]
 rec=new MediaRecorder(stream,{mimeType:o.type,videoBitsPerSecond:o.rate})
 rec.ondataavailable=e=>chunks.push(e.data)
 rec.onerror=reject
 rec.onstop=()=>resolve(new Blob(chunks,{type:o.type}))
 rec.start();toggle()
 })
 rec=null;stream.getTracks().forEach(tr=>tr.stop())
 if(stopped)break
 if(blob.size<256){if(retry)throw Error('Empty recording');jobs.unshift([start,end,true]);continue}
 if(blob.size>o.cap){
 if(end-start<.25)throw Error()
 const mid=(start+end)/2
 jobs.unshift([start,mid],[mid,end]);continue
 }
 const name=o.prefix.replace(/[\\/:*?"<>|]/g,'_').slice(0,100)+String(i).padStart(2,'0')+'.'+(o.type==='video/quicktime'?'mov':o.type.slice(6))
 files.push({name,blob,title})
 if(o.folder){
 const entries=await o.folder.getFileHandle(name).catch(e=>{if(e.name!=='NotFoundError')throw e})
 if(entries)throw Error('File exists')
 const handle=await o.folder.getFileHandle(name,{create:true}),writer=await handle.createWritable()
 await writer.write(blob);await writer.close()
 }
 }
 }catch(e){failure=e.message==='File exists'?'File already exists. Choose another prefix.':'Export interrupted. Try WebM or a lower resolution.'}
 finally{
 pause();rec=null;clip=null;modal.oncancel=null;stream?.getTracks().forEach(tr=>tr.stop())
 cv.width=W;cv.height=H;seek(old);update()
 }
 if(!files.length){modal.close();return pxToast(failure||'Export cancelled')}
 $('#results').hidden=false
 dialog('Clips · '+files.length)
 if(failure)el('p',modal,failure)
 const video=el('video',modal);video.controls=true;video.playsInline=true
 savedUrls.forEach(u=>URL.revokeObjectURL(u));const urls=savedUrls=[]
 modal.onclose=()=>{video.pause()}
 function link(blob,name){
 const a=el('a',modal,name);a.href=URL.createObjectURL(blob);urls.push(a.href);a.download=name;return a
 }
 btn(modal,'Download ZIP',null,async()=>{
 try{const zip=new JSZip();for(const f of files)zip.file(f.name,f.blob)
 const blob=await zip.generateAsync({type:'blob'})
 if(modal.contains(video)&&modal.open)link(blob,'Clips.zip').click()}catch{pxToast('Download clips individually')}
 }).className='primary'
 for(const f of files){
 const a=link(f.blob,f.name)
 if(!video.src)video.src=a.href
 const r=row(modal)
 btn(r,'Preview','play',()=>{video.src=a.href;video.play();video.scrollIntoView()},true)
 btn(r,'Copy caption','copy',()=>navigator.clipboard.writeText(f.title||f.name).then(()=>pxToast('Copied')),true)
 }
}
