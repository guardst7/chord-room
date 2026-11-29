import {SHARP,STANDARD_GUITAR_TUNING,guitarVoicings} from './engine.js?v=CHORDROOM_RELEASE';

// Both rows run from the low string to the high string. The second row
// uses 1–4 for the fretting fingers, with repeated numbers marking a barre.
const STANDARD_SHAPES={
 C:[['Open C','x32010','x32010']],
 D:[['Open D','xx0232','xx0132']],
 E:[['Open E','022100','023100']],
 F:[['Small F','xx3211','xx3211']],
 G:[['Three-finger open G','320003','210003'],['Four-finger open G','320033','210034']],
 A:[['Three-finger open A','x02220','x01230'],['One-finger open A','x02220','x01110']],
 B:[['Small B','xxx442','xxx231']],
 Am:[['Open Am','x02210','x02310']],
 Bm:[['Small Bm','xxx432','xxx321']],
 Dm:[['Open Dm','xx0231','xx0231']],
 Em:[['Open Em','022000','023000']],
 Fm:[['Small Fm','xx3111','xx3111']],
 'F♯m':[['Four-string minor shape','xx4222','xx3111']],
 A7:[['Open A7','x02020','x01020']],
 B7:[['Open B7','x21202','x21304']],
 C7:[['Open C7','x32310','x32410']],
 D7:[['Open D7','xx0212','xx0213']],
 E7:[['Open E7','020100','020100']],
 G7:[['Open G7','320001','320001']],
 Am7:[['Open Am7','x02010','x02010']],
 Dm7:[['Open Dm7','xx0211','xx0211']],
 Em7:[['Open Em7','020000','020000']],
 Amaj7:[['Open Amaj7','x02120','x02130']],
 Cmaj7:[['Open Cmaj7','x32000','x32000']],
 Dmaj7:[['Open Dmaj7','xx0222','xx0111']],
 Emaj7:[['Open Emaj7','021100','032100']],
 Cadd9:[['Open Cadd9','x32033','x21034']],
 Asus2:[['Open Asus2','x02200','x01200']],
 Asus4:[['Open Asus4','x02230','x01230']],
 Dsus2:[['Open Dsus2','xx0230','xx0130']],
 Dsus4:[['Open Dsus4','xx0233','xx0134']],
 Esus4:[['Open Esus4','022200','012300']]
};

const BARRE_SHAPES={
 '':[
  {root:4,name:'E-shape barre',offsets:[0,2,2,1,0,0],fingers:'134211'},
  {root:9,name:'A-shape barre',offsets:[-1,0,2,2,2,0],fingers:'x13331'}
 ],
 m:[
  {root:4,name:'E minor shape barre',offsets:[0,2,2,0,0,0],fingers:'134111'},
  {root:9,name:'A minor shape barre',offsets:[-1,0,2,2,1,0],fingers:'x13421'}
 ]
};

const parseShape=row=>Array.from(row,value=>value==='x'?-1:Number(value));

function compactTriad(chord){
 const minor=chord.suffix==='m';
 const positions=[
  {fret:(chord.root-2+12)%12,first:2,offsets:[0,minor?-2:-1,-2],fingers:minor?[3,1,2]:[3,2,1]},
  {fret:(chord.root-7+12)%12,first:3,offsets:[0,minor?-1:0,-2],fingers:minor?[3,2,1]:[2,3,1]}
 ];
 const position=positions.filter(shape=>shape.fret>=3).sort((a,b)=>a.fret-b.fret)[0];
 if(!position)return [];
 const frets=Array(6).fill(-1),fingers=Array(6).fill(-1);
 position.offsets.forEach((offset,index)=>{
  frets[position.first+index]=position.fret+offset;
  fingers[position.first+index]=position.fingers[index];
 });
 return [{name:`Three-string ${minor?'minor':'major'} shape`,frets,fingers}];
}

function knownShapes(chord){
 const familiar=(STANDARD_SHAPES[SHARP[chord.root]+chord.suffix]??[]).map(([name,frets,fingers])=>({
  name,frets:parseShape(frets),fingers:parseShape(fingers)
 }));
 const barres=(BARRE_SHAPES[chord.suffix]??[])
  .map(shape=>({...shape,fret:(chord.root-shape.root+12)%12}))
  .filter(shape=>shape.fret>0)
  .sort((a,b)=>a.fret-b.fret)
  .map(({fret,name,offsets,fingers})=>({
   name:`${name} · fret ${fret}`,
   frets:offsets.map(offset=>offset<0?-1:fret+offset),
   fingers:parseShape(fingers)
  }));
 const compact=familiar.length===0&&barres.length>0?compactTriad(chord):[];
 return [...familiar,...compact,...barres];
}

export function guitarShapePitches(voicing,tuning){
 return voicing.frets.flatMap((fret,string)=>fret<0?[]:[tuning[string]+fret]);
}

export function libraryGuitarShapes(chord,tuning=STANDARD_GUITAR_TUNING){
 const limit=5;
 const desiredBass=chord.bass??chord.root;
 const standard=tuning.every((note,string)=>note===STANDARD_GUITAR_TUNING[string]);
 const shapes=[];
 if(standard){
  for(const shape of knownShapes(chord)){
   const pitches=guitarShapePitches(shape,tuning);
   const pitchClasses=new Set(pitches.map(pitch=>pitch%12));
   const bass=Math.min(...pitches)%12;
   if(bass!==desiredBass||pitchClasses.size!==chord.pcs.length||!chord.pcs.every(pitch=>pitchClasses.has(pitch)))continue;
   shapes.push({...shape,bass});
  }
 }

 // Curated fingerings may sound identical. Skip repeated generated fret patterns.
 const used=new Set(shapes.map(shape=>shape.frets.join(',')));
 if(shapes.length<limit){
  for(const shape of guitarVoicings(chord,tuning,limit+used.size)){
   const key=shape.frets.join(',');
   if(used.has(key))continue;
   used.add(key);
   shapes.push(shape);
   if(shapes.length===limit)break;
  }
 }
 return shapes;
}
