import {SHARP,FLAT,QUALITIES,SCALES,TEMPLATES,chordName,noteName,guitarVoicing,synthesize,KEY_FRAME_STRIDE} from './engine.js?v=CHORDROOM_RELEASE';
const $=id=>document.getElementById(id),worker=new Worker('./worker.js?v=CHORDROOM_RELEASE',{type:'module'});
let installPrompt=null;
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./service-worker.js',{scope:'./',updateViaCache:'none'}).catch(error=>console.error('Offline setup could not start:',error)));
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;$('install').classList.remove('hidden');});
window.addEventListener('appinstalled',()=>{installPrompt=null;$('install').classList.add('hidden');});
$('install').onclick=async()=>{
 if(!installPrompt)return;
 installPrompt.prompt();
 const {outcome}=await installPrompt.userChoice;
 installPrompt=null;
 if(outcome==='accepted')$('install').classList.add('hidden');
};
const tuningDefault=[40,45,50,55,59,64];
let tuning=[...tuningDefault],flats=false,mode='off',context=null,stream=null,source=null,capture=null,silent=null,previewContext=null,previewSource=null,selectedLibraryChord=null,previewGeneration=0,scaleContext=null,scaleSource=null,scaleGeneration=0,selectedScale=null;
let busy=false,generation=0,active=null,pending='',streak=0,lastGood=0,lastSeenName='',lastSeenAt=0,demoTimer=null,tab='listen',starting=false;
let levels=Array(75).fill(0),lastLevel=0,diagramKey='',history=[];
let keyFrameIndex=0,keyCandidates=[],lastKeyResult='';
try{const saved=JSON.parse(localStorage.getItem('chordroom.history.v1')||'[]');if(Array.isArray(saved))history=saved.filter(h=>h&&typeof h.name==='string'&&h.name.length<60&&Number.isFinite(h.at)&&Array.isArray(h.notes)).slice(0,100);}catch{}
const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!=null)el.textContent=text;return el;};
function save(){try{localStorage.setItem('chordroom.history.v1',JSON.stringify(history));}catch{$('history').title='Browser storage unavailable; history lasts for this page only.';}}
function renderHistory(){
 const container=$('history');container.replaceChildren();
 if(!history.length){container.append(make('p','empty-copy','A fresh page. Play something.'));return;}
 for(const item of history){const el=make('div','history-item');el.append(make('strong','',item.name),make('span','',new Date(item.at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'})));el.title=item.notes.filter(n=>typeof n==='string').join(' · ');container.append(el);}
}
function record(chord,notes){
 const name=chordName(chord,flats),now=Date.now();
 if(name===lastSeenName&&now-lastSeenAt<3500){lastSeenAt=now;return;}
 lastSeenName=name;lastSeenAt=now;
 history.unshift({name,at:now,notes:notes.map(n=>noteName(n.midi,flats,true))});history=history.slice(0,100);save();renderHistory();
}
for(let i=0;i<12;i++){
 const col=make('div','chroma-col'),bar=make('div','chroma-bar'),fill=make('i');bar.append(fill);col.append(bar,make('span','',SHARP[i]));$('chroma').append(col);
 $('library-root').append(new Option(SHARP[i],i));
 $('scale-root').append(new Option(SHARP[i],i));
}
QUALITIES.forEach(([suffix,name],i)=>$('library-quality').append(new Option((suffix||'Major')+' · '+name,i)));
const scaleGroups=new Map();
for(const definition of SCALES){if(!scaleGroups.has(definition.family)){const group=document.createElement('optgroup');group.label=definition.family;$('scale-kind').append(group);scaleGroups.set(definition.family,group);}scaleGroups.get(definition.family).append(new Option(definition.name,definition.id));}
$('coverage').textContent=`${TEMPLATES.length} chord templates · 12 roots`;
$('template-count').textContent=String(TEMPLATES.length);
function showError(message){
 const error=$(tab==='key'?'key-error':'error');
 error.textContent=message;
 error.classList.toggle('hidden',!message);
}
function showMode(){
 $('state').textContent=mode==='mic'?'LISTENING':mode==='demo'?'DEMO AUDIO':'MIC OFF';$('state').className='state '+(mode==='mic'?'live':mode==='demo'?'demo':'');
 $('start').replaceChildren(make('span','mic-icon',mode==='mic'?'■':'◉'),document.createTextNode(mode==='mic'?'Stop listening':'Start listening'));
 $('key-start').textContent=mode==='mic'&&tab==='key'?'Stop listening':'Start listening';
 $('demo').textContent=mode==='demo'?'Stop demo':'Try a demo';
 $('source-label').textContent=mode==='mic'?'LISTENING TO YOUR MICROPHONE':mode==='demo'?'SYNTHETIC GUITAR DEMO':'READY WHEN YOU ARE';
}
function resetReading(message){
 active=null;pending='';streak=0;lastGood=0;lastLevel=0;levels.fill(0);
 $('chord').textContent='—';$('chord').classList.remove('long');$('quality').textContent=mode==='off'?'Your next chord starts here.':'Waiting for a clear chord.';$('confidence').classList.add('hidden');$('status').textContent=message;
 $('notes').replaceChildren(make('span','empty-copy','Detected pitches will appear here.'));$('note-count').textContent='Waiting for sound';$('alternatives').replaceChildren(make('p','empty-copy','Alternative chord names will appear as you play.'));
 for(const col of $('chroma').children)col.firstChild.firstChild.style.height='0';
 if(tab==='listen')drawDiagram(null);
}
function sendFrame(samples){
 const message={id:generation,samples,gate:Number($('gate').value)};
 if(tab==='key'){
  const frame=keyFrameIndex++;
  if(frame%KEY_FRAME_STRIDE!==0)return;
  message.keyTime=frame*1024/12000;
  message.keyTargetSeconds=Number($('key-duration').value);
 }
 if(busy||mode==='off')return;
 busy=true;
 worker.postMessage(message,[samples.buffer]);
}

function keyName({root,mode}){return noteName(root,flats)+' '+mode;}

function renderKeyResult(){
 const names=keyCandidates.map(keyName);
 const signature=names.join('|');
 if(signature===lastKeyResult)return;
 lastKeyResult=signature;
 $('key-name').textContent=names[0]??'—';
 $('key-options').replaceChildren(...names.slice(1).map(name=>make('li','alternative',name)));
 $('key-alternatives').classList.toggle('hidden',names.length<2);
}

function showKeyStatus(label,message){
 $('key-label').textContent=label;
 if($('key-status').textContent!==message)$('key-status').textContent=message;
}

function updateKeyReading({db,peak,keyEstimate}){
 const clipping=peak>.98;
 const level=Math.max(0,Math.min(100,(db+70)/65*100));
 $('key-level').textContent=`${Math.round(db)} dBFS${clipping?' · clipping':''}`;
 $('key-meter-fill').style.width=level+'%';
 $('key-meter-fill').style.background=clipping?'var(--orange)':'var(--accent)';
 if(!keyEstimate||keyEstimate.targetSeconds!==Number($('key-duration').value))return;

 const {seconds,recentMusic,candidates,targetSeconds}=keyEstimate;
 if(candidates.length){
  keyCandidates=candidates;
  renderKeyResult();
  const possible=candidates.length>1;
  const message=possible
   ? `${keyName(candidates[0])} is the closest match so far. Keep listening to narrow it down.`
   : `${keyName(candidates[0])} fits the recent music. Keep listening to follow changes.`;
  showKeyStatus(possible?'Closest match':'Likely key',message);
  return;
 }

 const label=keyCandidates.length?'Last estimate':'Key estimate';
 if(!recentMusic){
  showKeyStatus(label,'Waiting for music. Move closer to the sound or check the microphone input.');
 }else if(seconds<targetSeconds){
  const message=`Listening for the key. Gathering music (${Math.floor(seconds)} of about ${targetSeconds} seconds).`;
  showKeyStatus(label,message);
 }else{
  showKeyStatus(label,'No clear key yet. Try a section with a melody or several different chords.');
 }
}
worker.onerror=()=>{busy=false;stop();showError('The audio analysis worker could not start. Reload the page in current Chrome or Edge.');};
worker.onmessage=({data})=>{
 if(data.id!==generation)return;busy=false;if(mode==='off')return;
 if(data.error){stop();showError(data.error);return;}
 if(tab==='key'){updateKeyReading(data);return;}
 const {db,peak,notes,chroma,candidates,tonality}=data;
 lastLevel=Math.max(0,Math.min(1,(db+70)/65));$('level-label').textContent=`${Math.round(db)} dBFS${peak>.98?' · clipping':''}`;$('meter-fill').style.width=`${lastLevel*100}%`;
 $('meter-fill').style.background=peak>.98?'var(--orange)':'var(--accent)';
 if(tab!=='listen')return;
 for(let i=0;i<12;i++)$('chroma').children[i].firstChild.firstChild.style.height=`${chroma[i]*100}%`;
 $('notes').replaceChildren();
 for(const note of notes.slice(0,12)){const el=make('span','note-pill',noteName(note.midi,flats));el.append(make('small','',Math.floor(note.midi/12)-1));el.title=`${Math.round(note.cents)>0?'+':''}${Math.round(note.cents)} cents relative to A=440 Hz`;$('notes').append(el);}
 if(!notes.length)$('notes').append(make('span','empty-copy','Waiting for pitched sound.'));
 $('note-count').textContent=notes.length?`${notes.length} estimated pitches`:'Waiting for sound';
 const best=candidates[0],clear=best&&best.similarity>=.79&&best.missing===0&&tonality>.58;
 if(!clear){
  pending='';streak=0;
  if(performance.now()-lastGood>900){active=null;$('chord').textContent='—';$('quality').textContent=notes.length===1?'One note. Try a chord.':db<Number($('gate').value)?'Let’s hear your guitar.':'Finding the harmony…';$('confidence').classList.add('hidden');$('alternatives').replaceChildren(make('p','empty-copy','No clear chord match yet.'));drawDiagram(null);}
  $('status').textContent=peak>.98?'Input is clipping. Move the guitar farther from the mic.':db<Number($('gate').value)?'Play a chord and let it ring.':notes.length===1?'A chord needs at least two distinct notes.':'Try a cleaner strum, or lower nearby music.';return;
 }
 const key=`${best.root}:${best.suffix}:${best.bass}`;
 if(key===pending)streak++;else{pending=key;streak=1;}
 const required={fast:1,balanced:3,stable:6}[$('response').value];
 if(streak<required){$('status').textContent='Let it ring. Settling on a reading…';return;}
 active=best;lastGood=performance.now();const name=chordName(best,flats);
 $('chord').textContent=name;$('chord').classList.toggle('long',name.length>5);$('quality').textContent=best.quality+(best.bass!=null&&best.bass!==best.root?' · '+noteName(best.bass,flats)+' in the bass':'');
 const match=Math.min(99,Math.round(best.similarity*tonality*100));$('confidence').classList.remove('hidden');$('confidence-value').textContent=`${match}%`;$('confidence-fill').style.width=`${match}%`;
 const ambiguous=candidates[1]&&best.score-candidates[1].score<.04;
 $('status').textContent=peak>.98?'Input is clipping. Move a little farther from the mic.':mode==='demo'?'Demo sound is running through the live analysis engine.':ambiguous?'More than one name fits. See other possibilities below.':'A clear match. Keep playing.';
 $('alternatives').replaceChildren();
 for(const alt of candidates.slice(1,4)){const el=make('div','alternative');el.append(make('strong','',chordName(alt,flats)),make('span','',Math.round(alt.similarity*100)+'% fit'+(alt.missing?' · missing tone':'')));$('alternatives').append(el);}
 drawDiagram(best);if(mode==='mic')record(best,notes);
};
async function stop(message='Microphone off. Start listening when you’re ready.'){
 generation++;mode='off';starting=false;busy=false;clearTimeout(demoTimer);demoTimer=null;
 if(capture){capture.port.onmessage=null;capture.disconnect();capture=null;}if(source){source.disconnect();source=null;}if(silent){silent.disconnect();silent=null;}
 if(stream){for(const track of stream.getTracks())track.stop();stream=null;}
 const old=context;context=null;
 showMode();
 if(tab==='key'){
  showKeyStatus(keyCandidates.length?'Last estimate':'Key estimate',message);
  $('key-level').textContent='No input';
  $('key-meter-fill').style.width='0';
 }else{
  resetReading(message);
  $('level-label').textContent='No input';
  $('meter-fill').style.width='0';
 }
 if(old)await old.close().catch(()=>{});
}
async function startMic(){
 if(starting){starting=false;await stop('Microphone request canceled.');return;}if(mode==='mic'){await stop();return;}
 const findingKey=tab==='key';
 showError('');
 const cleanup=stop();
 const request=++generation;
 starting=true;
 const permissionMessage='Allow microphone access if your browser asks. You can cancel this request.';
 if(findingKey){
  keyFrameIndex=0;
  keyCandidates=[];
  renderKeyResult();
  $('key-start').textContent='Cancel microphone request';
  showKeyStatus('Key estimate',permissionMessage);
 }else{
  $('start').textContent='Cancel microphone request';
  $('status').textContent=permissionMessage;
 }
 $('state').textContent='CONNECTING';
 const timeout=async(promise,message)=>{let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(message)),30000);})]);}finally{clearTimeout(timer);}};
 try{
  await cleanup;
  if(request!==generation)return;
  if(!window.isSecureContext)throw new Error('Open this app over HTTPS or localhost to enable the microphone.');
  if(!navigator.mediaDevices?.getUserMedia)throw new Error('Microphone access is unavailable. Open this page directly in current Chrome or Edge.');
  const newContext=new AudioContext();context=newContext;
  await timeout(newContext.resume(),'Audio could not start. Open the app directly in Chrome or Edge, then try again.');
  if(request!==generation)return;
  const permission=navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false,channelCount:1},video:false}).then(s=>{if(request!==generation)s.getTracks().forEach(t=>t.stop());return s;});
  const newStream=await timeout(permission,'Still waiting for microphone permission. Allow access in your browser, or open the app directly in Chrome or Edge.');
  if(request!==generation){newStream.getTracks().forEach(t=>t.stop());return;}
  stream=newStream;await context.audioWorklet.addModule('./capture.js?v=CHORDROOM_RELEASE');
  if(request!==generation)return;
  source=context.createMediaStreamSource(stream);capture=new AudioWorkletNode(context,'chord-capture');silent=context.createGain();silent.gain.value=0;
  source.connect(capture).connect(silent).connect(context.destination);
  capture.port.onmessage=({data})=>sendFrame(data);
  stream.getAudioTracks()[0].onended=()=>stop('Microphone disconnected. Reconnect it and start listening again.');
  context.onstatechange=()=>{if(context?.state==='suspended'&&mode==='mic')stop('Audio was paused by the browser. Start listening to resume.');};
  mode='mic';showMode();
  if(findingKey)showKeyStatus('Key estimate','Play music near your microphone. The first estimate needs a few seconds.');
  else resetReading('Play a chord and let it ring briefly.');
 }catch(error){
  if(request===generation){await stop();const messages={NotAllowedError:'Microphone permission was blocked. Allow microphone access in the browser’s site settings, then start again.',NotFoundError:'No microphone was found. Connect or enable a microphone, then try again.',NotReadableError:'The microphone is busy or unavailable. Check your Windows microphone settings and other audio apps.'};showError(messages[error.name]||error.message||'Could not start the microphone. Try Chrome or Edge.');}
 }finally{if(request===generation)starting=false;}
}
async function demo(){
 if(mode==='demo'){await stop();return;}if(starting)return;
 showError('');
 const cleanup=stop(),demoGeneration=++generation;
 mode='demo';showMode();resetReading('A generated C · Am · F · G progression. Microphone is off.');
 await cleanup;
 if(demoGeneration!==generation)return;
 try{context=new AudioContext();await context.resume();}catch{if(demoGeneration===generation){await stop();showError('Audio playback could not start. Try again.');}return;}
 if(demoGeneration!==generation)return;
 const sequence=[[48,52,55,60,64],[45,52,57,60,64],[41,48,53,57,60,65],[43,47,50,55,59,67]];
 let index=0;
 const play=()=>{
  if(mode!=='demo')return;const samples=synthesize(sequence[index++%sequence.length],{duration:2.7}),buffer=context.createBuffer(1,samples.length,12000);buffer.copyToChannel(samples,0);
  const output=context.createBufferSource();output.buffer=buffer;const gain=context.createGain();gain.gain.value=.5;output.connect(gain).connect(context.destination);output.start();
  let offset=0;
  const frame=()=>{if(mode!=='demo')return;if(offset+8192<=samples.length){sendFrame(samples.slice(offset,offset+8192));offset+=1024;demoTimer=setTimeout(frame,1024/12);}else demoTimer=setTimeout(play,180);};
  demoTimer=setTimeout(frame,683);
 };play();
}
function drawSignal(){
 const canvas=$('signal'),width=canvas.clientWidth,ratio=window.devicePixelRatio||1;
 if(canvas.width!==Math.round(width*ratio)||canvas.height!==70*ratio){canvas.width=Math.round(width*ratio);canvas.height=70*ratio;}
 const c=canvas.getContext('2d');c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,width,70);
 levels.shift();levels.push(mode==='off'?0:lastLevel);
 const w=width/levels.length;
 for(let i=0;i<levels.length;i++){const h=mode==='off'?2:Math.max(2,levels[i]*45);c.fillStyle=mode==='demo'?'#e6ad7d':'#a9d8ba';c.globalAlpha=mode==='off'?.28:.35+.65*i/levels.length;c.beginPath();c.roundRect(i*w+1,35-h/2,Math.max(1,w-3),h,2);c.fill();}c.globalAlpha=1;
}
setInterval(drawSignal,85);drawSignal();
function drawDiagram(chord){
 const key=chord?`${chord.root}:${chord.suffix}:${chord.bass}:${tuning}:${flats}`:'empty';if(key===diagramKey)return;diagramKey=key;
 const voicing=chord?guitarVoicing(chord,tuning):null;
 $('voicing-name').textContent=chord?chordName(chord,flats):'Find your shape';
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 220 208');svg.setAttribute('role','img');svg.setAttribute('aria-label',voicing?`${chordName(chord,flats)} guitar diagram. Frets low to high: ${voicing.frets.map(f=>f<0?'muted':f).join(', ')}`:'Empty guitar chord diagram');
 const add=(tag,attrs,text)=>{const el=document.createElementNS(ns,tag);for(const [k,v]of Object.entries(attrs))el.setAttribute(k,v);if(text!=null)el.textContent=text;svg.append(el);};
 const frets=voicing?.frets||[-1,-1,-1,-1,-1,-1],positive=frets.filter(f=>f>0),base=positive.length&&Math.max(...positive)>4?Math.min(...positive):1;
 for(let f=0;f<=5;f++)add('line',{x1:35,y1:41+f*27,x2:185,y2:41+f*27,stroke:'#627568','stroke-width':f===0&&base===1?4:1});
 for(let s=0;s<6;s++){
  const x=35+s*30;add('line',{x1:x,y1:41,x2:x,y2:176,stroke:'#627568','stroke-width':1.5-s*.15});
  if(voicing){if(frets[s]<=0)add('text',{x,y:28,fill:'#a4b5aa','font-size':17,'text-anchor':'middle'},frets[s]<0?'×':'○');else{const y=41+(frets[s]-base+.5)*27;add('circle',{cx:x,cy:y,r:10,fill:'#b8e8c9'});add('text',{x,y:y+4,fill:'#14221b','font-size':11,'text-anchor':'middle'},frets[s]);}}
  add('text',{x,y:199,fill:'#a4b5aa','font-size':11,'text-anchor':'middle'},noteName(tuning[s],flats));
 }
 if(base>1)add('text',{x:15,y:60,fill:'#a4b5aa','font-size':11,'text-anchor':'middle'},base+'fr');
 $('fretboard').replaceChildren(svg);
 $('voicing-caption').textContent=chord?(voicing?'One suggested shape · numbers are frets, ○ is open, × is muted.':'No full six-string shape found in this search. Try a partial voicing.'):'A possible fingering appears with your chord.';
 $('tuning-display').textContent=tuning.map(n=>noteName(n,flats)).join(' · ');
}
function library(){
 const root=Number($('library-root').value),[suffix,quality,intervals]=QUALITIES[Number($('library-quality').value)];
 const chord={root,suffix,quality,pcs:intervals.map(i=>(i+root)%12)};
 selectedLibraryChord=chord;stopChordPreview();$('library-audio-status').textContent='';
 $('library-name').textContent=chordName(chord,flats);$('library-notes').textContent=chord.pcs.map(p=>noteName(p,flats)).join(' · ');drawDiagram(chord);
 $('notes').replaceChildren(...chord.pcs.map(p=>make('span','note-pill',noteName(p,flats))));$('note-count').textContent=`${chord.pcs.length} template tones`;
 for(let i=0;i<12;i++)$('chroma').children[i].firstChild.firstChild.style.height=chord.pcs.includes(i)?'100%':'0';
 $('alternatives').replaceChildren(make('p','empty-copy','Return to the live listener for audio-based alternatives.'));
}
function stopChordPreview(){
 previewGeneration++;
 if(previewSource){const playing=previewSource;previewSource=null;playing.onended=null;try{playing.stop();}catch{}playing.disconnect();}
 if(previewContext){const audio=previewContext;previewContext=null;audio.close().catch(()=>{});}
 const button=$('library-play');if(button){button.textContent='Play chord';button.setAttribute('aria-pressed','false');}
}
async function playChordPreview(){
 if(previewSource){stopChordPreview();return;}
 const chord=selectedLibraryChord,voicing=chord&&guitarVoicing(chord,tuning);
 const bass=40+((chord.bass??chord.root)-4+12)%12;
 const pitches=voicing?voicing.frets.flatMap((fret,string)=>fret<0?[]:[tuning[string]+fret]):chord.pcs.map(pc=>(pc-(chord.bass??chord.root)+12)%12).sort((a,b)=>a-b).map((interval,index)=>bass+interval+(index>=4?12:0));
 if(!pitches.length)return;
 const token=++previewGeneration,button=$('library-play');button.disabled=true;$('library-audio-status').textContent='';
 try{
  const audio=new AudioContext();previewContext=audio;await audio.resume();
  if(token!==previewGeneration){await audio.close().catch(()=>{});return;}
  const samples=synthesize(pitches,{rate:audio.sampleRate,duration:2.8}),buffer=audio.createBuffer(1,samples.length,audio.sampleRate);buffer.copyToChannel(samples,0);
  const playback=audio.createBufferSource(),gain=audio.createGain();playback.buffer=buffer;gain.gain.value=.75;playback.connect(gain).connect(audio.destination);previewSource=playback;
  playback.onended=()=>{if(previewSource===playback)stopChordPreview();};
  button.textContent='Stop preview';button.setAttribute('aria-pressed','true');playback.start();
 }catch(error){stopChordPreview();$('library-audio-status').textContent='Preview could not start. Check your audio output and try again.';}
 finally{button.disabled=false;}
}
function stopScalePreview(){
 scaleGeneration++;
 if(scaleSource){const playing=scaleSource;scaleSource=null;playing.onended=null;try{playing.stop();}catch{}playing.disconnect();}
 if(scaleContext){const audio=scaleContext;scaleContext=null;audio.close().catch(()=>{});}
 const button=$('scale-play');if(button){button.textContent='Play scale';button.setAttribute('aria-pressed','false');}
}
function renderScaleBoard(scale){
 const board=$('scale-board'),offsets=scale.intervals;board.replaceChildren();
 board.append(make('span','scale-grid-heading','String'));
 for(let fret=0;fret<=12;fret++)board.append(make('span','scale-grid-heading',String(fret)));
 for(let string=0;string<tuning.length;string++){
  board.append(make('span','scale-string-label',noteName(tuning[string],flats,true)));
  for(let fret=0;fret<=12;fret++){
   const midi=tuning[string]+fret,pitch=midi%12,interval=(pitch-scale.root+12)%12,degree=offsets.indexOf(interval),cell=make('span','scale-fret-cell');
   if(degree>=0){cell.classList.add('has-scale-note');cell.title=`${degree===0?'Root':`Scale degree ${degree+1}`} · ${noteName(midi,flats,true)} · string ${string+1}, fret ${fret}`;cell.setAttribute('aria-label',cell.title);cell.append(make('span',degree===0?'scale-dot scale-root':'scale-dot',degree===0?'R':String(degree+1)));}
   else{cell.setAttribute('aria-hidden','true');cell.textContent='·';}
   board.append(cell);
  }
 }
}
function renderScale(){
 stopScalePreview();
 const root=Number($('scale-root').value),definition=SCALES.find(scale=>scale.id===$('scale-kind').value)||SCALES[0];
 selectedScale={...definition,root,pcs:definition.intervals.map(interval=>(root+interval)%12)};
 const rootName=noteName(root,flats);
 $('scale-name').textContent=`${rootName} ${definition.name}`;$('scale-description').textContent=definition.description;
 $('scale-notes').replaceChildren(...selectedScale.pcs.map((pitch,index)=>{
  const note=make('span',index===0?'scale-note scale-note-root':'scale-note');note.append(make('strong','',noteName(pitch,flats)),make('small','',String(index+1)));return note;
 }));
 const steps=definition.intervals.map((interval,index)=>(definition.intervals[index+1]??12)-interval),stepNames={1:'H',2:'W',3:'m3',4:'M3',5:'P4',6:'TT'};
 $('scale-steps').textContent=`Step pattern: ${steps.map(step=>stepNames[step]||`${step} semitones`).join(' · ')} · H = half step, W = whole step.`;
 renderScaleBoard(selectedScale);
 if(definition.mode){
  const majorSteps=[0,2,4,5,7,9,11],majorRoot=(root-majorSteps[definition.mode-1]+12)%12,majorName=noteName(majorRoot,flats);
  $('scale-mode-guide').textContent=`${definition.name.split(' · ')[0]} is mode ${definition.mode} of ${majorName} major. It uses the same notes as ${majorName} major, starting on ${rootName}. ${definition.description}`;
 }else $('scale-mode-guide').textContent=definition.description;
}
async function playScalePreview(){
 if(scaleSource){stopScalePreview();return;}
 if(!selectedScale)return;
 const token=++scaleGeneration,button=$('scale-play'),base=48+selectedScale.root;
 button.disabled=true;$('scale-audio-status').textContent='';
 try{
  const audio=new AudioContext();scaleContext=audio;await audio.resume();
  if(token!==scaleGeneration){await audio.close().catch(()=>{});return;}
  const pitches=[...selectedScale.intervals.map(interval=>base+interval),base+12],rate=audio.sampleRate,noteSamples=pitches.map(pitch=>synthesize([pitch],{rate,duration:.31})),spacing=Math.round(rate*.36),samples=new Float32Array(spacing*(noteSamples.length-1)+noteSamples.at(-1).length);
  noteSamples.forEach((note,index)=>samples.set(note,index*spacing));
  const buffer=audio.createBuffer(1,samples.length,rate);buffer.copyToChannel(samples,0);
  const playback=audio.createBufferSource(),gain=audio.createGain();playback.buffer=buffer;gain.gain.value=.8;playback.connect(gain).connect(audio.destination);scaleSource=playback;
  playback.onended=()=>{if(scaleSource===playback)stopScalePreview();};
  button.textContent='Stop scale';button.setAttribute('aria-pressed','true');playback.start();
 }catch(error){stopScalePreview();$('scale-audio-status').textContent='Scale preview could not start. Check your audio output and try again.';}
 finally{button.disabled=false;}
}
const tabs=['listen','library','scales','key'];
function setTab(next){
 if(next===tab)return;
 if(mode!=='off'||starting)stop('Listening stopped when you switched tabs.');
 if(tab==='library')stopChordPreview();
 if(tab==='scales')stopScalePreview();
 tab=next;
 for(const id of tabs){
  const button=$(id+'-tab'), selected=id===next;
  button.setAttribute('aria-selected',String(selected));
  button.classList.toggle('active',selected);
  button.tabIndex=selected?0:-1;
  $(button.getAttribute('aria-controls')).classList.toggle('hidden',!selected);
 }
 const workspace=document.querySelector('.workspace');
 workspace.classList.toggle('scales-mode',next==='scales');
 workspace.classList.toggle('key-mode',next==='key');
 if(next==='listen')resetReading('Start listening, then play a chord into your microphone.');
 if(next==='library')library();
 if(next==='scales')renderScale();
 if(next==='key')renderKeyResult();
}
for(const id of tabs){
 const button=$(id+'-tab');
 button.onclick=()=>setTab(id);
 button.onkeydown=event=>{
  const current=tabs.indexOf(id);
  const destinations={ArrowRight:(current+1)%tabs.length,ArrowLeft:(current+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1};
  if(!Object.hasOwn(destinations,event.key))return;
  event.preventDefault();
  const next=tabs[destinations[event.key]];
  setTab(next);
  $(next+'-tab').focus();
 };
}
$('library-root').onchange=library;$('library-quality').onchange=library;
$('library-play').onclick=playChordPreview;
$('scale-root').onchange=renderScale;$('scale-kind').onchange=renderScale;$('scale-play').onclick=playScalePreview;
$('start').onclick=startMic;$('key-start').onclick=startMic;$('demo').onclick=demo;
$('key-duration').onchange=()=>{
 if(mode==='mic'&&tab==='key'){
  showKeyStatus(keyCandidates.length?'Last estimate':'Key estimate','Updating the listening time…');
 }
};
$('response').onchange=()=>{pending='';streak=0;};
$('spelling').onchange=()=>{
 flats=$('spelling').value==='flat';const names=flats?FLAT:SHARP;
 for(let i=0;i<12;i++){$('chroma').children[i].lastChild.textContent=names[i];$('library-root').options[i].text=names[i];}
 if(tab==='library')library();else if(tab==='scales')renderScale();else if(tab==='key')renderKeyResult();else if(active){$('chord').textContent=chordName(active,flats);drawDiagram(active);}else drawDiagram(null);
};
$('gate').oninput=()=>{$('gate-value').textContent=$('gate').value.replace('-','−')+' dB';};
function customTuning(){
 const parts=$('custom-tuning').value.trim().split(/[\s,]+/),pitches=parts.map(p=>{const m=/^([A-Ga-g])([#b♯♭]?)([1-6])$/.exec(p);if(!m)return NaN;return ({C:0,D:2,E:4,F:5,G:7,A:9,B:11}[m[1].toUpperCase()])+(m[2]==='#'||m[2]==='♯'?1:m[2]==='b'||m[2]==='♭'?-1:0)+(Number(m[3])+1)*12;});
 const valid=pitches.length===6&&pitches.every(n=>Number.isFinite(n)&&n>=28&&n<=88);
 $('custom-error').textContent=valid?'Tuning applied.':'Enter six pitches, for example E2 A2 D3 G3 B3 E4.';
 if(valid){tuning=pitches;diagramKey='';if(tab==='library')library();else if(tab==='scales')renderScale();else drawDiagram(active);}
}
$('tuning').onchange=()=>{const custom=$('tuning').value==='custom';$('custom-tuning-row').classList.toggle('hidden',!custom);if(custom)customTuning();else{tuning=$('tuning').value.split(',').map(Number);if(tab==='library')library();else if(tab==='scales')renderScale();else drawDiagram(active);}};
$('custom-tuning').oninput=customTuning;
$('clear').onclick=()=>{history=[];lastSeenName='';save();renderHistory();};
$('export').onclick=()=>{
 const blob=new Blob([JSON.stringify({app:'Chordroom',exportedAt:new Date().toISOString(),chords:history},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=make('a');link.href=url;link.download='chordroom-session.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$('about').onclick=()=>$('about-dialog').showModal();$('close-about').onclick=()=>$('about-dialog').close();
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(mode!=='off'||starting)stop('Listening stopped while the tab was hidden. Start again when you’re ready.');if(previewSource)stopChordPreview();if(scaleSource)stopScalePreview();}});
window.addEventListener('pagehide',()=>{generation++;stopChordPreview();stopScalePreview();for(const t of stream?.getTracks()||[])t.stop();context?.close().catch(()=>{});});
renderHistory();drawDiagram(null);showMode();
