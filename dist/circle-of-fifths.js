import {SCALES,chordsInKey,keyName,scaleKeySignature} from './engine.js?v=CHORDROOM_RELEASE';

const MAJOR_ROOTS=[0,7,2,9,4,11,6,1,8,3,10,5];
const SCALES_BY_MODE={
 major:SCALES.find(scale=>scale.id==='ionian'),
 minor:SCALES.find(scale=>scale.id==='aeolian')
};
const CENTER=200;
const SVG_NS='http://www.w3.org/2000/svg';

function svgElement(tag,attributes={}){
 const element=document.createElementNS(SVG_NS,tag);
 for(const [name,value] of Object.entries(attributes))element.setAttribute(name,value);
 return element;
}

function point(radius,degrees){
 const angle=degrees*Math.PI/180;
 return [CENTER+radius*Math.sin(angle),CENTER-radius*Math.cos(angle)];
}

function sector(inner,outer,degrees){
 const start=degrees-14.6,end=degrees+14.6;
 const outerStart=point(outer,start),outerEnd=point(outer,end);
 const innerStart=point(inner,start),innerEnd=point(inner,end);
 return `M ${outerStart} A ${outer},${outer} 0 0 1 ${outerEnd} L ${innerEnd} A ${inner},${inner} 0 0 0 ${innerStart} Z`;
}

function wheelLabel(radius,angle,className){
 const [x,y]=point(radius,angle);
 return svgElement('text',{x,y,class:className,'text-anchor':'middle','dominant-baseline':'central','aria-hidden':'true'});
}

export function createCircleOfFifths({openScale,renderChords}){
 const get=id=>document.getElementById(`circle-${id}`);
 const wheel=get('wheel');
 const wheelButtons={major:[],minor:[]};
 const centerNote=wheelLabel(15,0,'circle-center-note');
 const centerMode=wheelLabel(23,180,'circle-center-mode');
 let selection={position:0,mode:'major'};
 let flats=false;

 function render(){
  const {position,mode}=selection;
  const relativeMode=mode==='major'?'minor':'major';
  const key=wheelButtons[mode][position].key;
  const relative=wheelButtons[relativeMode][position].key;
  const currentName=keyName(key,flats);
  const relativeName=keyName(relative,flats);
  const {marks}=scaleKeySignature(key.root,SCALES_BY_MODE[mode],flats);

  for(const ring of Object.values(wheelButtons)){
   for(const {button,label,key:buttonKey} of ring){
    const name=keyName(buttonKey,flats);
    const selected=buttonKey===key;
    label.textContent=name.replace(' major','').replace(' minor','m');
    button.setAttribute('aria-label',name);
    button.setAttribute('aria-pressed',String(selected));
    button.setAttribute('tabindex',selected?'0':'-1');
    button.classList.toggle('relative',buttonKey===relative);
   }
  }

  centerNote.textContent=currentName.split(' ')[0];
  centerMode.textContent=mode;
  get('key').textContent=currentName;
  get('relative').textContent=relativeName;
  get('signature').textContent=marks.length?marks.join(', '):'No sharps or flats';
  renderChords(chordsInKey(key,flats));
 }

 function select(position,mode){
  selection={position,mode};
  render();
  wheelButtons[mode][position].button.focus();
 }

 for(const [mode,inner,outer] of [['major',132,194],['minor',68,128]]){
  MAJOR_ROOTS.forEach((majorRoot,position)=>{
   const root=mode==='major'?majorRoot:(majorRoot+9)%12;
   const angle=position*30;
   const button=svgElement('g',{class:`circle-sector circle-${mode}`,role:'button'});
   const label=wheelLabel((inner+outer)/2,angle,'circle-sector-label');
   button.append(svgElement('path',{d:sector(inner,outer,angle)}),label);
   button.addEventListener('click',()=>select(position,mode));
   button.addEventListener('keydown',event=>{
    const count=MAJOR_ROOTS.length;
    const destination={
     ArrowRight:[(position+1)%count,mode],
     ArrowLeft:[(position+count-1)%count,mode],
     ArrowUp:[position,'major'],
     ArrowDown:[position,'minor'],
     Home:[0,mode],
     End:[count-1,mode],
     Enter:[position,mode],
     ' ':[position,mode]
    }[event.key];
    if(!destination)return;
    event.preventDefault();
    select(...destination);
   });
   wheelButtons[mode].push({button,label,key:{root,mode}});
   wheel.append(button);
  });
 }

 const hub=svgElement('g',{class:'circle-hub','aria-hidden':'true'});
 hub.append(svgElement('circle',{cx:CENTER,cy:CENTER,r:63}),centerNote,centerMode);
 wheel.append(hub);
 get('scale').addEventListener('click',()=>{
  const {position,mode}=selection;
  openScale(wheelButtons[mode][position].key.root,SCALES_BY_MODE[mode].id);
 });

 const guide=get('guide');
 const guideButton=get('guide-open');
 guideButton.addEventListener('click',()=>{
  guide.returnValue='';
  guide.showModal();
  guide.scrollTop=0;
 });
 get('guide-close').addEventListener('click',()=>guide.close());
 get('guide-example').addEventListener('click',()=>guide.close('example'));
 guide.addEventListener('close',()=>{
  if(guide.returnValue==='example')select(MAJOR_ROOTS.indexOf(7),'major');
  else guideButton.focus();
 });

 render();
 return {setSpelling(useFlats){
  if(flats===useFlats)return;
  flats=useFlats;
  render();
 }};
}
