import test from 'node:test';
import assert from 'node:assert/strict';
import {Detector,rankChords,QUALITIES,TEMPLATES,guitarVoicing,synthesize} from '../dist/engine.js';
import {guitarShapePitches,libraryGuitarShapes} from '../dist/guitar-shapes.js';
test('every complete template ranks its pitch class set first, allowing equivalent names',()=>{
 for(const chord of TEMPLATES){const chroma=Array(12).fill(0);chord.pcs.forEach(p=>chroma[p]=1);const best=rankChords(chroma,chord.root)[0];assert.deepEqual([...best.pcs].sort((a,b)=>a-b),[...chord.pcs].sort((a,b)=>a-b));}
});
test('silence and broadband room noise do not produce a chord',()=>{
 const d=new Detector();assert.equal(d.analyze(new Float32Array(8192)).candidates.length,0);
 let seed=1;const noise=Float32Array.from({length:8192},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed/4294967296*2-1)*.03;});assert.equal(d.analyze(noise).candidates.length,0);
});
test('synthetic guitar fixtures recover major, minor, seventh, suspended, and altered pitch sets',()=>{
 const d=new Detector();const fixtures=[['C',[48,52,55,60,64],[0,4,7]],['Am',[45,52,57,60,64],[9,0,4]],['F',[41,48,53,57,60,65],[5,9,0]],['G',[43,47,50,55,59,67],[7,11,2]],['D7',[50,57,60,66],[2,6,9,0]],['Em7',[40,47,50,55,59,64],[4,7,11,2]],['Asus4',[45,52,57,62,64],[9,2,4]],['Cmaj9',[48,52,55,59,62],[0,2,4,7,11]],['C7b9',[48,52,55,58,61],[0,1,4,7,10]]];
 for(const [name,midis,pcs]of fixtures){const samples=synthesize(midis,{duration:1.4,noise:.0005,detune:7});const result=d.analyze(samples.slice(3500,3500+8192));assert.ok(result.candidates.length,`${name}: no candidates`);assert.deepEqual([...result.candidates[0].pcs].sort((a,b)=>a-b),pcs.sort((a,b)=>a-b),`${name}: ${result.candidates[0].root}${result.candidates[0].suffix}; notes ${result.notes.map(n=>n.midi)}`);}
});
test('generated fingerings cover the chord and never introduce another pitch',()=>{
 for(const tuning of [[40,45,50,55,59,64],[38,45,50,55,59,64],[38,43,50,55,59,62]])for(let root=0;root<12;root++)for(const [, ,intervals]of QUALITIES.slice(0,19)){
  const chord={root,pcs:intervals.map(i=>(i+root)%12)},voicing=guitarVoicing(chord,tuning);if(!voicing)continue;
  const pcs=new Set(voicing.frets.flatMap((f,i)=>f<0?[]:[(f+tuning[i])%12]));assert.equal(pcs.size,chord.pcs.length);assert.ok([...pcs].every(p=>chord.pcs.includes(p)));
 }
});

test('the chord library starts with familiar grips and keeps alternatives available',()=>{
 const fixtures=[
  {root:7,suffix:'',pcs:[7,11,2],frets:[3,2,0,0,0,3]},
  {root:4,suffix:'m',pcs:[4,7,11],frets:[0,2,2,0,0,0]},
  {root:5,suffix:'',pcs:[5,9,0],frets:[-1,-1,3,2,1,1]},
  {root:11,suffix:'m',pcs:[11,2,6],frets:[-1,-1,-1,4,3,2]}
 ];
 for(const {frets,...chord} of fixtures){
  const [first,...alternatives]=libraryGuitarShapes(chord);
  assert.deepEqual(first.frets,frets);
  assert.equal(first.bass,chord.root);
  assert.ok(first.fingers);
  assert.ok(alternatives.some(shape=>shape.name?.includes('barre')));
 }
 const [threeFinger,fourFinger]=libraryGuitarShapes({root:7,suffix:'',pcs:[7,11,2]});
 assert.deepEqual(threeFinger.fingers,[2,1,0,0,0,3]);
 assert.deepEqual(fourFinger.frets,[3,2,0,0,3,3]);
 assert.deepEqual(guitarShapePitches(fourFinger,[40,45,50,55,59,64]),[43,47,50,55,62,67]);
});

test('generated shapes favor the root, honor slash bass, and follow the tuning',()=>{
 const chord={root:7,suffix:'',pcs:[7,11,2]};
 assert.equal(guitarVoicing(chord).bass,7);
 const slash={...chord,bass:2};
 const slashShapes=libraryGuitarShapes(slash);
 assert.ok(slashShapes.length>0);
 assert.ok(slashShapes.every(shape=>shape.bass===2));

 const openG=[38,43,50,55,59,62];
 const shapes=libraryGuitarShapes(chord,openG);
 assert.deepEqual(shapes[0].frets,[-1,0,0,0,0,0]);
 assert.ok(shapes.every(shape=>!shape.fingers));
 for(const shape of shapes){
  const pitches=guitarShapePitches(shape,openG);
  assert.equal(Math.min(...pitches)%12,shape.bass);
  assert.deepEqual([...new Set(pitches.map(pitch=>pitch%12))].sort((a,b)=>a-b),[2,7,11]);
 }
});
