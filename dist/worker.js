import {Detector, KeyTracker, detectTunerPitch, analyzeWholeSong} from './engine.js?v=CHORDROOM_RELEASE';
const detector=new Detector();
let keySession;
let keyTracker;
let nextKeyEstimate;
self.onmessage=({data})=>{
 try {
  if (data.wholeSong) {
   const result=analyzeWholeSong(data.samples,data.gate,progress=>self.postMessage({progress}));
   self.postMessage({wholeSong:result});
   return;
  }
  if (data.tuner) {
   self.postMessage({id:data.id, tunerPitch:detectTunerPitch(data.samples, data.gate)});
   return;
  }
  if (data.keyTime === undefined) {
   self.postMessage({id:data.id,...detector.analyze(data.samples,data.gate)});
   return;
  }
  if (keySession !== data.id) {
   keySession = data.id;
   keyTracker = new KeyTracker();
   nextKeyEstimate = 0;
  }
  const frame = detector.analyze(data.samples, data.gate, {keyMode:true});
  keyTracker.observe(frame, data.keyTime);
  const result = {id:data.id, db:frame.db, peak:frame.peak};
  if (data.keyTime >= nextKeyEstimate) {
   result.keyEstimate = {
    ...keyTracker.estimate(data.keyTime, data.keyTargetSeconds),
    targetSeconds:data.keyTargetSeconds
   };
   nextKeyEstimate = data.keyTime + .95;
  }
  self.postMessage(result);
 }
 catch{self.postMessage({id:data.id,error:data.wholeSong?'Could not analyze this audio file. Try another file.':'Audio analysis failed. Stop listening and try again.'});}
};
