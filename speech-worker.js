// Audio stays on the viewer's device. The worker only downloads the runtime and model.
let transcribe
self.onmessage=async({data})=>{
 try{
  if(data.init){
   const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js')
   env.allowLocalModels=false
   env.backends.onnx.wasm.numThreads=1
   transcribe=await pipeline('automatic-speech-recognition','Xenova/whisper-tiny',{device:'wasm',dtype:'q8'})
   self.postMessage({ready:true})
  }else{
   const result=await transcribe(data.audio,{task:'transcribe',language:data.language,return_timestamps:false})
   self.postMessage({text:result.text.trim(),id:data.id,name:data.name})
  }
 }catch(err){self.postMessage({error:err.message})}
}

