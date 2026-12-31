// Optional on-device translation when a built-in language pack isn't installed.
let translate
self.onmessage=async({data})=>{
 try{
  if(data.pair){
   const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js')
   env.allowLocalModels=false
   env.backends.onnx.wasm.numThreads=1
   translate=await pipeline('translation','Xenova/opus-mt-'+data.pair,{device:'wasm',dtype:'q8'})
   self.postMessage({ready:true})
  }else{
   const result=await translate(data.text,{max_new_tokens:160})
   self.postMessage({text:result[0].translation_text})
  }
 }catch(err){self.postMessage({error:err.message})}
}
