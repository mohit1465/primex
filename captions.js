const languages={en:'English',hi:'Hindi',bn:'Bengali',ta:'Tamil',te:'Telugu',mr:'Marathi',ur:'Urdu',es:'Spanish',de:'German',fr:'French',it:'Italian',pt:'Portuguese',zh:'Chinese',ja:'Japanese',ko:'Korean',ar:'Arabic',ru:'Russian',nl:'Dutch',id:'Indonesian',tr:'Turkish',vi:'Vietnamese'}
$('#target').add(new Option('Original speech',''))
for(const [id,label] of Object.entries(languages)){
 $('#lang').add(new Option(label,id))
 $('#target').add(new Option(label,id))
}
const voices=new Map(),colors=new Map()
let speechEngine,voiceContext,translator,translationWorker,active=false,processing=false,segments=[]
function localTranslator(pair){
 const worker=new Worker('translate-worker.js?v=10',{type:'module'})
 translationWorker=worker
 // Speech segments are processed serially, so only one request can be pending.
 function request(message){
  return new Promise((resolve,reject)=>{
   worker.onerror=reject
   worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data.text)
   worker.postMessage(message)
  })
 }
 return request({pair}).then(()=>({translate:text=>request({text}),destroy:()=>worker.terminate()}))
}
async function prepareTranslation(engine,from,to){
 const params={sourceLanguage:from,targetLanguage:to}
 let model
 try{
  const availability=await window.Translator?.availability(params)
  if(engine!==speechEngine)return
  if(availability==='available')model=await Translator.create(params)
  else if(from==='en'||to==='en')model=await localTranslator(from+'-'+to)
  else if(availability==='downloadable')model=await Translator.create(params)
  else throw Error()
  if(speechEngine!==engine){model.destroy();return}
  translator=model
  $('#speechStatus').textContent='Translating into '+languages[to]+'.'
  if(active)toast($('#speechStatus').textContent)
 }catch{
  if(speechEngine!==engine)return
  translationWorker?.terminate()
  $('#speechStatus').textContent='Translation unavailable for this pair. Showing original speech.'
  if(active)toast($('#speechStatus').textContent)
 }
}
function detachSpeech(id){
 const voice=voices.get(id)
 if(!voice)return
 voice.source.disconnect();voice.node.disconnect();voice.node.port.close()
 voices.delete(id)
}
function pump(){
 if(processing||!active||!segments.length)return
 processing=true
 const item=segments.shift()
 speechEngine.postMessage({...item,language:$('#lang').value},[item.audio.buffer])
}
function monitorVoice(id,name,stream){
 const track=stream?.getAudioTracks()[0]
 if(!active||!track||track.readyState!=='live'||voices.get(id)?.track===track)return
 detachSpeech(id)
 const source=voiceContext.createMediaStreamSource(new MediaStream([track]))
 const node=new AudioWorkletNode(voiceContext,'voice-capture')
 source.connect(node);node.connect(voiceContext.destination)
 voices.set(id,{track,node,source})
 node.port.onmessage=({data})=>{
  if(!active||voices.get(id)?.node!==node)return
  if(segments.length>=12){segments.shift();toast('Captions are falling behind. Some speech may be skipped.')}
  segments.push({id,name,audio:data});pump()
 }
}
function syncVoices(){
 if(!active)return
 if(on.audio)monitorVoice('self',nameTag+' (you)',local)
 else detachSpeech('self')
 for(const [id,p] of peers){
  if(p.muted)detachSpeech(id)
  else monitorVoice(id,p.name,p.stream)
 }
}
setInterval(syncVoices,350)
async function showWords(id,name,text,engine){
 if(!text)return
 if(translator){
  try{text=await translator.translate(text)}
  catch{if(engine===speechEngine)toast('Translation failed. Showing original speech.')}
 }
 if(engine!==speechEngine)return
 if(!colors.has(id))colors.set(id,['#d4fb51','#85c9ff','#ffa1ce','#ffcb80','#92ebd6','#c2abff'][colors.size%6])
 const color=colors.get(id)
 entry($('#entries'),name,text)
 $('#entries').lastElementChild.querySelector('strong').style.color=color
 $('#export').disabled=false
 if(!$('#showCC').checked)return
 const line=document.createElement('div'),label=document.createElement('strong')
 label.style.color=color;label.textContent=name+' · '
 line.append(label,text);$('#caption').append(line)
 while($('#caption').children.length>3)$('#caption').firstChild.remove()
 setTimeout(()=>line.remove(),7500)
}
function stopSpeech(){
 active=processing=false;segments=[]
 for(const id of voices.keys())detachSpeech(id)
 speechEngine?.terminate();speechEngine=null
 voiceContext?.close();voiceContext=null
 translator?.destroy();translator=null
 translationWorker?.terminate();translationWorker=null
 $('#listen').textContent='Start captions'
 $('#lang').disabled=$('#target').disabled=false
 $('#caption').replaceChildren()
 $('#speechStatus').textContent=''
 $('#transcribe').textContent='My captions'
}
$('#cc').onclick=()=>menu('speech','Captions & translation')
$('#listen').onclick=async()=>{
 if(speechEngine){stopSpeech();return}
 const from=$('#lang').value,to=$('#target').value
 const engine=new Worker('speech-worker.js?v=10',{type:'module'})
 speechEngine=engine
 const status=$('#speechStatus')
 function fail(msg){
  if(engine!==speechEngine)return
  stopSpeech();status.textContent=msg
  if(!panel.open)toast(msg)
 }
 $('#lang').disabled=$('#target').disabled=true
 $('#listen').textContent='Cancel'
 engine.onerror=()=>fail('Caption engine unavailable. Check your connection.')
 engine.onmessage=async({data})=>{
  if(engine!==speechEngine)return
  if(data.error)return fail('Cannot run the speech model. Check your connection and available memory.')
  if(data.ready){
   active=true;syncVoices()
   if(!to||to===from)status.textContent='Listening on this device.'
   $('#listen').textContent='Stop captions'
   $('#transcribe').textContent='Captions on'
   if(panel.dataset.page==='speech')panel.close()
   toast('Captions on · '+(to&&to!==from?status.textContent:languages[from]))
  }else{
   await showWords(data.id,data.name,data.text,engine)
   if(engine===speechEngine){processing=false;pump()}
  }
 }
 try{
  voiceContext=new AudioContext({sampleRate:16000})
  const ctx=voiceContext
  status.textContent='Loading local speech recognition…'
  if(to&&to!==from){
   status.textContent='Original speech until translation loads.'
   prepareTranslation(engine,from,to)
  }
  await ctx.resume()
  await ctx.audioWorklet.addModule('voice.js?v=10')
  if(engine===speechEngine)engine.postMessage({init:true})
 }catch{fail('Audio processing could not start on this device.')}
}
