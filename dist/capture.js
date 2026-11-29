class Capture extends AudioWorkletProcessor{
 constructor(){
  super();this.buffer=new Float32Array(8192);this.write=0;this.count=0;this.hop=0;this.phase=0;this.sum=0;this.n=0;
  // Fourth-order Butterworth low-pass before reducing the microphone sample
  // rate, to keep high-frequency energy from folding into guitar pitches.
  this.filters=[.5411961,1.306563].map(q=>{
   const w=2*Math.PI*Math.min(4200,sampleRate*.4)/sampleRate,c=Math.cos(w),a=Math.sin(w)/(2*q),a0=1+a;
   return {b0:(1-c)/2/a0,b1:(1-c)/a0,b2:(1-c)/2/a0,a1:-2*c/a0,a2:(1-a)/a0,z1:0,z2:0};
  });
 }
 process(inputs,outputs){
  // Output remains silent: microphone audio is never played through speakers.
  const input=inputs[0];if(!input?.length)return true;
  for(let i=0;i<input[0].length;i++){
   let sample=0;for(const channel of input)sample+=channel[i];sample/=input.length;
   for(const f of this.filters){const out=f.b0*sample+f.z1;f.z1=f.b1*sample-f.a1*out+f.z2;f.z2=f.b2*sample-f.a2*out;sample=out;}
   this.sum+=sample;this.n++;this.phase+=12000;
   if(this.phase>=sampleRate){
    this.phase-=sampleRate;this.buffer[this.write]=this.sum/this.n;this.sum=0;this.n=0;this.write=(this.write+1)%8192;this.count++;this.hop++;
    if(this.count>=8192&&this.hop>=1024){
     this.hop=0;const frame=new Float32Array(8192);frame.set(this.buffer.subarray(this.write));frame.set(this.buffer.subarray(0,this.write),8192-this.write);this.port.postMessage(frame,[frame.buffer]);
    }
   }
  }return true;
 }
}
registerProcessor('chord-capture',Capture);
