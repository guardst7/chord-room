import {SHARP,FLAT,QUALITIES,SCALES,TEMPLATES,STANDARD_GUITAR_TUNING,chordName,noteName,guitarVoicing,synthesize,frequency,KEY_FRAME_STRIDE,KEY_FILE_SAMPLE_RATE,chordsInKey,scaleHarmony,scaleKeySignature,keyName as formatKeyName} from './engine.js?v=CHORDROOM_RELEASE';
import {createFretMap} from './fret-map.js?v=CHORDROOM_RELEASE';
import {createCapoHelper} from './capo.js?v=CHORDROOM_RELEASE';
import {createCircleOfFifths} from './circle-of-fifths.js?v=CHORDROOM_RELEASE';
import {guitarShapePitches,libraryGuitarShapes} from './guitar-shapes.js?v=CHORDROOM_RELEASE';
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
let tuning=[...STANDARD_GUITAR_TUNING],flats=false,mode='off',context=null,stream=null,source=null,capture=null,silent=null,previewContext=null,previewSource=null,previewGeneration=0,scaleContext=null,scaleSource=null,scaleGeneration=0,selectedScale=null;
let selectedLibraryChord=null,libraryShapes=[],libraryShapeKey='';
let busy=false,generation=0,active=null,pending='',streak=0,lastGood=0,lastSeenName='',lastSeenAt=0,demoTimer=null,tab='listen',starting=false;
let levels=Array(75).fill(0),lastLevel=0,diagramKey='',history=[];
let keyFrameIndex=0,keyCandidates=[],lastKeyResult='';
let pinnedKey=null,lastChordSet='',libraryChordSpelling=null;
let keyFileJob=null,keyFileResult=null,keyFilePinned=null,lastFileChanges='';
const pickFileMessage='Choose an audio file, then select Analyze whole song.';
let keyFileMessage=pickFileMessage;
let captureInput=null;
let tunerPitch=null,tunerCandidate=null,tunerQuietFrames=0;
let scaleAnimationFrame=null,highlightedScaleNote=null;
const fretMap=createFretMap();
const capoHelper=createCapoHelper();
try{const saved=JSON.parse(localStorage.getItem('chordroom.history.v1')||'[]');if(Array.isArray(saved))history=saved.filter(h=>h&&typeof h.name==='string'&&h.name.length<60&&Number.isFinite(h.at)&&Array.isArray(h.notes)).slice(0,100);}catch{}
const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!=null)el.textContent=text;return el;};
const circle=createCircleOfFifths({
 openScale(root,scaleId){
  $('scale-root').value=String(root);
  $('scale-kind').value=scaleId;
  setTab('scales');
  $('scales-tab').focus();
 },
 renderChords:chords=>renderChordChoices('circle-chords',chords)
});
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
 const error=$({key:'key-error',tuner:'tuner-error'}[tab]??'error');
 error.textContent=message;
 error.classList.toggle('hidden',!message);
}
function selectedAudioInput(){
 if(tab==='listen')return $('chord-input').value;
 if(tab==='key')return $('key-input').value;
 return 'microphone';
}
function listeningPrompt(){
 if(selectedAudioInput()==='device')return 'Start listening, then share the tab or system audio playing music.';
 return tab==='key'
  ? 'Start listening, then play music near your microphone.'
  : 'Start listening, then play a chord into your microphone.';
}
function showMode(){
 const listening=mode==='live';
 const deviceSelected=selectedAudioInput()==='device';
 const fileSelected=tab==='key'&&usingKeyFile();
 $('state').textContent=fileSelected?(keyFileJob?'ANALYZING':'AUDIO FILE'):listening?'LISTENING':mode==='demo'?'DEMO AUDIO':deviceSelected?'AUDIO OFF':'MIC OFF';
 $('state').className='state '+(listening?'live':mode==='demo'?'demo':'');
 $('start').replaceChildren(make('span','mic-icon',listening?'■':'◉'),document.createTextNode(listening?'Stop listening':'Start listening'));
 $('key-start').textContent=listening&&tab==='key'?'Stop listening':'Start listening';
 $('tuner-start').textContent=listening&&tab==='tuner'?'Stop tuning':'Start tuning';
 $('demo').textContent=mode==='demo'?'Stop demo':'Try a demo';
 const liveSource=captureInput==='device'?'LISTENING TO DEVICE AUDIO':'LISTENING TO YOUR MICROPHONE';
 $('source-label').textContent=listening?liveSource:mode==='demo'?'SYNTHETIC GUITAR DEMO':'READY WHEN YOU ARE';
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
 if(tab==='tuner')message.tuner=true;
 if(busy||mode==='off')return;
 busy=true;
 worker.postMessage(message,[samples.buffer]);
}

function setTunerStatus(message){
 const status=$('tuner-status');
 if(status.textContent!==message)status.textContent=message;
}

function renderTuner(){
 const needle=$('tuner-needle');
 $('tuner-meter').classList.remove('in-tune');
 if(tunerPitch===null){
  $('tuner-note').textContent='—';
  $('tuner-frequency').textContent='Waiting for a note';
  needle.classList.add('hidden');
  return;
 }

 const selected=$('tuner-target').value;
 const detected=noteName(Math.round(tunerPitch),flats,true);
 let target=Math.round(tunerPitch);
 if(selected==='auto'){
  target=tuning.reduce((nearest,note)=>Math.abs(tunerPitch-note)<Math.abs(tunerPitch-nearest)?note:nearest);
 }else if(selected!=='chromatic'){
  target=tuning[Number(selected)];
 }
 const cents=Math.round((tunerPitch-target)*100);
 const targetName=noteName(target,flats,true);
 $('tuner-note').textContent=detected;
 const measured=frequency(tunerPitch).toFixed(1)+' Hz';
 if(selected!=='chromatic'&&Math.abs(cents)>(selected==='auto'?150:250)){
  $('tuner-frequency').textContent=measured;
  needle.classList.add('hidden');
  setTunerStatus(selected==='auto'
   ? 'Select the string you’re tuning, then pluck it again.'
   : `Check the string. You played ${detected}. The target is ${targetName}.`);
  return;
 }

 const deviation=(cents>0?'+':'')+cents+' cents';
 $('tuner-frequency').textContent=`${measured} · ${deviation} · Target ${targetName}`;
 needle.style.left=(50+Math.min(50,Math.max(-50,cents)))+'%';
 needle.classList.remove('hidden');
 const inTune=Math.abs(cents)<=4;
 $('tuner-meter').classList.toggle('in-tune',inTune);
 setTunerStatus(inTune?`${targetName} is in tune.`:cents<0?`Tune up toward ${targetName}.`:`Tune down toward ${targetName}.`);
}

function resetTuner(message){
 tunerPitch=null;
 tunerCandidate=null;
 tunerQuietFrames=0;
 renderTuner();
 setTunerStatus(message);
}

function updateTuner(hz){
 if(!hz){
  tunerCandidate=null;
  if(++tunerQuietFrames===6)resetTuner('Pluck one open string and let it ring.');
  return;
 }
 tunerQuietFrames=0;
 const midi=69+12*Math.log2(hz/440);
 if(tunerPitch!==null&&Math.abs(midi-tunerPitch)<.35){
  tunerPitch=tunerPitch*.6+midi*.4;
  tunerCandidate=null;
 }else{
  // Wait for two consistent readings before switching notes.
  if(tunerCandidate===null||Math.abs(midi-tunerCandidate)>.25){
   tunerCandidate=midi;
   return;
  }
  tunerPitch=(midi+tunerCandidate)/2;
  tunerCandidate=null;
 }
 renderTuner();
}

function populateTunerTargets(){
 const control=$('tuner-target');
 const selected=control.value;
 const strings=tuning.map((note,index)=>new Option(`String ${6-index} · ${noteName(note,flats,true)}`,String(index)));
 control.replaceChildren(new Option('Auto · nearest string','auto'),new Option('Chromatic · nearest note','chromatic'),...strings);
 control.value=selected||'auto';
}

function keyName(key){return formatKeyName(key,flats);}

function openLibraryChord(chord){
 clearLibraryChordSpelling();
 libraryChordSpelling=chord;
 $('library-root').value=String(chord.root);
 $('library-quality').value=String(QUALITIES.findIndex(([suffix])=>suffix===chord.suffix));
 setTab('library');
 $('library-tab').focus();
}

function renderChordChoices(listId,chords){
 const items=chords.map(chord=>{
  const item=make('li');
  const button=make('button','chord-choice');
  button.type='button';
  button.setAttribute('aria-label',`Open ${chord.label} in Chord library`);
  button.append(make('span','chord-degree',chord.degree),make('strong','',chord.label));
  button.onclick=()=>openLibraryChord(chord);
  item.append(button);
  return item;
 });
 $(listId).replaceChildren(...items);
}

function renderKeyChords(){
 const file=usingKeyFile();
 const pinned=file?keyFilePinned:pinnedKey;
 const key=pinned??visibleKeyCandidates()[0];
 $('key-chords').classList.toggle('hidden',!key);
 if(!key)return;

 const name=keyName(key);
 const isPinned=Boolean(pinned);
 const follow=$('key-follow');
 const followLabel=file?(keyFileResult?.candidates.length?'Show main key':'Clear key selection'):isPinned?'Follow detected key':'Pin this key';
 follow.classList.toggle('hidden',file&&!isPinned);
 const scaleName=key.mode==='minor'?name.replace(' minor',' natural minor'):name;
 const summary=`${scaleName} · ${isPinned?(file?'Selected':'Pinned'):file?'Whole song':'Following the estimate'}`;
 if(follow.textContent!==followLabel)follow.textContent=followLabel;
 if($('key-chords-summary').textContent!==summary)$('key-chords-summary').textContent=summary;
 if(lastChordSet===name)return;
 lastChordSet=name;

 renderChordChoices('key-chord-list',chordsInKey(key,flats));
}

function usingKeyFile(){return $('key-input').value==='file';}
function visibleKeyCandidates(){return usingKeyFile()?(keyFileResult?.candidates??[]):keyCandidates;}
function selectKeyToExplore(key){
 if(usingKeyFile())keyFilePinned=key;
 else pinnedKey=key;
 renderKeyResult();
}

function renderKeyResult(){
 const candidates=visibleKeyCandidates();
 const selected=usingKeyFile()?keyFilePinned:pinnedKey;
 const names=candidates.map(keyName);
 const signature=names.join('|');
 if(signature!==lastKeyResult){
  lastKeyResult=signature;
  $('key-name').textContent=names[0]??'—';
  const options=candidates.slice(1).map((key,index)=>{
   const item=make('li');
   const button=make('button','alternative key-option',names[index+1]);
   button.type='button';
   button.setAttribute('aria-label',`Explore chords in ${names[index+1]}`);
   button.onclick=()=>selectKeyToExplore(key);
   item.append(button);
   return item;
  });
  $('key-options').replaceChildren(...options);
  $('key-alternatives').classList.toggle('hidden',names.length<2);
 }
 Array.from($('key-options').children).forEach((item,index)=>{
  const key=candidates[index+1];
  item.firstElementChild.setAttribute('aria-pressed',String(selected?.root===key.root&&selected.mode===key.mode));
 });
 renderKeyChords();
 renderFileKeyChanges();
}

function timeLabel(seconds){
 const whole=Math.floor(seconds);
 return Math.floor(whole/60)+':'+String(whole%60).padStart(2,'0');
}

function renderFileKeyChanges(){
 const changes=usingKeyFile()?(keyFileResult?.changes??[]):[];
 $('key-file-changes').classList.toggle('hidden',!changes.length);
 const labels=changes.map(key=>`${timeLabel(key.start)}–${timeLabel(key.end)} · ${keyName(key)}`);
 const signature=labels.join('|');
 if(signature===lastFileChanges)return;
 lastFileChanges=signature;
 const list=changes.map((key,index)=>{
  const item=make('li');
  const button=make('button','alternative key-option',labels[index]);
  button.type='button';
  button.onclick=()=>selectKeyToExplore(key);
  item.append(button);
  return item;
 });
 $('key-file-change-list').replaceChildren(...list);
}

function showKeyStatus(label,message){
 $('key-label').textContent=label;
 if($('key-status').textContent!==message)$('key-status').textContent=message;
}

function showAudioInput(panel){
 const deviceSelected=$(`${panel}-input`).value==='device';
 $(`${panel}-input-label`).textContent=deviceSelected?'DEVICE AUDIO INPUT':'MICROPHONE INPUT';
 $(`${panel}-device-help`).classList.toggle('hidden',!deviceSelected);
 if(panel==='key'){
  const file=usingKeyFile();
  for(const id of ['key-live-signal','key-start','key-duration-field','key-help'])$(id).classList.toggle('hidden',file);
  $('key-file-controls').classList.toggle('hidden',!file);
 }
}

function updateFileKeyControls(){
 const button=$('key-file-start');
 button.textContent=keyFileJob?'Cancel analysis':'Analyze whole song';
 button.disabled=!keyFileJob&&!$('key-file').files.length;
 if(tab==='key'&&usingKeyFile()){
  showMode();
  showKeyStatus(keyFileResult?.candidates.length?'Likely main key':'Whole song analysis',keyFileMessage);
 }
}

function endFileKeyJob(message){
 keyFileJob?.worker?.terminate();
 keyFileJob=null;
 keyFileMessage=message;
 $('key-file-progress').classList.add('hidden');
 updateFileKeyControls();
}

async function decodeSongFile(file,job){
 const bytes=await file.arrayBuffer();
 if(keyFileJob!==job)return null;
 const offline=new OfflineAudioContext(1,1,KEY_FILE_SAMPLE_RATE);
 const decoded=await offline.decodeAudioData(bytes);
 if(keyFileJob!==job)return null;
 if(decoded.duration>15*60)throw new Error('Choose a track that is 15 minutes or shorter.');

 const samples=new Float32Array(decoded.length);
 for(let channel=0;channel<decoded.numberOfChannels;channel++){
  const data=decoded.getChannelData(channel);
  for(let index=0;index<samples.length;index++)samples[index]+=data[index]/decoded.numberOfChannels;
 }
 return samples;
}

async function analyzeKeyFile(){
 if(keyFileJob){
  endFileKeyJob('Analysis canceled. Choose Analyze whole song to try again.');
  return;
 }
 const file=$('key-file').files[0];
 if(!file)return;
 showError('');
 if(typeof OfflineAudioContext==='undefined'){
  showError('This browser cannot analyze audio files. Try a current browser or select a live audio source.');
  return;
 }
 if(!file.size||file.size>64*1024*1024){
  showError('Choose a nonempty audio file no larger than 64 MB.');
  return;
 }

 const job={worker:null};
 keyFileJob=job;
 keyFileResult=null;
 keyFilePinned=null;
 keyFileMessage='Reading audio file…';
 renderKeyResult();
 updateFileKeyControls();
 const progress=$('key-file-progress');
 progress.removeAttribute('value');
 progress.classList.remove('hidden');

 try{
  const samples=await decodeSongFile(file,job);
  if(keyFileJob!==job)return;
  const scanner=new Worker('./worker.js?v=CHORDROOM_RELEASE',{type:'module'});
  job.worker=scanner;
  keyFileMessage='Analyzing the whole song…';
  progress.value=0;
  updateFileKeyControls();
  const fail=message=>{
   if(keyFileJob!==job)return;
   endFileKeyJob('Choose an audio file to try again.');
   showError(message);
  };
  scanner.onerror=()=>fail('The audio scanner could not start. Reload Chordroom and try again.');
  scanner.onmessage=({data})=>{
   if(keyFileJob!==job)return;
   if(data.error){fail(data.error);return;}
   if(data.progress!==undefined){progress.value=data.progress;return;}
   keyFileResult=data.wholeSong;
   const summary=keyFileResult.candidates.length
    ? 'Explore the chords in the detected key below.'
    : 'No clear main key. Try a file with more sustained melody or chords.';
   endFileKeyJob(`Analyzed ${timeLabel(keyFileResult.duration)}. ${summary}`);
   renderKeyResult();
  };
  scanner.postMessage({wholeSong:true,samples,gate:Number($('gate').value)},[samples.buffer]);
 }catch(error){
  if(keyFileJob!==job)return;
  endFileKeyJob('Choose an audio file to try again.');
  showError(error.name==='EncodingError'?'Your browser couldn’t decode this file. Try an MP3 or WAV.':error.message||'Could not read this audio file.');
 }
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
  const hint=captureInput==='device'
   ? 'Play music in the tab or through the system audio you shared.'
   : 'Move closer to the sound or check the microphone input.';
  showKeyStatus(label,'Waiting for music. '+hint);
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
 if(tab==='tuner'){updateTuner(data.tunerPitch);return;}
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
 const deviceAudio=captureInput==='device';
 const quiet=db<Number($('gate').value);
 const clippingMessage=deviceAudio?'Shared audio is clipping. Try lowering the volume in the player.':'Input is clipping. Move the guitar farther from the mic.';
 if(!clear){
  pending='';streak=0;
  if(performance.now()-lastGood>900){
   active=null;
   $('chord').textContent='—';
   $('quality').textContent=quiet
    ? (deviceAudio?'Waiting for shared audio.':'Let’s hear your guitar.')
    : notes.length===1?'One note. Try a chord.':'Finding the harmony…';
   $('confidence').classList.add('hidden');
   $('alternatives').replaceChildren(make('p','empty-copy','No clear chord match yet.'));
   drawDiagram(null);
  }
  if(peak>.98)$('status').textContent=clippingMessage;
  else if(quiet)$('status').textContent=deviceAudio?'Play music from the source you shared.':'Play a chord and let it ring.';
  else if(notes.length===1)$('status').textContent='A chord needs at least two distinct notes.';
  else $('status').textContent=deviceAudio?'Try a passage with clearer chords.':'Try a cleaner strum, or lower nearby music.';
  return;
 }
 const key=`${best.root}:${best.suffix}:${best.bass}`;
 if(key===pending)streak++;else{pending=key;streak=1;}
 const required={fast:1,balanced:3,stable:6}[$('response').value];
 if(streak<required){$('status').textContent='Let it ring. Settling on a reading…';return;}
 active=best;lastGood=performance.now();const name=chordName(best,flats);
 $('chord').textContent=name;$('chord').classList.toggle('long',name.length>5);$('quality').textContent=best.quality+(best.bass!=null&&best.bass!==best.root?' · '+noteName(best.bass,flats)+' in the bass':'');
 const match=Math.min(99,Math.round(best.similarity*tonality*100));$('confidence').classList.remove('hidden');$('confidence-value').textContent=`${match}%`;$('confidence-fill').style.width=`${match}%`;
 const ambiguous=candidates[1]&&best.score-candidates[1].score<.04;
 $('status').textContent=peak>.98?clippingMessage:mode==='demo'?'Demo sound is running through the live analysis engine.':ambiguous?'More than one name fits. See other possibilities below.':deviceAudio?'A clear match in the shared audio.':'A clear match. Keep playing.';
 $('alternatives').replaceChildren();
 for(const alt of candidates.slice(1,4)){const el=make('div','alternative');el.append(make('strong','',chordName(alt,flats)),make('span','',Math.round(alt.similarity*100)+'% fit'+(alt.missing?' · missing tone':'')));$('alternatives').append(el);}
 drawDiagram(best);if(mode==='live')record(best,notes);
};
async function stop(message='Listening stopped. Start again when you’re ready.'){
 generation++;mode='off';starting=false;captureInput=null;busy=false;clearTimeout(demoTimer);demoTimer=null;
 if(capture){capture.port.onmessage=null;capture.disconnect();capture=null;}if(source){source.disconnect();source=null;}if(silent){silent.disconnect();silent=null;}
 if(stream){for(const track of stream.getTracks())track.stop();stream=null;}
 const old=context;context=null;
 showMode();
 if(tab==='key'){
  showKeyStatus(keyCandidates.length?'Last estimate':'Key estimate',message);
  $('key-level').textContent='No input';
  $('key-meter-fill').style.width='0';
 }else if(tab==='tuner'){
  resetTuner(message);
 }else{
  resetReading(message);
  $('level-label').textContent='No input';
  $('meter-fill').style.width='0';
 }
 if(old)await old.close().catch(()=>{});
}
async function withAudioTimeout(promise,message){
 let timer;
 try{
  return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(message)),30000);})]);
 }finally{clearTimeout(timer);}
}
async function shareDeviceAudio(){
 return navigator.mediaDevices.getDisplayMedia({
  video:{frameRate:{ideal:1,max:5}},
  audio:{suppressLocalAudioPlayback:false},
  systemAudio:'include',
  selfBrowserSurface:'exclude',
  surfaceSwitching:'include'
 });
}
function captureError(error,input){
 const messages=input==='device'?{
  NotAllowedError:'Sharing was canceled or blocked. Start listening again and choose a source with audio enabled.',
  InvalidStateError:'Open Chordroom directly in desktop Chrome or Edge. Click Start listening in the active tab, then choose an audio source.',
  NotReadableError:'The browser could not share audio from that source. Try sharing the music’s browser tab with tab audio.'
 }:{
  NotAllowedError:'Microphone permission was blocked. Allow microphone access in the browser’s site settings, then start again.',
  NotFoundError:'No microphone was found. Connect or enable a microphone, then try again.',
  NotReadableError:'The microphone is busy or unavailable. Check your Windows microphone settings and other audio apps.'
 };
 return Object.hasOwn(messages,error.name)?messages[error.name]:error.message||'Could not start audio input. Try desktop Chrome or Edge.';
}
async function startListening(){
 if(starting){await stop('Audio input request canceled.');return;}
 if(mode==='live'){await stop();return;}
 const findingKey=tab==='key';
 const findingPitch=tab==='tuner';
 const input=selectedAudioInput();
 const sharingDevice=input==='device';
 showError('');
 stop();
 const request=++generation;
 starting=true;
 captureInput=input;
 const permissionMessage=sharingDevice
  ? 'Choose the source playing music and turn on audio in the sharing picker.'
  : 'Allow microphone access if your browser asks. You can cancel this request.';
 if(findingKey){
  keyFrameIndex=0;
  keyCandidates=[];
  renderKeyResult();
  $('key-start').textContent='Cancel request';
  showKeyStatus('Key estimate',permissionMessage);
 }else if(findingPitch){
  resetTuner(permissionMessage);
  $('tuner-start').textContent='Cancel request';
 }else{
  $('start').textContent='Cancel request';
  $('status').textContent=permissionMessage;
 }
 $('state').textContent='CONNECTING';
 try{
  if(!window.isSecureContext)throw new Error('Open this app over HTTPS or localhost to enable audio input.');
  const devices=navigator.mediaDevices;
  if(sharingDevice&&!devices?.getDisplayMedia)throw new Error('Device audio sharing is unavailable here. Open Chordroom directly in desktop Chrome or Edge, or choose Microphone.');
  if(!sharingDevice&&!devices?.getUserMedia)throw new Error('Microphone access is unavailable. Open this page directly in Chrome or Edge.');
  const newContext=new AudioContext();
  context=newContext;
  const ready=withAudioTimeout(newContext.resume(),'Audio could not start. Open the app directly in Chrome or Edge, then try again.');
  // The share picker needs the original button click. Open it before awaiting anything.
  const permission=sharingDevice?shareDeviceAudio():ready.then(()=>{
   if(request!==generation)return null;
   return devices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false,channelCount:1},video:false});
  });
  const attach=permission.then(selected=>{
   if(!selected)return;
   if(request!==generation){selected.getTracks().forEach(track=>track.stop());return;}
   stream=selected;
  });
  const inputReady=sharingDevice?attach:withAudioTimeout(attach,'Still waiting for microphone permission. Allow access in your browser, then try again.');
  await Promise.all([ready,inputReady]);
  if(request!==generation)return;
  const audioTrack=stream.getAudioTracks().find(track=>track.readyState==='live');
  if(!audioTrack){
   throw new Error(sharingDevice
    ? 'That source shared no audio. Try again with tab audio or system audio turned on in the sharing picker.'
    : 'The microphone disconnected. Reconnect it and start listening again.');
  }
  const endMessage=sharingDevice
   ? 'Audio sharing ended. Start listening to share audio again.'
   : 'Microphone disconnected. Reconnect it and start listening again.';
  for(const track of stream.getTracks()){
   track.addEventListener('ended',()=>{if(request===generation)stop(endMessage);},{once:true});
  }
  await newContext.audioWorklet.addModule('./capture.js?v=CHORDROOM_RELEASE');
  if(request!==generation)return;
  if(audioTrack.readyState!=='live')throw new Error(endMessage);
  source=newContext.createMediaStreamSource(new MediaStream([audioTrack]));
  capture=new AudioWorkletNode(newContext,'chord-capture');silent=newContext.createGain();silent.gain.value=0;
  source.connect(capture).connect(silent).connect(context.destination);
  capture.port.onmessage=({data})=>sendFrame(data);
  newContext.onstatechange=()=>{
   if(request===generation&&newContext.state==='suspended'&&mode==='live')stop('Audio was paused by the browser. Start listening to resume.');
  };
  mode='live';showMode();
  if(findingKey){
   const music=sharingDevice?'Play music from the source you shared.':'Play music near your microphone.';
   showKeyStatus('Key estimate',music+' The first estimate needs a few seconds.');
  }
  else if(findingPitch)resetTuner('Pluck one open string and let it ring.');
  else resetReading(sharingDevice?'Play music from the source you shared.':'Play a chord and let it ring briefly.');
 }catch(error){
  if(request===generation){
   stop();
   showError(captureError(error,input));
  }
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
function renderGuitarDiagram(container,name,voicing){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 svg.setAttribute('viewBox','0 0 220 208');svg.setAttribute('role','img');
 const frets=voicing?.frets??[],fingers=voicing?.fingers;
 const description=frets.map((fret,index)=>{
  if(fret<0)return 'muted';
  if(fret===0)return 'open';
  return `fret ${fret}${fingers?` with finger ${fingers[index]}`:''}`;
 }).join(', ');
 svg.setAttribute('aria-label',voicing?`${name} guitar diagram. Strings low to high: ${description}`:'Empty guitar chord diagram');
 const add=(tag,attrs,text)=>{const el=document.createElementNS(ns,tag);for(const [k,v]of Object.entries(attrs))el.setAttribute(k,v);if(text!=null)el.textContent=text;svg.append(el);};
 const positive=frets.filter(fret=>fret>0),base=Math.max(...positive)>4?Math.min(...positive):1;
 const stringX=string=>35+string*30;
 const fretY=fret=>41+(fret-base+.5)*27;
 for(let f=0;f<=5;f++)add('line',{x1:35,y1:41+f*27,x2:185,y2:41+f*27,stroke:'#627568','stroke-width':f===0&&base===1?4:1});
 for(let s=0;s<6;s++){
  const x=stringX(s);
  add('line',{x1:x,y1:41,x2:x,y2:176,stroke:'#627568','stroke-width':1.5-s*.15});
  add('text',{x,y:199,fill:'#a4b5aa','font-size':11,'text-anchor':'middle'},noteName(tuning[s],flats));
 }
 if(fingers){
  for(let finger=1;finger<=4;finger++){
   const first=fingers.indexOf(finger),last=fingers.lastIndexOf(finger);
   if(first<0||first===last)continue;
   const y=fretY(frets[first]);
   add('line',{x1:stringX(first),y1:y,x2:stringX(last),y2:y,stroke:'#b8e8c9','stroke-width':15,'stroke-linecap':'round'});
  }
 }
 for(const [string,fret] of frets.entries()){
  const x=stringX(string);
  if(fret<=0){
   add('text',{x,y:28,fill:'#a4b5aa','font-size':17,'text-anchor':'middle'},fret<0?'×':'○');
   continue;
  }
  const y=fretY(fret);
  add('circle',{cx:x,cy:y,r:10,fill:'#b8e8c9'});
  add('text',{x,y:y+4,fill:'#14221b','font-size':11,'text-anchor':'middle'},fingers?.[string]??fret);
 }
 if(base>1)add('text',{x:15,y:60,fill:'#a4b5aa','font-size':11,'text-anchor':'middle'},base+'fr');
 container.replaceChildren(svg);
}
function drawDiagram(chord,name=chord?chordName(chord,flats):'Find your shape'){
 const key=chord?`${chord.root}:${chord.suffix}:${chord.bass}:${tuning}:${flats}:${name}`:'empty';
 if(key===diagramKey)return;
 diagramKey=key;
 const voicing=chord?guitarVoicing(chord,tuning):null;
 $('voicing-name').textContent=name;
 renderGuitarDiagram($('fretboard'),name,voicing);
 $('voicing-caption').textContent=chord?(voicing?'One suggested shape · numbers are frets, ○ is open, × is muted.':'No full six-string shape found in this search. Try a partial voicing.'):'A possible fingering appears with your chord.';
 $('tuning-display').textContent=tuning.map(n=>noteName(n,flats)).join(' · ');
}
function clearLibraryChordSpelling(){
 if(!libraryChordSpelling)return;
 const root=libraryChordSpelling.root;
 $('library-root').options[root].text=noteName(root,flats);
 libraryChordSpelling=null;
}
function library(){
 const root=Number($('library-root').value),[suffix,quality,intervals]=QUALITIES[Number($('library-quality').value)];
 const chord={root,suffix,quality,bass:libraryChordSpelling?.bass,pcs:intervals.map(i=>(i+root)%12)};
 const name=libraryChordSpelling?.label??chordName(chord,flats);
 const names=libraryChordSpelling?.notes??chord.pcs.map(p=>noteName(p,flats));
 if(libraryChordSpelling)$('library-root').options[root].text=names[0];
 selectedLibraryChord={...chord,name};
 $('library-name').textContent=name;
 $('library-notes').textContent=names.join(' · ');
 const key=`${root}:${suffix}:${chord.bass}:${tuning}`;
 if(key!==libraryShapeKey){
  libraryShapeKey=key;
  libraryShapes=libraryGuitarShapes(chord,tuning);
  const other=$('library-other-shapes');
  other.open=false;
  other.classList.toggle('hidden',libraryShapes.length<2);
  $('library-shape-options').replaceChildren(...libraryShapes.map((shape,index)=>{
   const label=shape.name??'Generated shape';
   const frets=shape.frets.map(fret=>fret<0?'×':fret).join(' ');
   return new Option(`${index===0?'Default · ':''}${label} (${frets})`,index);
  }));
 }
 updateLibraryShape();
}
function updateLibraryShape(){
 stopChordPreview();
 $('library-audio-status').textContent='';
 const shape=libraryShapes[$('library-shape-options').selectedIndex];
 const board=$('library-shape-board');
 board.classList.toggle('hidden',!shape);
 if(!shape){
  board.replaceChildren();
  $('library-shape-name').textContent='Chord tones';
  $('library-shape-caption').textContent='No fingering found in this tuning. Play chord previews the chord tones.';
  return;
 }
 const name=shape.name??'Generated shape';
 $('library-shape-name').textContent=name;
 renderGuitarDiagram(board,`${selectedLibraryChord.name}, ${name}`,shape);
 const sounding=shape.frets.flatMap((fret,string)=>fret>=0?[6-string]:[]);
 const first=sounding[0],last=sounding.at(-1);
 const strum=sounding.length===6?'Strum all six strings.':sounding.length===first-last+1
  ?`Strum strings ${first} through ${last}.`:`Play strings ${sounding.join(', ')}.`;
 const bass=shape.bass===selectedLibraryChord.root?'':` ${noteName(shape.bass,flats)} is in the bass.`;
 const numbers=shape.fingers?'Finger numbers run from 1 (index) to 4 (pinky).':'Numbers show frets.';
 $('library-shape-caption').textContent=`${strum}${bass} ${numbers} ○ open, × muted.`;
}
function stopChordPreview(){
 previewGeneration++;
 if(previewSource){const playing=previewSource;previewSource=null;playing.onended=null;try{playing.stop();}catch{}playing.disconnect();}
 if(previewContext){const audio=previewContext;previewContext=null;audio.close().catch(()=>{});}
 const button=$('library-play');if(button){button.disabled=false;button.textContent='Play chord';button.setAttribute('aria-pressed','false');}
}
async function playChordPreview(){
 if(previewSource){stopChordPreview();return;}
 const chord=selectedLibraryChord;
 if(!chord)return;
 const voicing=libraryShapes[$('library-shape-options').selectedIndex];
 const bass=40+((chord.bass??chord.root)-4+12)%12;
 const pitches=voicing?guitarShapePitches(voicing,tuning):chord.pcs.map(pc=>(pc-(chord.bass??chord.root)+12)%12).sort((a,b)=>a-b).map((interval,index)=>bass+interval+(index>=4?12:0));
 if(!pitches.length)return;
 const token=++previewGeneration,button=$('library-play');button.disabled=true;$('library-audio-status').textContent='';
 try{
  const audio=new AudioContext();previewContext=audio;await audio.resume();
  if(token!==previewGeneration){await audio.close().catch(()=>{});return;}
  const samples=synthesize(pitches,{rate:audio.sampleRate,duration:2.8}),buffer=audio.createBuffer(1,samples.length,audio.sampleRate);buffer.copyToChannel(samples,0);
  const playback=audio.createBufferSource(),gain=audio.createGain();playback.buffer=buffer;gain.gain.value=.75;playback.connect(gain).connect(audio.destination);previewSource=playback;
  playback.onended=()=>{if(previewSource===playback)stopChordPreview();};
  button.textContent='Stop preview';button.setAttribute('aria-pressed','true');playback.start();
 }catch(error){if(token===previewGeneration){stopChordPreview();$('library-audio-status').textContent='Preview could not start. Check your audio output and try again.';}}
 finally{if(token===previewGeneration)button.disabled=false;}
}
function highlightScaleNote(note){
 if(note===highlightedScaleNote)return;
 highlightedScaleNote?.classList.remove('is-playing');
 highlightedScaleNote=note;
 highlightedScaleNote?.classList.add('is-playing');
}

function followScalePlayback(audio,playback,startTime,noteInterval){
 const notes=$('scale-notes').children;
 const update=()=>{
  if(scaleSource!==playback)return;
  const elapsed=audio.currentTime-startTime;
  const index=Math.floor(elapsed/noteInterval);
  // The last sound is the root again, one octave higher.
  highlightScaleNote(index>=0&&index<=notes.length?notes[index%notes.length]:null);
  scaleAnimationFrame=requestAnimationFrame(update);
 };
 scaleAnimationFrame=requestAnimationFrame(update);
}

function stopScalePreview(){
 scaleGeneration++;
 if(scaleAnimationFrame!==null){
  cancelAnimationFrame(scaleAnimationFrame);
  scaleAnimationFrame=null;
 }
 highlightScaleNote(null);
 if(scaleSource){const playing=scaleSource;scaleSource=null;playing.onended=null;try{playing.stop();}catch{}playing.disconnect();}
 if(scaleContext){const audio=scaleContext;scaleContext=null;audio.close().catch(()=>{});}
 const button=$('scale-play');
 button.disabled=false;button.textContent='Play scale';button.setAttribute('aria-pressed','false');
}
function renderScaleBoard(scale){
 const board=$('scale-board'),offsets=scale.intervals;board.replaceChildren();
 board.append(make('span','scale-grid-heading','String'));
 for(let fret=0;fret<=12;fret++)board.append(make('span','scale-grid-heading',String(fret)));
 for(let stringNumber=1;stringNumber<=tuning.length;stringNumber++){
  // Tuning is stored starting with string 6. The tab view starts with string 1.
  const openPitch=tuning[tuning.length-stringNumber];
  board.append(make('span','scale-string-label',noteName(openPitch,flats,true)));
  for(let fret=0;fret<=12;fret++){
   const midi=openPitch+fret,pitch=midi%12,interval=(pitch-scale.root+12)%12,degree=offsets.indexOf(interval),cell=make('span','scale-fret-cell');
   if(degree>=0){
    cell.classList.add('has-scale-note');
    const note=scale.notes[degree];
    const alteration=(note.length-1)*(note[1]==='♭'?-1:1);
    const octave=Math.floor((midi-alteration)/12)-1;
    cell.title=`${degree===0?'Root':`Scale degree ${degree+1}`} · ${note}${octave} · string ${stringNumber}, fret ${fret}`;
    cell.setAttribute('aria-label',cell.title);
    cell.append(make('span',degree===0?'scale-dot scale-root':'scale-dot',degree===0?'R':String(degree+1)));
   }
   else{cell.setAttribute('aria-hidden','true');cell.textContent='·';}
   board.append(cell);
  }
 }
}
// Positions count line and space steps from the bottom staff line.
const SIGNATURE_STEPS={
 '♯':[8,5,9,6,3,7,4],
 '♭':[4,7,3,6,2,5,1]
};
const ACCIDENTAL_PATHS={
 '♯':'M-2 -10v19m5 -21v19M-5 -2l11 -3m-11 9l11 -3',
 '♭':'M-3 -13V6c4 -1 8 -5 7 -8s-4 -3 -7 0'
};

function drawSignatureStaff(clef, marks){
 const ns='http://www.w3.org/2000/svg';
 const svg=document.createElementNS(ns,'svg');
 svg.setAttribute('viewBox','0 0 192 100');
 svg.setAttribute('aria-hidden','true');
 const add=(tag,attributes)=>{
  const item=document.createElementNS(ns,tag);
  for(const [name,value] of Object.entries(attributes))item.setAttribute(name,value);
  svg.append(item);
 };
 add('path',{d:'M6 32H186 M6 42H186 M6 52H186 M6 62H186 M6 72H186',class:'signature-lines'});
 if(clef==='Treble'){
  add('path',{
   d:'M25 86c4 7 13 5 14-2 1-6-13-49-13-60 0-6 2-11 6-15 4 6 6 12 4 20-2 9-9 16-16 24-8 9-9 19-2 25 7 6 20 3 24-5 5-10-4-21-14-18-7 2-10 10-4 15',
   class:'signature-clef'
  });
 }else{
  add('path',{d:'M11 65c13-6 27-15 27-27 0-9-8-14-16-11-6 2-9 8-7 14 2 6 10 5 12 0 1-4-3-7-7-5',class:'signature-clef'});
  for(const y of [37,47])add('circle',{cx:46,cy:y,r:2,class:'signature-dot'});
 }
 marks.forEach((mark,index)=>{
  const symbol=mark.at(-1);
  const staffStep=SIGNATURE_STEPS[symbol][index]-(clef==='Bass'?2:0);
  add('path',{
   d:ACCIDENTAL_PATHS[symbol],
   transform:`translate(${59+17*index} ${72-5*staffStep})`,
   class:'signature-mark'
  });
 });
 const figure=make('figure','signature-staff');
 figure.append(svg,make('figcaption','',clef+' clef'));
 return figure;
}

function renderScaleSignature(signature){
 const summary=$('scale-signature-summary');
 const staves=$('scale-signature-staves');
 const extra=$('scale-signature-extra');
 extra.classList.toggle('hidden',!signature?.extra.length);
 extra.textContent=signature?.extra.length?'Scale accidentals: '+signature.extra.join(', ')+'.':'';
 if(!signature){
  summary.textContent='This scale has no single standard key signature.';
  staves.replaceChildren();
  return;
 }
 const {basis,marks}=signature;
 summary.textContent=basis+' · '+(marks.length?marks.join(', '):'No sharps or flats');
 staves.replaceChildren(...['Treble','Bass'].map(clef=>drawSignatureStaff(clef,marks)));
}

function renderScale(){
 stopScalePreview();
 const root=Number($('scale-root').value),definition=SCALES.find(scale=>scale.id===$('scale-kind').value)||SCALES[0];
 const harmony=scaleHarmony(root,definition,flats);
 const signature=scaleKeySignature(root,definition,flats);
 const notes=harmony?.notes??signature?.scaleNotes??definition.intervals.map(interval=>noteName(root+interval,flats));
 selectedScale={...definition,root,notes};
 const rootName=notes[0];
 for(let pitch=0;pitch<12;pitch++)$('scale-root').options[pitch].text=pitch===root?rootName:noteName(pitch,flats);
 $('scale-name').textContent=`${rootName} ${definition.name}`;$('scale-description').textContent=definition.description;
 $('scale-notes').replaceChildren(...notes.map((name,index)=>{
  const note=make('span',index===0?'scale-note scale-note-root':'scale-note');note.append(make('strong','',name),make('small','',String(index+1)));return note;
 }));
 const steps=definition.intervals.map((interval,index)=>(definition.intervals[index+1]??12)-interval),stepNames={1:'H',2:'W',3:'m3',4:'M3',5:'P4',6:'TT'};
 $('scale-steps').textContent=`Step pattern: ${steps.map(step=>stepNames[step]||`${step} semitones`).join(' · ')} · H = half step, W = whole step.`;
 renderScaleSignature(signature);
 renderScaleBoard(selectedScale);
 if(harmony?.parentMajor){
  $('scale-mode-guide').textContent=`${definition.name.split(' · ')[0]} is mode ${definition.mode} of ${harmony.parentMajor}. It uses the same notes as ${harmony.parentMajor}, starting on ${rootName}. ${definition.description}`;
 }else $('scale-mode-guide').textContent=definition.description;
 $('scale-harmony').classList.toggle('hidden',!harmony);
 renderChordChoices('scale-chord-list',harmony?.chords??[]);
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
  const startTime=audio.currentTime;
  playback.start(startTime);
  followScalePlayback(audio,playback,startTime,spacing/rate);
  button.textContent='Stop scale';button.setAttribute('aria-pressed','true');
 }catch(error){
  if(token===scaleGeneration){
   stopScalePreview();
   $('scale-audio-status').textContent='Scale preview could not start. Check your audio output and try again.';
  }
 }finally{
  if(token===scaleGeneration)button.disabled=false;
 }
}
const tabs=['listen','library','scales','circle','key','tuner','fretmap','capo'];
const mobileGroups={
 listen:['listen','key'],
 library:['library','scales','circle'],
 fretmap:['fretmap'],
 tools:['tuner','capo']
};
const mobileLayout=window.matchMedia('(max-width: 900px)');
const groupFor=tool=>Object.keys(mobileGroups).find(group=>mobileGroups[group].includes(tool));
const lastTool={listen:'listen',library:'library',fretmap:'fretmap',tools:'tuner'};
const navigationStorageKey='chordroom.mobile-tools.v1';
try{
 const saved=JSON.parse(localStorage.getItem(navigationStorageKey)||'{}');
 for(const [group,tools] of Object.entries(mobileGroups)){
  if(tools.includes(saved?.[group]))lastTool[group]=saved[group];
 }
}catch{}

function updateWorkspaceNavigation(){
 const group=groupFor(tab);
 for(const name of Object.keys(mobileGroups)){
  $('mobile-'+name).setAttribute('aria-pressed',String(name===group));
 }
 for(const id of tabs){
  $(id+'-tab').dataset.mobileVisible=String(mobileGroups[group].includes(id));
 }
 const strip=$('workspace-tabs');
 strip.style.setProperty('--mobile-tab-count',mobileGroups[group].length);
 strip.classList.toggle('direct-mobile-tab',group==='fretmap');
 strip.setAttribute('aria-label',mobileLayout.matches?$('mobile-'+group).textContent:'Workspace');
}

function setTab(next){
 if(next===tab)return;
 if(keyFileJob)endFileKeyJob('Analysis canceled when you switched tabs. Choose Analyze whole song to try again.');
 if(mode!=='off'||starting)stop('Listening stopped when you switched tabs.');
 if(tab==='library')stopChordPreview();
 if(tab==='scales')stopScalePreview();
 if(tab==='fretmap')fretMap.stop();
 tab=next;
 lastTool[groupFor(next)]=next;
 try{localStorage.setItem(navigationStorageKey,JSON.stringify(lastTool));}catch{}
 for(const id of tabs){
  const button=$(id+'-tab'), selected=id===next;
  button.setAttribute('aria-selected',String(selected));
  button.classList.toggle('active',selected);
  button.tabIndex=selected?0:-1;
  $(button.getAttribute('aria-controls')).classList.toggle('hidden',!selected);
 }
 const workspace=document.querySelector('.workspace');
 workspace.classList.toggle('library-mode',next==='library');
 workspace.classList.toggle('scales-mode',next==='scales');
 workspace.classList.toggle('circle-mode',next==='circle');
 workspace.classList.toggle('key-mode',next==='key');
 workspace.classList.toggle('tuner-mode',next==='tuner');
 workspace.classList.toggle('fret-map-mode',next==='fretmap');
 workspace.classList.toggle('capo-mode',next==='capo');
 updateWorkspaceNavigation();
 showMode();
 if(next==='listen')resetReading(listeningPrompt());
 if(next==='library')library();
 if(next==='scales')renderScale();
 if(next==='circle')circle.setSpelling(flats);
 if(next==='key'){
  renderKeyResult();
  if(usingKeyFile())updateFileKeyControls();
 }
 if(next==='tuner'){
  populateTunerTargets();
  resetTuner('Start tuning, then pluck one open string.');
 }
 if(next==='fretmap')fretMap.setTuning(tuning,flats);
}
for(const id of tabs){
 const button=$(id+'-tab');
 button.onclick=()=>setTab(id);
 button.onkeydown=event=>{
  const available=mobileLayout.matches?mobileGroups[groupFor(id)]:tabs;
  const current=available.indexOf(id);
  const destinations={ArrowRight:(current+1)%available.length,ArrowLeft:(current+available.length-1)%available.length,Home:0,End:available.length-1};
  if(!Object.hasOwn(destinations,event.key))return;
  event.preventDefault();
  const next=available[destinations[event.key]];
  setTab(next);
  $(next+'-tab').focus();
 };
}
for(const group of Object.keys(mobileGroups)){
 $('mobile-'+group).onclick=()=>setTab(lastTool[group]);
}
mobileLayout.addEventListener('change',()=>{
 updateWorkspaceNavigation();
 const group=groupFor(tab);
 if(mobileLayout.matches&&tab==='fretmap'&&document.activeElement===$('fretmap-tab')){
  $('mobile-fretmap').focus();
 }else if(!mobileLayout.matches&&document.activeElement===$('mobile-'+group)){
  $(tab+'-tab').focus();
 }
});
for(const id of ['library-root','library-quality']){
 $(id).onchange=()=>{clearLibraryChordSpelling();library();};
}
$('library-play').onclick=playChordPreview;
$('library-shape-options').onchange=updateLibraryShape;
$('key-follow').onclick=()=>{
 if(usingKeyFile()){
  selectKeyToExplore(null);
  $('key-file-start').focus();
 }else{
  selectKeyToExplore(pinnedKey?null:keyCandidates[0]);
  if(!pinnedKey&&!keyCandidates.length)$('key-start').focus();
 }
};
$('key-file-start').onclick=analyzeKeyFile;
$('key-file').onchange=()=>{
 keyFileResult=null;
 keyFilePinned=null;
 endFileKeyJob(pickFileMessage);
 showError('');
 renderKeyResult();
};
$('scale-root').onchange=renderScale;$('scale-kind').onchange=renderScale;$('scale-play').onclick=playScalePreview;
$('start').onclick=startListening;$('key-start').onclick=startListening;$('demo').onclick=demo;
$('tuner-start').onclick=startListening;
$('tuner-target').onchange=renderTuner;
for(const [inputTab,panel] of [['listen','chord'],['key','key']]){
 $(`${panel}-input`).onchange=()=>{
  showAudioInput(panel);
  if(tab!==inputTab)return;
  if(panel==='key'&&keyFileJob)endFileKeyJob('Analysis canceled. Choose Analyze whole song to try again.');
  stop(listeningPrompt());
  showError('');
  if(panel==='key'){
   renderKeyResult();
   if(usingKeyFile())updateFileKeyControls();
  }
 };
}
$('key-duration').onchange=()=>{
 if(mode==='live'&&tab==='key'){
  showKeyStatus(keyCandidates.length?'Last estimate':'Key estimate','Updating the listening time…');
 }
};
$('response').onchange=()=>{pending='';streak=0;};
$('spelling').onchange=()=>{
 flats=$('spelling').value==='flat';const names=flats?FLAT:SHARP;
 capoHelper.setSpelling(flats);
 for(let i=0;i<12;i++){$('chroma').children[i].lastChild.textContent=names[i];$('library-root').options[i].text=names[i];}
 if(tab==='tuner'){populateTunerTargets();renderTuner();}
 else if(tab==='fretmap')fretMap.setTuning(tuning,flats);
 else if(tab==='circle')circle.setSpelling(flats);
 else if(tab==='library')library();else if(tab==='scales')renderScale();else if(tab==='key')renderKeyResult();else if(active){$('chord').textContent=chordName(active,flats);drawDiagram(active);}else drawDiagram(null);
};
$('gate').oninput=()=>{$('gate-value').textContent=$('gate').value.replace('-','−')+' dB';};
function applyTuning(pitches){
 tuning=pitches;
 diagramKey='';
 if(tab==='library')library();
 else if(tab==='scales')renderScale();
 else if(tab==='tuner'){populateTunerTargets();renderTuner();}
 else if(tab==='fretmap')fretMap.setTuning(tuning,flats);
 else drawDiagram(active);
}
function customTuning(){
 const parts=$('custom-tuning').value.trim().split(/[\s,]+/),pitches=parts.map(p=>{const m=/^([A-Ga-g])([#b♯♭]?)([1-6])$/.exec(p);if(!m)return NaN;return ({C:0,D:2,E:4,F:5,G:7,A:9,B:11}[m[1].toUpperCase()])+(m[2]==='#'||m[2]==='♯'?1:m[2]==='b'||m[2]==='♭'?-1:0)+(Number(m[3])+1)*12;});
 const valid=pitches.length===6&&pitches.every(n=>Number.isFinite(n)&&n>=28&&n<=88);
 $('custom-error').textContent=valid?'Tuning applied.':'Enter six pitches, for example E2 A2 D3 G3 B3 E4.';
 if(valid)applyTuning(pitches);
}
$('tuning').onchange=()=>{
 const value=$('tuning').value,custom=value==='custom';
 $('custom-tuning-row').classList.toggle('hidden',!custom);
 if(custom)customTuning();else applyTuning(value.split(',').map(Number));
};
$('custom-tuning').oninput=customTuning;
$('clear').onclick=()=>{history=[];lastSeenName='';save();renderHistory();};
$('export').onclick=()=>{
 const blob=new Blob([JSON.stringify({app:'Chordroom',exportedAt:new Date().toISOString(),chords:history},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=make('a');link.href=url;link.download='chordroom-session.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$('about').onclick=()=>$('about-dialog').showModal();$('close-about').onclick=()=>$('about-dialog').close();
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden)return;
 // Keep explicit device sharing active while the user works in the music tab.
 if(captureInput!=='device'&&(mode!=='off'||starting))stop('Listening stopped while the tab was hidden. Start again when you’re ready.');
 if(previewSource)stopChordPreview();
 if(scaleContext)stopScalePreview();
 if(tab==='fretmap')fretMap.stop();
});
window.addEventListener('pagehide',()=>{
 if(keyFileJob)endFileKeyJob('Analysis canceled. Choose Analyze whole song to try again.');
 stop();stopChordPreview();stopScalePreview();
 fretMap.stop();
 if(tab==='key'&&usingKeyFile())updateFileKeyControls();
});
renderHistory();drawDiagram(null);showMode();showAudioInput('chord');showAudioInput('key');updateWorkspaceNavigation();
