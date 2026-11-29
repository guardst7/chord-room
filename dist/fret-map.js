import {noteName,synthesize} from './engine.js?v=CHORDROOM_RELEASE';

const NOTE_RATE=12000;
const NOTE_DURATION=1.45;
const INLAYS=new Set([3,5,7,9,15,17,19,21]);

function element(tag,className='',text=''){
 const item=document.createElement(tag);
 if(className)item.className=className;
 if(text)item.textContent=text;
 return item;
}

export function createFretMap(){
 const get=id=>document.getElementById('fret-map-'+id);
 const board=get('board'), scroller=get('scroll'), mode=get('mode'), range=get('range');
 const rotate=get('rotate'), layoutHelp=get('layout-help');
 const phonePortrait=window.matchMedia('(max-width: 600px) and (orientation: portrait)');
 const help=get('help'), readout=get('readout'), error=get('error');
 const chordControls=get('chord-controls'), play=get('play'), clear=get('clear');
 const selection=new Map(), voices=new Map(), buffers=new Map(), pendingTouches=new Map();
 let tuning=[], flats=false, buttons=new Map(), focusable=null;
 let audio=null, playbackGeneration=0;
 let vertical=phonePortrait.matches;

 const buttonKey=(string,fret)=>string+':'+fret;
 const position=button=>({string:Number(button.dataset.string),fret:Number(button.dataset.fret)});
 const pitchAt=(string,fret)=>tuning[tuning.length-string]+fret;
 const pitchLabel=(string,fret)=>noteName(pitchAt(string,fret),flats,true);
 const buildingChord=()=>mode.value==='chord';

 function showError(message){
  error.textContent=message;
  error.classList.toggle('hidden',!message);
 }

 function stop(){
  playbackGeneration++;
  pendingTouches.clear();
  for(const [string,voice] of voices){
   buttons.get(buttonKey(string,voice.fret))?.classList.remove('sounding');
   voice.source.onended=null;
   voice.source.disconnect();
   voice.gain.disconnect();
  }
  voices.clear();
  buffers.clear();
  const previous=audio;
  audio=null;
  if(previous)previous.close().catch(()=>{});
 }

 function chordPositions(){
  return Array.from(selection,([string,fret])=>({string,fret})).sort((a,b)=>b.string-a.string);
 }

 function updateControls(){
  const chordMode=buildingChord();
  chordControls.classList.toggle('hidden',!chordMode);
  play.disabled=selection.size<2;
  clear.disabled=selection.size===0;
  help.textContent=chordMode
   ? 'Choose a note on each string you want to use, then play them together.'
   : 'Tap any note to play it. On a touch screen, tap several strings together to hear a chord.';
  for(const button of buttons.values()){
   const {string,fret}=button.dataset;
   const selected=chordMode&&selection.get(Number(string))===Number(fret);
   button.classList.toggle('selected',selected);
   if(chordMode)button.setAttribute('aria-pressed',String(selected));
   else button.removeAttribute('aria-pressed');
  }
  const labels=chordPositions().map(({string,fret})=>pitchLabel(string,fret));
  readout.textContent=chordMode
   ? (labels.length?'Selected notes: '+labels.join(' · '):'Select notes on at least two strings.')
   : 'Choose a fret or an open string.';
 }

 function stringHeading(string,scope){
  const label=element('th','fret-map-string-label');
  label.scope=scope;
  label.append(element('span','fret-map-string-number',String(string)),element('strong','',pitchLabel(string,0)));
  return label;
 }

 function fretHeading(fret,scope){
  const heading=element('th',fret===0?'fret-map-fret-label fret-map-open':'fret-map-fret-label',fret===0?'Open':String(fret));
  heading.scope=scope;
  return heading;
 }

 function createCell(string,fret){
  const cell=element('td','fret-map-fret');
  cell.style.setProperty('--string-thickness',1+string*.38+'px');
  if(string>=4)cell.classList.add('wound');
  if(fret===0)cell.classList.add('fret-map-open');
  if((string===3&&INLAYS.has(fret))||((string===2||string===4)&&(fret===12||fret===24))){
   cell.classList.add('fret-map-inlay');
  }
  const button=element('button','fret-map-note');
  const pitch=pitchAt(string,fret);
  button.type='button';
  button.tabIndex=-1;
  button.dataset.string=String(string);
  button.dataset.fret=String(fret);
  button.setAttribute('aria-label',`${pitchLabel(string,fret)}, string ${string}, ${fret===0?'open':'fret '+fret}`);
  button.append(element('strong','',noteName(pitch,flats)),element('small','',String(Math.floor(pitch/12)-1)));
  if(voices.get(string)?.fret===fret)button.classList.add('sounding');
  buttons.set(buttonKey(string,fret),button);
  cell.append(button);
  return cell;
 }

 function renderBoard(){
  if(!tuning.length)return;
  pendingTouches.clear();
  const previous=focusable?position(focusable):null;
  const hadFocus=Boolean(focusable&&document.activeElement===focusable);
  const first=Number(range.value);
  const frets=Array.from({length:13},(_,index)=>first+index);
  const strings=Array.from({length:tuning.length},(_,index)=>vertical?tuning.length-index:index+1);
  const fretSize=(size,minimum,index)=>Math.max(minimum,Math.round(size*2**(-index/12)));
  const columns=element('colgroup'), head=element('thead'), headings=element('tr');
  const body=element('tbody');
  const corner=element('th','fret-map-corner',vertical?'Fret':'String');
  corner.scope='col';
  headings.append(corner);
  buttons=new Map();
  if(vertical){
   board.style.minWidth='0';
   for(let index=0;index<=strings.length;index++){
    const column=element('col');
    if(index===0)column.style.width='39px';
    columns.append(column);
   }
   headings.append(...strings.map(string=>stringHeading(string,'col')));
   for(const [index,fret] of frets.entries()){
    const row=element('tr',fret===0?'fret-map-nut-row':'');
    row.style.setProperty('--fret-height',fretSize(62,44,index)+'px');
    row.append(fretHeading(fret,'row'),...strings.map(string=>createCell(string,fret)));
    body.append(row);
   }
  }else{
   const widths=[64,...frets.map((fret,index)=>fret===0?56:fretSize(74,44,index))];
   const width=widths.reduce((total,value)=>total+value,0);
   board.style.minWidth=width+'px';
   for(const value of widths){
    const column=element('col');
    column.style.width=value/width*100+'%';
    columns.append(column);
   }
   headings.append(...frets.map(fret=>fretHeading(fret,'col')));
   for(const string of strings){
    const row=element('tr');
    row.append(stringHeading(string,'row'),...frets.map(fret=>createCell(string,fret)));
    body.append(row);
   }
  }
  head.append(headings);
  board.classList.toggle('fret-map-vertical',vertical);
  board.setAttribute('aria-label',vertical?'Guitar fretboard, string 6 on the left and frets running down':'Guitar fretboard, string 1 at the top');
  rotate.setAttribute('aria-pressed',String(vertical));
  layoutHelp.textContent=vertical
   ? 'String 6 on the left. Frets run down the screen. Use the arrow keys to move between notes.'
   : 'String 1 at the top. Scroll sideways on narrow screens. Use the arrow keys to move between notes.';
  const previousKey=previous?buttonKey(previous.string,previous.fret):null;
  focusable=buttons.get(previousKey)??buttons.get(buttonKey(strings[0],first));
  focusable.tabIndex=0;
  board.replaceChildren(columns,head,body);
  updateControls();
  if(hadFocus)focusable.focus();
 }

 function setOrientation(next){
  if(vertical===next)return;
  vertical=next;
  const message=readout.textContent;
  scroller.scrollLeft=0;
  renderBoard();
  if(!buildingChord())readout.textContent=message;
 }

 function setTuning(next, preferFlats){
  if(flats===preferFlats&&tuning.join(',')===next.join(','))return;
  stop();
  tuning=[...next];
  flats=preferFlats;
  renderBoard();
 }

 function bufferFor(context,pitch){
  if(!buffers.has(pitch)){
   const samples=synthesize([pitch],{rate:NOTE_RATE,duration:NOTE_DURATION});
   const fade=Math.round(NOTE_RATE*.35);
   for(let index=samples.length-fade;index<samples.length;index++){
    samples[index]*=(samples.length-1-index)/fade;
   }
   const buffer=context.createBuffer(1,samples.length,NOTE_RATE);
   buffer.copyToChannel(samples,0);
   buffers.set(pitch,buffer);
  }
  return buffers.get(pitch);
 }

 function ring(context,{string,fret},when){
  const previous=voices.get(string);
  if(previous){
   const now=context.currentTime;
   previous.gain.gain.setTargetAtTime(0,now,.008);
   previous.source.stop(now+.04);
   buttons.get(buttonKey(string,previous.fret))?.classList.remove('sounding');
  }
  const source=context.createBufferSource(), gain=context.createGain();
  source.buffer=bufferFor(context,pitchAt(string,fret));
  gain.gain.value=.42;
  source.connect(gain).connect(context.destination);
  const voice={fret,source,gain};
  voices.set(string,voice);
  buttons.get(buttonKey(string,fret))?.classList.add('sounding');
  source.onended=()=>{
   source.disconnect();
   gain.disconnect();
   if(voices.get(string)!==voice)return;
   voices.delete(string);
   buttons.get(buttonKey(string,fret))?.classList.remove('sounding');
  };
  source.start(when);
 }

 async function sound(positions){
  const generation=playbackGeneration;
  showError('');
  try{
   const context=audio??(audio=new AudioContext());
   if(context.state!=='running')await context.resume();
   if(generation!==playbackGeneration)return;
   // Prepare all buffers before scheduling so a chord starts on time.
   for(const {string,fret} of positions)bufferFor(context,pitchAt(string,fret));
   const start=context.currentTime+.008;
   positions.forEach((position,index)=>ring(context,position,start+index*.012));
  }catch{
   if(generation===playbackGeneration){
    stop();
    showError('Audio could not start. Check your sound output and try again.');
   }
  }
 }

 const noteButton=target=>target.closest('button[data-string][data-fret]');
 function pluck(button){
  const {string,fret}=position(button);
  readout.textContent=`${pitchLabel(string,fret)} · String ${string} · ${fret===0?'Open':'Fret '+fret}`;
  sound([{string,fret}]);
 }

 board.addEventListener('pointerdown',event=>{
  const button=noteButton(event.target);
  if(!button||buildingChord()||event.button!==0)return;
  if(event.pointerType==='mouse')pluck(button);
  else pendingTouches.set(event.pointerId,button);
 });
 board.addEventListener('pointercancel',event=>pendingTouches.delete(event.pointerId));
 board.addEventListener('pointerup',event=>{
  if(!pendingTouches.has(event.pointerId))return;
  const touched=Array.from(pendingTouches.values());
  pendingTouches.clear();
  if(touched.length===1){pluck(touched[0]);return;}
  // Release unlocks audio on touch devices. Include the other fingers still down.
  const strings=new Map();
  for(const button of touched){
   const note=position(button);
   strings.set(note.string,note);
  }
  const notes=Array.from(strings.values());
  readout.textContent='Playing: '+notes.map(({string,fret})=>pitchLabel(string,fret)).join(' · ');
  sound(notes);
 });
 board.addEventListener('click',event=>{
  const button=noteButton(event.target);
  if(!button)return;
  if(!buildingChord()){
   if(event.detail===0||!window.PointerEvent)pluck(button);
   return;
  }
  const {string,fret}=position(button);
  if(selection.get(string)===fret)selection.delete(string);
  else selection.set(string,fret);
  updateControls();
 });
 board.addEventListener('focusin',event=>{
  const button=noteButton(event.target);
  if(!button||button===focusable)return;
  if(focusable)focusable.tabIndex=-1;
  focusable=button;
  focusable.tabIndex=0;
 });
 board.addEventListener('keydown',event=>{
  const button=noteButton(event.target);
  if(!button)return;
  const {string,fret}=position(button), first=Number(range.value), last=first+12;
  const horizontal={
   ArrowUp:[Math.max(1,string-1),fret],
   ArrowDown:[Math.min(tuning.length,string+1),fret],
   ArrowLeft:[string,Math.max(first,fret-1)],
   ArrowRight:[string,Math.min(last,fret+1)]
  };
  const navigation=vertical?{
   ArrowUp:horizontal.ArrowLeft,ArrowDown:horizontal.ArrowRight,
   ArrowLeft:horizontal.ArrowDown,ArrowRight:horizontal.ArrowUp
  }:horizontal;
  navigation.Home=[string,first];
  navigation.End=[string,last];
  if(!Object.hasOwn(navigation,event.key))return;
  event.preventDefault();
  buttons.get(buttonKey(...navigation[event.key])).focus();
 });

 rotate.onclick=()=>setOrientation(!vertical);
 phonePortrait.addEventListener('change',event=>setOrientation(event.matches));
 mode.onchange=()=>{stop();showError('');updateControls();};
 range.onchange=()=>{renderBoard();scroller.scrollLeft=0;};
 play.onclick=()=>{if(selection.size>=2)sound(chordPositions());};
 clear.onclick=()=>{selection.clear();stop();updateControls();};
 return {setTuning,stop};
}
