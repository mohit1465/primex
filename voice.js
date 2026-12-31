// Keep a short lead-in and split each speaker's audio at pauses.
class VoiceCapture extends AudioWorkletProcessor{
 constructor(){
  super()
  this.audio=new Float32Array(80000)
  this.index=0;this.silent=0;this.voiced=0
 }
 process(inputs){
  const samples=inputs[0]?.[0]
  if(!samples)return true
  let energy=0
  for(const x of samples)energy+=x*x
  const speaking=energy/samples.length>.000045
  if(speaking){this.silent=0;this.voiced+=samples.length}
  else this.silent+=samples.length
  this.audio.set(samples,this.index)
  this.index+=samples.length
  if(this.index>=72000||(this.silent>=7000&&this.index>=14500)){
   if(this.voiced>3000)this.port.postMessage(this.audio.slice(0,this.index))
   this.audio.copyWithin(0,this.index-2400,this.index)
   this.index=2400;this.silent=0;this.voiced=0
  }
  return true
 }
}
registerProcessor('voice-capture',VoiceCapture)
