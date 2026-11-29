export const SHARP = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
export const FLAT = ['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B'];
export const QUALITIES = [
 ['', 'major', [0,4,7]], ['m','minor',[0,3,7]], ['5','power chord',[0,7]],
 ['7','dominant seventh',[0,4,7,10]], ['maj7','major seventh',[0,4,7,11]], ['m7','minor seventh',[0,3,7,10]],
 ['dim','diminished',[0,3,6]], ['dim7','diminished seventh',[0,3,6,9]], ['m7♭5','half diminished',[0,3,6,10]],
 ['aug','augmented',[0,4,8]], ['sus2','suspended second',[0,2,7]], ['sus4','suspended fourth',[0,5,7]],
 ['6','sixth',[0,4,7,9]], ['m6','minor sixth',[0,3,7,9]], ['add9','added ninth',[0,2,4,7]],
 ['m(add9)','minor added ninth',[0,2,3,7]], ['9','dominant ninth',[0,2,4,7,10]],
 ['maj9','major ninth',[0,2,4,7,11]], ['m9','minor ninth',[0,2,3,7,10]],
 ['11','dominant eleventh',[0,2,4,5,7,10]], ['m11','minor eleventh',[0,2,3,5,7,10]],
 ['13','dominant thirteenth',[0,2,4,7,9,10]], ['maj13','major thirteenth',[0,2,4,7,9,11]],
 ['m13','minor thirteenth',[0,2,3,7,9,10]], ['6/9','sixth added ninth',[0,2,4,7,9]],
 ['7sus4','seventh suspended fourth',[0,5,7,10]], ['9sus4','ninth suspended fourth',[0,2,5,7,10]],
 ['7♭9','seventh flat ninth',[0,1,4,7,10]], ['7♯9','seventh sharp ninth',[0,3,4,7,10]],
 ['7♯11','seventh sharp eleventh',[0,4,6,7,10]], ['7♭13','seventh flat thirteenth',[0,4,7,8,10]],
 ['maj7♯11','major seventh sharp eleventh',[0,4,6,7,11]], ['m(maj7)','minor major seventh',[0,3,7,11]],
 ['aug7','augmented seventh',[0,4,8,10]], ['aug(maj7)','augmented major seventh',[0,4,8,11]],
 ['add11','added eleventh',[0,4,5,7]], ['m(add11)','minor added eleventh',[0,3,5,7]],
 ['7♭5','seventh flat fifth',[0,4,6,10]], ['maj7♭5','major seventh flat fifth',[0,4,6,11]],
 ['m(maj9)','minor major ninth',[0,2,3,7,11]], ['maj11','major eleventh',[0,2,4,5,7,11]],
 ['7♭9♭5','seventh flat ninth flat fifth',[0,1,4,6,10]], ['7♯9♯5','seventh sharp ninth sharp fifth',[0,3,4,8,10]]
];
export const SCALES = [
 {id:'ionian',name:'Ionian · major',family:'Modes of the major scale',intervals:[0,2,4,5,7,9,11],mode:1,description:'The familiar major scale: bright and settled.'},
 {id:'dorian',name:'Dorian',family:'Modes of the major scale',intervals:[0,2,3,5,7,9,10],mode:2,description:'Minor-sounding, with a brighter natural sixth.'},
 {id:'phrygian',name:'Phrygian',family:'Modes of the major scale',intervals:[0,1,3,5,7,8,10],mode:3,description:'Minor-sounding, with a distinctive lowered second.'},
 {id:'lydian',name:'Lydian',family:'Modes of the major scale',intervals:[0,2,4,6,7,9,11],mode:4,description:'Major-sounding, with a raised fourth and a floating feel.'},
 {id:'mixolydian',name:'Mixolydian',family:'Modes of the major scale',intervals:[0,2,4,5,7,9,10],mode:5,description:'Major-sounding, with a lowered seventh; common in blues and rock.'},
 {id:'aeolian',name:'Aeolian · natural minor',family:'Modes of the major scale',intervals:[0,2,3,5,7,8,10],mode:6,description:'The natural minor scale: a familiar darker sound.'},
 {id:'locrian',name:'Locrian',family:'Modes of the major scale',intervals:[0,1,3,5,6,8,10],mode:7,description:'A diminished, unsettled sound; useful to recognize.'},
 {id:'major-pentatonic',name:'Major pentatonic',family:'Common scales',intervals:[0,2,4,7,9],description:'A five-note major scale often used for melodies and lead guitar.'},
 {id:'minor-pentatonic',name:'Minor pentatonic',family:'Common scales',intervals:[0,3,5,7,10],description:'A five-note minor scale used widely in rock and blues.'},
 {id:'blues',name:'Blues scale',family:'Common scales',intervals:[0,3,5,6,7,10],description:'Minor pentatonic with an added passing tone, often called the blue note.'},
 {id:'harmonic-minor',name:'Harmonic minor',family:'Common scales',intervals:[0,2,3,5,7,8,11],description:'Natural minor with a raised seventh that pulls toward the root.'},
 {id:'melodic-minor',name:'Melodic minor',family:'Common scales',intervals:[0,2,3,5,7,9,11],description:'Jazz melodic minor, with a raised sixth and seventh.'},
 {id:'whole-tone',name:'Whole tone',family:'Common scales',intervals:[0,2,4,6,8,10],description:'Six evenly spaced notes, each a whole step apart.'},
 {id:'chromatic',name:'Chromatic',family:'Common scales',intervals:[0,1,2,3,4,5,6,7,8,9,10,11],description:'All twelve notes, moving one half-step at a time.'}
];
export const TEMPLATES = QUALITIES.flatMap(([suffix,quality,intervals]) => Array.from({length:12},(_,root)=>({root,suffix,quality,pcs:intervals.map(i=>(i+root)%12)})));
export const noteName=(midi,flats=false,octave=false)=>(flats?FLAT:SHARP)[((midi%12)+12)%12]+(octave?Math.floor(midi/12)-1:'');
export const frequency=m=>440*2**((m-69)/12);
export const chordName=(chord,flats=false)=>noteName(chord.root,flats)+chord.suffix+(chord.bass!=null&&chord.bass!==chord.root?'/'+noteName(chord.bass,flats):'');

const KEY_TONICS = {
 major:['C','D♭','D','E♭','E','F','F♯','G','A♭','A','B♭','B'],
 minor:['C','C♯','D','D♯','E','F','F♯','G','G♯','A','B♭','B']
};
const KEY_SCALES = {
 major:SCALES.find(scale=>scale.id==='ionian').intervals,
 minor:SCALES.find(scale=>scale.id==='aeolian').intervals
};
const NATURAL_LETTERS = 'CDEFGAB';
const ROMAN_DEGREES = ['I','II','III','IV','V','VI','VII'];
const TRIAD_SUFFIXES = {'4:7':'','3:7':'m','3:6':'dim','4:8':'aug'};

export function keyName({root,mode}, flats=false) {
 let tonic=KEY_TONICS[mode][root];
 if(flats && mode==='major' && root===6)tonic='G♭';
 if(flats && mode==='minor' && root===3)tonic='E♭';
 return tonic+' '+mode;
}

function spellScale(pitches, tonicLetter) {
 return pitches.map((pitch,index)=>{
  const letterIndex=(tonicLetter+index)%7;
  const difference=(pitch-KEY_SCALES.major[letterIndex]+18)%12-6;
  const accidental=difference<0?'♭'.repeat(-difference):'♯'.repeat(difference);
  return NATURAL_LETTERS[letterIndex]+accidental;
 });
}

function buildTriads(pitches, names) {
 return pitches.map((root,index)=>{
  const third=(index+2)%7, fifth=(index+4)%7;
  const intervals=[third,fifth].map(degree=>(pitches[degree]-root+12)%12);
  const suffix=TRIAD_SUFFIXES[intervals.join(':')];
  const roman=ROMAN_DEGREES[index];
  return {
   root,
   suffix,
   label:names[index]+suffix,
   degree:suffix==='dim'?roman.toLowerCase()+'°':suffix==='m'?roman.toLowerCase():roman+(suffix==='aug'?'+':''),
   notes:[names[index],names[third],names[fifth]]
  };
 });
}

export function chordsInKey(key, flats=false) {
 const tonicLetter=NATURAL_LETTERS.indexOf(keyName(key,flats)[0]);
 const pitches=KEY_SCALES[key.mode].map(interval=>(key.root+interval)%12);
 return buildTriads(pitches,spellScale(pitches,tonicLetter));
}

function parentMajorKey(root, mode) {
 return {root:(root-KEY_SCALES.major[mode-1]+12)%12,mode:'major'};
}

export function scaleHarmony(root, scale, flats=false) {
 if(scale.intervals.length!==7)return null;

 // The major scale modes use the letter spellings of their parent key.
 const parentMajor=scale.mode
  ? keyName(parentMajorKey(root,scale.mode),flats)
  : null;
 const key=parentMajor??keyName({root,mode:'minor'},flats);
 const tonicLetter=(NATURAL_LETTERS.indexOf(key[0])+(scale.mode??1)-1)%7;
 const pitches=scale.intervals.map(interval=>(root+interval)%12);
 const notes=spellScale(pitches,tonicLetter);
 return {chords:buildTriads(pitches,notes),notes,parentMajor};
}

export function scaleKeySignature(root, scale, flats=false) {
 const minorVariant=scale.id==='harmonic-minor'||scale.id==='melodic-minor';
 const pentatonic=scale.id==='major-pentatonic'||scale.id==='minor-pentatonic';
 if(!scale.mode&&!minorVariant&&!pentatonic)return null;

 const key=scale.mode?parentMajorKey(root,scale.mode):{
  root,mode:scale.id==='major-pentatonic'?'major':'minor'
 };
 const name=keyName(key,flats);
 const tonicLetter=NATURAL_LETTERS.indexOf(name[0]);
 const pitches=KEY_SCALES[key.mode].map(interval=>(key.root+interval)%12);
 const signatureNotes=spellScale(pitches,tonicLetter);
 const sharps=signatureNotes.some(note=>note.endsWith('♯'));
 const symbol=sharps?'♯':'♭';
 const order=sharps?'FCGDAEB':'BEADGCF';
 const marks=Array.from(order,letter=>letter+symbol).filter(note=>signatureNotes.includes(note));
 const basis=scale.mode===6?signatureNotes[5]+' minor':name;
 let scaleNotes=null, extra=[];
 if(pentatonic){
  scaleNotes=scale.intervals.map(interval=>signatureNotes[pitches.indexOf((root+interval)%12)]);
 }
 if(minorVariant){
  const notes=spellScale(scale.intervals.map(interval=>(root+interval)%12),tonicLetter);
  extra=notes.filter((note,index)=>note!==signatureNotes[index]).map(note=>note.length===1?note+'♮':note);
 }
 return {basis,marks,scaleNotes,extra};
}

function interpolatePeriod(lag, left, center, right) {
 const curvature = left - 2 * center + right;
 const offset = curvature > 0 ? Math.min(.5, Math.max(-.5, (left - right) / (2 * curvature))) : 0;
 return lag + offset;
}

// YIN's normalized difference identifies the first strong repetition.
// https://doi.org/10.1121/1.1458024
export function detectTunerPitch(samples, gate = -56, rate = 12000) {
 const minLag = Math.floor(rate / 1450);
 const maxLag = Math.ceil(rate / 36);
 const length = Math.min(2400, samples.length - maxLag - 1);
 if (length < maxLag * 2) return null;
 const start = samples.length - length - maxLag - 1;

 let sum = 0;
 let energy = 0;
 for (let i = start; i < samples.length; i++) {
  sum += samples[i];
  energy += samples[i] ** 2;
 }
 const count = samples.length - start;
 if (energy / count - (sum / count) ** 2 < 10 ** (gate / 10)) return null;

 const differenceAt = lag => {
  let sum = 0;
  for (let i = start; i < start + length; i++) {
   const delta = samples[i] - samples[i + lag];
   sum += delta * delta;
  }
  return sum;
 };
 const differences = new Float64Array(maxLag + 2);
 const normalized = new Float64Array(maxLag + 2);
 normalized[0] = 1;
 let total = 0;
 for (let lag = 1; lag <= maxLag + 1; lag++) {
  const difference = differenceAt(lag);
  differences[lag] = difference;
  total += difference;
  normalized[lag] = total ? difference * lag / total : 1;
  const middle = lag - 1;
  if (middle < minLag || normalized[middle] >= .16 ||
      normalized[middle] > normalized[middle - 1] || normalized[middle] > normalized[lag]) continue;

  let period = interpolatePeriod(middle, differences[middle - 1], differences[middle], difference);
  // A longer span reduces the effect of sample rounding on high notes.
  const cycles = Math.ceil((rate / 130) / period);
  if (cycles > 1) {
   const expected = Math.round(cycles * period);
   const radius = Math.min(Math.floor(period * .4), Math.ceil(cycles * .5) + 1);
   let bestLag = expected;
   let bestDifference = differenceAt(expected);
   for (let candidate = expected - radius; candidate <= expected + radius; candidate++) {
    const value = differenceAt(candidate);
    if (value < bestDifference) {
     bestLag = candidate;
     bestDifference = value;
    }
   }
   if (Math.abs(bestLag - expected) < radius) {
    period = interpolatePeriod(bestLag, differenceAt(bestLag - 1), bestDifference, differenceAt(bestLag + 1)) / cycles;
   }
  }
  const hz = rate / period;
  return hz >= 36 && hz <= 1450 ? hz : null;
 }
 return null;
}

export function rankChords(chroma,bass=null){
 const total=chroma.reduce((a,b)=>a+b,0), max=Math.max(...chroma);
 if(total<1e-8)return [];
 const active=chroma.map(v=>v>=max*.19?v:0), norm=Math.sqrt(active.reduce((a,v)=>a+v*v,0));
 return TEMPLATES.map(t=>{
  let dot=0,missing=0;for(const p of t.pcs){dot+=active[p];if(active[p]<max*.13)missing++;}
  const similarity=dot/(norm*Math.sqrt(t.pcs.length));
  const score=similarity-missing*.095+(bass===t.root?.012:0);
  return {...t,bass:bass!=null&&t.pcs.includes(bass)?bass:null,score,similarity,missing};
 }).sort((a,b)=>b.score-a.score).slice(0,5);
}

function fft(real,imag){
 const n=real.length;
 for(let i=1,j=0;i<n;i++){let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j){[real[i],real[j]]=[real[j],real[i]];}}
 for(let len=2;len<=n;len<<=1){const angle=-2*Math.PI/len,wr0=Math.cos(angle),wi0=Math.sin(angle);
  for(let i=0;i<n;i+=len){let wr=1,wi=0;for(let j=0;j<len/2;j++){
   const u=i+j,v=u+len/2,tr=wr*real[v]-wi*imag[v],ti=wr*imag[v]+wi*real[v];
   real[v]=real[u]-tr;imag[v]=imag[u]-ti;real[u]+=tr;imag[u]+=ti;
   const nw=wr*wr0-wi*wi0;wi=wr*wi0+wi*wr0;wr=nw;
  }}
 }
}
export class Detector{
 constructor(size=8192,sampleRate=12000){
  this.size=size;this.sampleRate=sampleRate;
  this.window=Float64Array.from({length:size},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(size-1)));
 }
 analyze(samples,gate=-56,{keyMode=false}={}){
  if(samples.length!==this.size)throw new Error('Incorrect analysis frame size');
  let power=0,peak=0,mean=0;for(const s of samples){power+=s*s;mean+=s;peak=Math.max(peak,Math.abs(s));}
  const db=20*Math.log10(Math.max(1e-9,Math.sqrt(power/samples.length)));
  const empty={db,peak,chroma:Array(12).fill(0),notes:[],candidates:[],tonality:0};
  if(db<gate)return empty;
  mean/=samples.length;const re=Float64Array.from(samples,(v,i)=>(v-mean)*this.window[i]),im=new Float64Array(this.size);fft(re,im);
  const mag=Float64Array.from({length:this.size/2},(_,i)=>Math.hypot(re[i],im[i]));
  const max=Math.max(...mag),peaks=[];let bandPower=0;
  const minimumMidi=keyMode?28:36;
  const firstBin=Math.ceil((keyMode?38:60)*this.size/this.sampleRate);
  for(let i=firstBin;i<Math.min(mag.length,4500*this.size/this.sampleRate);i++)bandPower+=mag[i]*mag[i];
  for(let i=firstBin;i<Math.min(mag.length-2,4500*this.size/this.sampleRate);i++){
   if(mag[i]<=mag[i-1]||mag[i]<mag[i+1]||mag[i]<max*.018)continue;
   const a=Math.log(Math.max(1e-12,mag[i-1])),b=Math.log(mag[i]),c=Math.log(Math.max(1e-12,mag[i+1]));
   const offset=.5*(a-c)/(a-2*b+c),f=(i+Math.max(-.5,Math.min(.5,offset)))*this.sampleRate/this.size;
   peaks.push({f,amp:mag[i]/max,bin:i});
  }
  peaks.sort((a,b)=>b.amp-a.amp);peaks.splice(100);peaks.sort((a,b)=>a.f-b.f);
  if(peaks.length<(keyMode?1:2))return empty;
  const occupied=new Set();for(const p of peaks)for(let offset=-2;offset<=2;offset++)occupied.add(p.bin+offset);
  let tonalPower=0;for(const bin of occupied)tonalPower+=(mag[bin]||0)**2;
  // Broadband noise can accidentally resemble harmonic families. Require
  // spectral energy to be concentrated in narrow peaks before naming notes.
  if(tonalPower/Math.max(1e-12,bandPower)<.6)return empty;
  // Harmonic dictionary + nonnegative coordinate descent: explain overtones
  // with their fundamental before converting the recovered notes to chroma.
  const columns=[];
  for(let midi=minimumMidi;midi<=88;midi++){
   const f=frequency(midi),fund=peaks.find(p=>Math.abs(1200*Math.log2(p.f/f))<42);
   if(!fund||fund.amp<.025)continue;
   const tuned=fund.f,values=new Float64Array(peaks.length);let norm=0;
   for(let j=0;j<peaks.length;j++){
    const ratio=peaks[j].f/tuned,h=Math.round(ratio);if(h<1||h>12)continue;
    const cents=1200*Math.log2(ratio/h),width=Math.max(14,1400/(tuned*h));
    if(Math.abs(cents)>Math.min(45,width*2.5))continue;
    const v=Math.exp(-.5*(cents/width)**2)/h**1.15;values[j]=v;norm+=v*v;
   }
   columns.push({midi,values,norm,amp:0,f:tuned});
  }
  const residual=Float64Array.from(peaks,p=>p.amp);
  for(let iteration=0;iteration<22;iteration++)for(const col of columns){
   let dot=0;for(let j=0;j<peaks.length;j++)dot+=col.values[j]*residual[j];
   const updated=Math.max(0,col.amp+(dot-.012)/col.norm),delta=updated-col.amp;col.amp=updated;
   for(let j=0;j<peaks.length;j++)residual[j]-=delta*col.values[j];
  }
  const strongest=Math.max(0,...columns.map(c=>c.amp));
  const notes=columns.filter(c=>c.amp>Math.max(.065,strongest*.14)).map(c=>({midi:c.midi,strength:c.amp/strongest,cents:1200*Math.log2(c.f/frequency(c.midi))}));
  const chroma=Array(12).fill(0);for(const n of notes)chroma[n.midi%12]+=n.strength**.65;
  const chromaMax=Math.max(...chroma,1e-9);for(let i=0;i<12;i++)chroma[i]/=chromaMax;
  const energy=peaks.reduce((s,p)=>s+p.amp*p.amp,0),left=residual.reduce((s,v)=>s+Math.max(0,v)**2,0);
  const tonality=Math.max(0,1-left/Math.max(1e-9,energy));
  const bass=notes.filter(n=>n.strength>.22).sort((a,b)=>a.midi-b.midi)[0]?.midi%12;
  const candidates=!keyMode&&notes.length>=2&&tonality>.52?rankChords(chroma,bass):[];
  return {db,peak,chroma,notes,candidates,tonality};
 }
}

// Krumhansl and Kessler's tone profiles, in semitone order from the tonic.
const KEY_PROFILES = {
 major: [6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88],
 minor: [6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17]
};
export const KEY_FRAME_STRIDE = 3;
export const KEY_FILE_SAMPLE_RATE = 12000;
const KEY_HISTORY_SECONDS = 90;
const KEY_FRAME_SECONDS = KEY_FRAME_STRIDE * 1024 / 12000;

function centeredUnit(values) {
 const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
 const centered = values.map(value => value - mean);
 const length = Math.hypot(...centered);
 return centered.map(value => length ? value / length : 0);
}

const KEY_CANDIDATES = Object.entries(KEY_PROFILES).flatMap(([mode, profile]) => {
 const weights = centeredUnit(profile);
 return Array.from({length:12}, (_, root) => ({
  root, mode, weights: weights.map((_, pitch) => weights[(pitch - root + 12) % 12])
 }));
});

function keyEvidence({notes, tonality}) {
  if (!notes.length || tonality < .58) return null;
  const pitches = Array(12).fill(0);
  let bass = null;
  for (const {midi, strength} of notes) {
   const pitch = midi % 12;
   pitches[pitch] = Math.max(pitches[pitch], strength ** .8);
   if (midi <= 57 && strength >= .35 && (bass === null || midi < bass)) bass = midi;
  }
  const total = pitches.reduce((sum, weight) => sum + weight, 0);
  return {pitches: pitches.map(weight => weight / total), bass};
}

function keyTotals() {
 return {chroma: Array(12).fill(0), bass: Array(12).fill(0), bassWeight: 0, seconds: 0};
}

function addKeyEvidence(totals, frame, seconds, weight = 1) {
  frame.pitches.forEach((strength, pitch) => totals.chroma[pitch] += strength * weight);
  if (frame.bass !== null) {
   totals.bass[frame.bass % 12] += weight;
   totals.bassWeight += weight;
  }
  totals.seconds += seconds;
}

function rankKeyEvidence({chroma,bass,bassWeight}) {
  // A held chord or a few repeated notes rarely establish a key.
  const strongest = Math.max(...chroma);
  if (!strongest || chroma.filter(strength => strength >= strongest * .18).length < 5) return [];

  const pitches = centeredUnit(chroma);
  return KEY_CANDIDATES.map(({root, mode, weights}) => {
   const correlation = pitches.reduce((sum, strength, pitch) => sum + strength * weights[pitch], 0);
   const tonicInBass = bassWeight ? bass[root] / bassWeight : 0;
   return {root, mode, score: correlation + .23 * tonicInBass};
  }).sort((a, b) => b.score - a.score);
}

function closestKeyCandidates(ranked) {
  const best = ranked[0];
  return best?.score >= .64 ? ranked.filter(key => best.score - key.score <= .11).slice(0, 3) : [];
}

export class KeyTracker {
 constructor() {
  this.frames = [];
 }

 observe(frame, time) {
  this.frames = this.frames.filter(frame => time - frame.time < KEY_HISTORY_SECONDS);
  const evidence = keyEvidence(frame);
  if(evidence)this.frames.push({time,...evidence});
 }

 estimate(time, targetSeconds = 8) {
  const windowSeconds = Math.max(24, targetSeconds * 1.5);
  const frames = this.frames.filter(frame => time - frame.time < windowSeconds);
  const seconds = Math.min(windowSeconds, frames.length * KEY_FRAME_SECONDS);
  const recentMusic = !!frames.length && time - frames.at(-1).time <= 2.5;
  if (seconds < targetSeconds || !recentMusic) return {seconds, recentMusic, candidates: []};

  const totals=keyTotals();
  for (const frame of frames) {
   const weight = 1 - .65 * (time - frame.time) / windowSeconds;
   addKeyEvidence(totals,frame,KEY_FRAME_SECONDS,weight);
  }
  return {seconds,recentMusic,candidates:closestKeyCandidates(rankKeyEvidence(totals))};
 }
}

export function analyzeWholeSong(samples, gate = -56, reportProgress = () => {}) {
 const rate=KEY_FILE_SAMPLE_RATE, detector=new Detector(8192,rate);
 const step=6144, sectionSeconds=20, duration=samples.length/rate;
 const endOffset=samples.length-detector.size;
 const frameCount=endOffset<0?0:Math.ceil(endOffset/step)+1;
 const totals=keyTotals();
 const sections=Array.from({length:Math.ceil(duration/sectionSeconds)},keyTotals);
 let reported=-1;

 for(let index=0;index<frameCount;index++){
  const offset=frameCount===1?0:Math.round(index*endOffset/(frameCount-1));
  const frame=detector.analyze(samples.subarray(offset,offset+detector.size),gate,{keyMode:true});
  const evidence=keyEvidence(frame);
  if(evidence){
   const seconds=duration/frameCount;
   const section=Math.floor((offset+detector.size/2)/rate/sectionSeconds);
   addKeyEvidence(totals,evidence,seconds);
   addKeyEvidence(sections[section],evidence,seconds);
  }
  if(endOffset>0){
   const progress=Math.floor(offset/endOffset*100);
   if(progress>reported){reportProgress(progress);reported=progress;}
  }
 }
 if(reported<100)reportProgress(100);
 const candidates=totals.seconds>=8?closestKeyCandidates(rankKeyEvidence(totals)):[];
 const main=candidates[0];
 const changes=[];
 sections.forEach((section,index)=>{
  if(section.seconds<12)return;
  const [first,second]=rankKeyEvidence(section);
  if(!first||first.score<.70||first.score-second.score<.10)return;
  if(main?.root===first.root&&main.mode===first.mode)return;

  const start=index*sectionSeconds, end=Math.min(duration,start+sectionSeconds);
  const previous=changes.at(-1);
  if(previous?.end===start&&previous.root===first.root&&previous.mode===first.mode){
   previous.end=end;
  }else{
   changes.push({start,end,root:first.root,mode:first.mode});
  }
 });
 return {duration,candidates,changes};
}

export const STANDARD_GUITAR_TUNING=[40,45,50,55,59,64];

export function guitarVoicings(chord,tuning=STANDARD_GUITAR_TUNING,limit=1){
 const allowed=new Set(chord.pcs);
 if(allowed.size>tuning.length)return [];
 const results=[];
 const desiredBass=chord.bass??chord.root;
 // Each fretted shape is visited only in the window that starts at its lowest fret.
 for(let base=1;base<=14;base++){
  const choices=tuning.map(note=>[-1,...Array.from({length:6},(_,index)=>index===0?0:base+index-1)
   .filter(fret=>fret<=14&&allowed.has((note+fret)%12))]);
  const visit=(s,frets,mask,count,min,max)=>{
   if(s===tuning.length){
    if(count<Math.min(allowed.size,3))return;
    if(min===Infinity?base!==1:min!==base)return;
    if(chord.pcs.some(pitch=>!(mask&(1<<pitch))))return;
    const sounding=frets.flatMap((fret,index)=>fret<0?[]:[tuning[index]+fret]);
    const bass=Math.min(...sounding)%12;
    if(chord.bass!=null&&bass!==desiredBass)return;

    // A single index barre can cover the lowest fret where it crosses only
    // sounding strings at that fret or higher. Count the rest individually.
    let fretted=0,barreRun=0,barreNotes=0,internalMutes=0;
    const first=frets.findIndex(fret=>fret>=0),last=frets.findLastIndex(fret=>fret>=0);
    for(let string=first;string<=last;string++){
     const fret=frets[string];
     if(fret<0)internalMutes++;
     if(fret<=0)barreRun=0;
     else{
      fretted++;
      if(fret===min)barreRun++;
      barreNotes=Math.max(barreNotes,barreRun);
     }
    }
    const barre=barreNotes>1;
    const fingers=fretted-Math.max(0,barreNotes-1);
    if(fingers>4)return;
    const span=fretted?max-min:0;
    const score=(bass!==desiredBass?35:0)+fingers*.9+(barre?1.3:0)+span*1.2+
     (fretted?min*.28:0)+internalMutes*2.8-count*.85;
    if(results.length===limit&&score>=results.at(-1).score)return;
    results.push({frets:[...frets],score,bass});
    results.sort((a,b)=>a.score-b.score);
    if(results.length>limit)results.pop();
    return;
   }
   for(const f of choices[s])visit(s+1,[...frets,f],f<0?mask:mask|(1<<((tuning[s]+f)%12)),count+(f>=0),f>0?Math.min(min,f):min,f>0?Math.max(max,f):max);
  };visit(0,[],0,0,Infinity,0);
 }
 return results;
}

export function guitarVoicing(chord,tuning){
 return guitarVoicings(chord,tuning)[0]??null;
}

export function synthesize(midis,{rate=12000,duration=2,noise=0,detune=0}={}){
 const out=new Float32Array(Math.ceil(duration*rate));let seed=1234567;
 for(let i=0;i<out.length;i++){
  const t=i/rate;let y=0;
  for(let s=0;s<midis.length;s++){
   const age=t-s*.012;if(age<0)continue;const f=frequency(midis[s])*2**(detune/1200);
   for(let h=1;h<=10;h++)y+=Math.sin(2*Math.PI*f*h*age+.13*h*s)*Math.exp(-age*(1.05+h*.11))*(1-Math.exp(-age*1000))/h**1.15;
  }
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  out[i]=y*.12/Math.sqrt(midis.length)+(seed/4294967296*2-1)*noise;
 }return out;
}
