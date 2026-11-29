import {QUALITIES,noteName} from './engine.js?v=CHORDROOM_RELEASE';

const NATURAL_ROOTS={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
const COMMON_NAMES=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
const SUFFIXES=new Set(QUALITIES.map(([suffix])=>suffix));
const QUALITY_ALIASES=new Map([
 ['maj',''],['M',''],['major',''],['min','m'],['minor','m'],['-','m'],
 ['M7','maj7'],['M9','maj9'],['M11','maj11'],['M13','maj13'],
 ['sus','sus4'],['°','dim'],['°7','dim7'],['ø','m7♭5'],['ø7','m7♭5'],['+','aug']
]);

const wrapPitch=pitch=>((pitch%12)+12)%12;
const rootPitch=(letter,accidental)=>wrapPitch(NATURAL_ROOTS[letter.toUpperCase()]+(
 accidental==='♯'||accidental==='#'?1:accidental==='♭'||accidental==='b'?-1:0
));

function parseChord(symbol){
 const match=/^([A-Ga-g])([♯#♭b]?)(.*)$/.exec(symbol);
 if(!match)return null;
 const [,letter,accidental,tail]=match;
 const slash=/\/([A-Ga-g])([♯#♭b]?)$/.exec(tail);
 const rawQuality=slash?tail.slice(0,slash.index):tail;
 const normalized=rawQuality.replaceAll('#','♯').replaceAll('b','♭');
 const suffix=QUALITY_ALIASES.get(normalized)??normalized;
 if(!SUFFIXES.has(suffix))return null;
 return {root:rootPitch(letter,accidental),suffix,bass:slash?rootPitch(slash[1],slash[2]):null};
}

export function parseCapoProgression(text){
 const symbols=text.trim().split(/[\s,|;→–—]+/u).filter(symbol=>symbol&&symbol!=='-');
 if(!symbols.length)throw new Error('Enter a few chord names, such as A E F#m D.');
 return symbols.map(symbol=>{
  const chord=parseChord(symbol);
  if(!chord)throw new Error('Could not read '+symbol+'. Use chord names like Am, D7, or G/B.');
  return chord;
 });
}

function shapeId({root,suffix,bass}){return `${root}:${suffix}:${bass??root}`;}

// Familiar open positions in standard tuning, including a few common slash shapes.
const OPEN_SHAPES=new Set([
 'A','Am','A7','Am7','Asus2','Asus4','B7','C','C7','Cmaj7','Cadd9','C/G',
 'D','Dm','D7','Dm7','Dsus2','Dsus4','D/F#','E','Em','E7','Em7','Esus4',
 'Fmaj7','G','G7','G/B'
].map(symbol=>shapeId(parseChord(symbol))));

function transpose(chord,steps){
 return {
  root:wrapPitch(chord.root+steps),
  suffix:chord.suffix,
  bass:chord.bass===null?null:wrapPitch(chord.bass+steps)
 };
}

export function findCapoOptions(chords, artistFret, maxFret){
 const sounding=chords.map(chord=>transpose(chord,artistFret));
 const options=Array.from({length:maxFret+1},(_,fret)=>{
  const shapes=sounding.map(chord=>{
   const shape=transpose(chord,-fret);
   return {...shape,open:OPEN_SHAPES.has(shapeId(shape))};
  });
  return {fret,shapes,openCount:shapes.filter(shape=>shape.open).length};
 });
 options.sort((a,b)=>b.openCount-a.openCount||a.fret-b.fret);
 return {sounding,options:options.slice(0,3)};
}

function make(tag,text=''){
 const item=document.createElement(tag);
 if(text)item.textContent=text;
 return item;
}

export function createCapoHelper(){
 const get=id=>document.getElementById('capo-'+id);
 const inputKind=get('input-kind'), artist=get('artist-fret'), maxFret=get('max-fret');
 const progression=get('progression'), result=get('result'), error=get('error');
 let lastResult=null, flats=false;

 for(let fret=0;fret<=12;fret++){
  const label=fret===0?'None':String(fret);
  if(fret>0)artist.add(new Option(label,fret));
  maxFret.add(new Option(label,fret));
 }
 maxFret.value='7';

 function name({root,suffix,bass}){
  const label=note=>flats?noteName(note,true):COMMON_NAMES[note];
  return label(root)+suffix+(bass!==null&&bass!==root?'/'+label(bass):'');
 }

 function render(){
  result.classList.toggle('hidden',!lastResult);
  if(!lastResult)return;
  const {sounding,options}=lastResult;
  const best=options[0];
  const position=best.fret===0?'No capo':'Capo '+best.fret;
  get('summary').textContent=best.openCount===0
   ? 'These positions use the same sounding chords. Try a higher fret limit for more options.'
   : `${position} gives you ${best.openCount} of ${sounding.length} familiar open shapes.`;

  const head=make('thead'), headings=make('tr');
  const soundingHeading=make('th','Sounding chord');
  soundingHeading.scope='col';
  headings.append(soundingHeading);
  for(const option of options){
   const heading=make('th',option.fret===0?'No capo':'Capo '+option.fret);
   heading.scope='col';
   heading.append(make('small',option.openCount+' open'));
   headings.append(heading);
  }
  head.append(headings);
  const body=make('tbody');
  sounding.forEach((chord,index)=>{
   const row=make('tr'), label=make('th',name(chord));
   label.scope='row';
   row.append(label);
   for(const {shapes} of options){
    const shape=shapes[index], cell=make('td',name(shape));
    if(shape.open)cell.append(make('small','Open shape'));
    row.append(cell);
   }
   body.append(row);
  });
  get('table').replaceChildren(head,body);
 }

 function showError(message){
  error.textContent=message;
  error.classList.toggle('hidden',!message);
 }

 function clearResult(){
  lastResult=null;
  render();
  showError('');
 }
 inputKind.onchange=()=>{
  const shapes=inputKind.value==='shapes';
  get('artist-field').classList.toggle('hidden',!shapes);
  artist.disabled=!shapes;
  clearResult();
 };
 artist.onchange=clearResult;
 maxFret.onchange=clearResult;
 progression.oninput=clearResult;
 get('form').onsubmit=event=>{
  event.preventDefault();
  showError('');
  try{
   const chords=parseCapoProgression(progression.value);
   const artistFret=inputKind.value==='shapes'?Number(artist.value):0;
   lastResult=findCapoOptions(chords,artistFret,Number(maxFret.value));
   render();
  }catch(problem){
   lastResult=null;
   render();
   showError(problem.message);
  }
 };
 return {
  setSpelling(preferFlats){
   if(flats===preferFlats)return;
   flats=preferFlats;
   render();
  }
 };
}
