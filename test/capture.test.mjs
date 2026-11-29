import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {Detector,synthesize} from '../dist/engine.js';
const code=readFileSync(new URL('../dist/capture.js',import.meta.url),'utf8');
function capture(samples,rate){
 const frames=[];let Processor;
 const scope={Float32Array,Math,sampleRate:rate,AudioWorkletProcessor:class{constructor(){this.port={postMessage:frame=>frames.push(frame)};}},registerProcessor:(name,C)=>{assert.equal(name,'chord-capture');Processor=C;}};
 vm.runInNewContext(code,scope);const processor=new Processor();
 for(let i=0;i+128<=samples.length;i+=128)processor.process([[samples.subarray(i,i+128)]],[]);
 return frames;
}
for(const rate of [44100,48000,96000])test(`microphone capture at ${rate} Hz preserves a C guitar chord`,()=>{
 const samples=synthesize([48,52,55,60,64],{rate,duration:1.7});const frames=capture(samples,rate);assert.ok(frames.length>5);assert.ok(frames.every(f=>f.length===8192));
 const result=new Detector().analyze(frames[3]);assert.equal(result.candidates[0]?.root,0);assert.equal(result.candidates[0]?.suffix,'');
});
test('capture attenuates high frequencies before downsampling',()=>{
 const rms=f=>Math.sqrt(f.reduce((s,v)=>s+v*v,0)/f.length);
 const wave=f=>Float32Array.from({length:48000},(_,i)=>.3*Math.sin(2*Math.PI*f*i/48000));
 assert.ok(rms(capture(wave(10000),48000)[1])<rms(capture(wave(500),48000)[1])*.05);
});
