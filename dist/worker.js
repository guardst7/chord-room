import {Detector} from './engine.js';
const detector=new Detector();
self.onmessage=({data})=>{
 try{self.postMessage({id:data.id,...detector.analyze(data.samples,data.gate)});}
 catch{self.postMessage({id:data.id,error:'Audio analysis failed. Stop listening and try again.'});}
};
