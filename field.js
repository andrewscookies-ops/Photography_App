/* Meter Pro • field controls */
document.addEventListener('DOMContentLoaded',()=>{
'use strict';
const $=id=>document.getElementById(id), val=id=>$(id).value;
const set=(id,s)=>{$(id).textContent=s}, add=(id,s)=>$(id).insertAdjacentHTML('beforeend',s);
const on=(id,fn)=>$(id).addEventListener('click',fn);
const fill=(id,rows)=>$(id).replaceChildren(...rows.map(([v,name])=>new Option(name,v)));
const signed=x=>(x>0?'+':'')+Number(x.toFixed(2));
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('field.'+key))??fallback}catch{return fallback}};
function save(key,data){
  try{localStorage.setItem('field.'+key,JSON.stringify(data));return true}
  catch{set('storageError','Storage unavailable or full. Export your rolls before clearing data.');return false}
}
const wrap=document.querySelector('.wrap');
wrap.insertAdjacentHTML('afterbegin',`
<div id="storageError" role="alert"></div>
<section id="instrument" aria-label="Exposure controls">
  <div class="rail"><div id="modes" aria-label="Exposure mode">
  <button title="Program" aria-label="Program" data-mode="P">P</button><button title="Aperture priority" aria-label="Aperture priority" data-mode="A">A</button><button title="Shutter priority" aria-label="Shutter priority" data-mode="S">S</button><button title="Manual" aria-label="Manual" data-mode="M">M</button>
  </div><span id="modeName"></span></div>
  <div id="dials" class="trio">
    <button id="sensitivity" aria-controls="isoPanel" aria-expanded="false"><small id="isoLabel">ISO</small><b id="isoReading"></b></button>
    <label><small id="apLabel">Aperture</small><b id="apReading" aria-hidden="true"></b><select id="ap" aria-label="Aperture"></select></label>
    <label><small id="timeLabel">Shutter</small><b id="timeReading" aria-hidden="true"></b><select id="time" aria-label="Shutter speed"></select></label>
  </div>
  <div id="scale" role="meter" aria-label="Exposure relative to target" aria-valuemin="-3" aria-valuemax="3"><i></i></div>
  <div class="rail marks"><span>−3</span><span>2</span><span>1</span><span>0</span><span>1</span><span>2</span><span>+3</span></div>
  <div class="rail"><div id="meterOffset"><span id="deviation"></span><small id="stopNote" hidden>Between stops</small></div><div id="comp"><button id="darker" aria-label="Decrease exposure compensation">−</button><button id="zero" title="Reset compensation"></button><button id="lighter" aria-label="Increase exposure compensation">+</button></div></div>
  <div id="gearSummary"><span id="gearLine"></span></div><div id="panelActions"></div>
</section>
<div id="isoPanel" class="card" hidden>
  <div class="rail isoHeading"><span class="section-header">ISO settings</span>
    <button id="isoClose" type="button" class="icon-btn" aria-label="Close ISO settings">✕</button>
  </div>
</div>`);
$('isoPanel').append($('quickISOGroup'));
add('isoPanel',`<div class="pair"><label>Auto ISO minimum<select id="isoFloor"></select></label><label>Auto ISO ceiling<select id="isoCeiling"></select></label><label>Slowest Auto shutter<select id="floorTime"></select></label></div>`);
fill('isoFloor',[25,50,64,100,125,160,200,400,800,1600].map(n=>[n,n]));
$('isoFloor').value=100;
fill('isoCeiling',[100,200,400,800,1600,3200,6400,12800,25600,51200].map(n=>[n,n]));
$('isoCeiling').value=51200;
fill('floorTime',[[0,'Automatic'],...[15,30,60,125,250,500,1000,2000,4000].map(n=>[n,'1/'+n])]);
$('recommendedCard').querySelector('.section-header').textContent='Exposure notes';
const lightHeading=$('lightCard').querySelector('.section-header');
lightHeading.innerHTML='<span>Scene light<small>Drag to match the light</small></span>';
lightHeading.append($('cameraMeterOpen'));
$('evCtrl').insertAdjacentHTML('beforeend','<div class="marks rail"><span>−4</span><span>0</span><span>4</span><span>8</span><span>12</span><span>16</span></div>');
document.querySelector('#evDescriptor .ev-numeric').append($('calBtn'));
const gearBtn=$('gearToggle');
$('whyToggle').textContent='Why these settings?';
gearBtn.insertAdjacentHTML('afterbegin',`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
  <circle cx="12" cy="12" r="10.5"/><circle cx="12" cy="12" r="7"/>
  <path d="M8.5 12a3.5 3.5 0 0 1 3.5-3.5" stroke-linecap="round"/>
</svg>`);
const panels=[['whyToggle','whyDetails'],['altToggle','altSection']];
$('gearSummary').append($('whyToggle'));
$('panelActions').append($('altToggle'));
$('isoPanel').after($('recommendedCard'));
$('lightCard').append($('warning'));
// Keep the container and its contents in sync even after restoring a suspended tab.
let openPanel=null;
function syncPanels(){
  for(const [trigger,panel] of panels){
    const visible=panel===openPanel;
    $(panel).hidden=!visible;
    $(trigger).setAttribute('aria-expanded',String(visible));
  }

  $('recommendedCard').hidden=!(openPanel==='whyDetails'||openPanel==='altSection');
}
for(const [trigger,panel] of panels){
  $(trigger).setAttribute('aria-controls',panel);
  $(trigger).addEventListener('click',event=>{
    event.preventDefault();
    openPanel=openPanel===panel?null:panel;
    showISO(false);
    syncPanels();
  });
}
window.addEventListener('pageshow',syncPanels);
syncPanels();
// These two controls share the space under their row, independent of exposure notes.
const setupPanels=[['creativeToggle','creativeCard'],['gearToggle','gearCard']];
for(const [trigger,panel] of setupPanels){
  $(trigger).setAttribute('aria-controls',panel);
  $(trigger).setAttribute('aria-expanded','false');
  on(trigger,()=>{
    const opening=$(panel).hidden;
    for(const [button,card] of setupPanels){
      const visible=opening&&card===panel;
      $(card).hidden=!visible;
      $(button).setAttribute('aria-expanded',String(visible));
    }
  });
}
$('autoISOHint').setAttribute('aria-live','polite');
add('gearCard',`<div class="fieldGroup"><div class="pair"><label>Saved kits<select id="kits"></select></label><label>Kit name<input id="kitName" maxlength="48"></label></div>
<div class="pair"><button id="kitSave">Save kit</button><button id="kitDelete">Remove kit</button></div><div class="sub" id="kitInfo" role="status"></div></div>`);
$('advancedToggle').insertAdjacentHTML('beforebegin',`
<details id="previewPanel" class="card fieldGroup" open><summary>Exposure preview</summary>
<svg id="preview" viewBox="0 0 320 126" role="img" aria-label="Illustration of exposure, background blur and subject movement">
<defs><filter id="depth"><feGaussianBlur id="bokeh" stdDeviation="1"/></filter><filter id="motion" x="-60%" width="220%"><feGaussianBlur id="trail" stdDeviation="0"/></filter>
<filter id="cameraShake"><feGaussianBlur id="previewShake" edgeMode="duplicate" stdDeviation="0"/></filter></defs>
<g filter="url(#cameraShake)"><rect width="320" height="126" fill="#e5ceb0"/>
<g data-layer="road"><g filter="url(#depth)"><circle cx="237" cy="33" r="23" fill="#fff6ce"/>
<path d="M-65 87H-10L55 24 90 52 152 9 240 78 294 40 340 90H385V130H-65" fill="#7e9086"/>
<path d="M-65 95H-10L40 61 68 77 110 45 235 103 330 65H385V130H-65" fill="#425951"/></g>
<path d="M-65 96H385V126H-65" fill="#b2a48b"/><path d="M-74 116H394" stroke="#fcf3d7" stroke-width="2" stroke-dasharray="23 14"/>
<path stroke="#f8eacc" stroke-width="5" stroke-dasharray="4 33" d="M-56 93H385"/>
<path stroke="#293d39" stroke-width="4" d="M17 90V68M63 90V76M245 90V69M296 90V74"/></g>
<g data-layer="car" filter="url(#motion)"><path d="M91 101V85L115 80 128 65H162L180 80 202 85V101Z" fill="#ae3822"/>
<path d="M122 80L132 69H158L172 80" fill="#292927"/>
<circle cx="114" cy="101" r="10" fill="#242722"/><circle cx="180" cy="101" r="10" fill="#242722"/></g></g></svg>
<p class="sub" id="previewCaption"></p><p id="lesson"></p>
</details>

<div id="fieldBook" class="card fieldGroup">
<section id="rollPanel">
<div class="rollMeter"><small>Current exposure</small><b id="rollExposure"></b><span id="rollGear"></span></div>
<div id="newRoll"><div class="pair"><label>Film stock<select id="stock"></select></label><label>Frames<input id="capacity" type="number" min="1" max="999" value="36" list="sizes"></label></div>
<datalist id="sizes"><option>12</option><option>24</option><option>36</option></datalist><p id="stockInfo" class="sub"></p>
<button id="startRoll">Load film &amp; start roll</button></div>
<div id="currentRoll" hidden><p id="framesLeft"></p>
<label>Frame note<input id="shotNote" maxlength="240"></label>
<div class="pair"><label>Location (optional)<input id="place" maxlength="100"></label><label>Reference photo<input id="reference" type="file" accept="image/*"></label></div>
<button id="logShot">Log frame</button><button id="endRoll">Finish roll</button></div>
<p id="rollMsg" role="status"></p>
<button id="rollHistory">View exposure history</button><div id="archives"><h3>Roll archive</h3><label>Roll<select id="rolls"></select></label>
<label>Development &amp; scan notes<textarea id="lab" rows="2" maxlength="1500"></textarea></label>
<button id="export">Export roll with photos · JSON</button><div id="contactSheet"></div></div>
<p class="sub">Saved only in this browser. Reference photos are reduced to thumbnails. Export before clearing site data.</p></section>
<details id="filterPanel" class="fieldGroup"><summary>ND filters &amp; timer</summary>
<div class="pair"><label>Filter stops<input id="nd" type="number" min="0" max="24" step="any" value="10"></label><label>Base shutter<input id="baseTime" placeholder="Current shutter"></label></div>
<div class="rail" id="filters">${[0,3,6,10,15].map(n=>'<button>'+n+'</button>').join('')}</div>
<p id="filtered"></p><label>Target seconds (optional)<input id="wanted" type="number" min="0.001" step="any"></label><p id="needed"></p>
<b id="countdown"></b><div class="pair"><button id="startTimer">Start timer</button><button id="stopTimer">Stop</button></div>
<p class="sub">Keep this screen open with sound on. Background timers can pause.</p></details>
<details id="sunPlanner"><summary id="openPlanner"><span class="adv-chevron" aria-hidden="true">›</span><span class="summary-label">Sun &amp; stars</span></summary>
<div class="fieldGroup mt-body"><h3>Daylight</h3>
<label>Date<input type="date" id="day"></label>
<div class="pair"><label>Latitude<input type="number" id="latitude" step="any"></label><label>Longitude<input type="number" id="longitude" step="any"></label></div>
<button id="locate">Use my location</button><p id="sun"></p><h3>Star photography</h3>
<div class="pair"><label>Focal length (mm)<input type="number" id="starLens" min="1"></label><label>Crop factor<input id="crop" type="number" min=".1" step=".1" value="1"></label></div><p id="stars"></p></div></details>

<section id="preferences"><label>Distance units<select id="units"><option value="ft">Imperial (ft)</option><option value="m">Metric (m)</option></select></label><p id="offline" class="sub">Checking offline availability…</p></section>
</div>`);
$('advancedToggle').remove();
$('advancedDrawer').querySelectorAll(':scope > .section-header,:scope > .mt-intro').forEach(el=>el.remove());
$('fieldBook').insertAdjacentHTML('beforebegin','<button id="expert" aria-expanded="false" aria-controls="fieldBook advancedDrawer">Advanced</button>');
// Keep calculators inline with the meter. Give journals their own screens.
function toolScreen(id,title,trigger,prepare){
 const panel=$(id),dialog=document.createElement('dialog');
 dialog.className='toolScreen';dialog.id=id+'Screen';
 dialog.setAttribute('aria-labelledby',id+'Title');
 dialog.innerHTML='<div class="journalBar"><button type="button">‹ Meter</button><h2 id="'+id+'Title"></h2></div><div class="journalBody fieldGroup"></div>';
 document.body.append(dialog);
 set(id+'Title',title);
 panel.classList.add('card');
 dialog.lastElementChild.append(panel);
 const back=dialog.querySelector('button');
 back.onclick=()=>dialog.close();
 $(trigger).setAttribute('aria-controls',dialog.id);
 on(trigger,()=>{
   $('settingsMenu').style.display='none';
   if(prepare)prepare();
   dialog.showModal();dialog.scrollTop=0;
 });
 return dialog;
}
const titleButton=$('titleButton'),titleMenu=$('titleMenu');
function toggleTitle(open){
 titleMenu.hidden=!open;
 titleButton.setAttribute('aria-expanded',String(open));
 if(open)$('settingsMenu').style.display='none';
}
on('titleButton',()=>toggleTitle(titleMenu.hidden));
function outsideTitle(e){
 if(!titleMenu.hidden&&!$('titleNav').contains(e.target))toggleTitle(false);
}
document.addEventListener('pointerdown',outsideTitle);
document.addEventListener('focusin',outsideTitle);
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!titleMenu.hidden){
   toggleTitle(false);titleButton.focus({preventScroll:true});
 }
});
titleMenu.addEventListener('click',e=>{
 if(!titleMenu.hidden&&e.target.closest('button')){
   toggleTitle(false);titleButton.focus({preventScroll:true});
 }
},true);
toolScreen('tips','Tips','helpBtn');
$('tips').hidden=false;
const rollScreen=toolScreen('rollPanel','Film rolls','openRolls',prepareRoll);
const prefs=toolScreen('preferences','Preferences','preferencesBtn');
prefs.classList.add('preferencesScreen');
prefs.querySelector('button').textContent='Done';
const drawer=$('advancedDrawer');
function toolGroup(label,...ids){
 const heading=document.createElement('h3');
 heading.textContent=label;drawer.append(heading);
 for(const id of ids)drawer.append($(id));
}
toolGroup('Shooting','mtIncident','mtDof','mtMotion','mtBracket','sunPlanner');
toolGroup('Long exposure','filterPanel','mtReciprocity');
toolGroup('Film','mtPushPull');
{
 const title=$('filterPanel').querySelector('summary');
 title.insertAdjacentHTML('afterbegin','<span class="adv-chevron" aria-hidden="true">›</span>');
}
for(const [id,title] of Object.entries({mtIncident:'Incident meter',mtDof:'Depth of field',mtMotion:'Motion & panning',mtReciprocity:'Reciprocity correction',mtPushPull:'Push / pull film'})){
 $(id).querySelector('.summary-label').textContent=title;
}
let mode='P',thirds=0,shift=0,apertures=[],times=[],lastGear='',restoring=false;
const camera=()=>findCameraByName(val('cameraSelect'));
const lens=()=>findLensByName(val('lensSelect'));
const motionTimes=[1/15,1/30,1/125,1/500,1/1000];
const focal=()=>lens()?focalValueForLens(lens()):+val('focalInput')||50;
const auto=()=>$('isoAutoBtn').getAttribute('aria-pressed')==='true'&&currentCaptureMode()!=='film';
const near=(list,x)=>list.reduce((a,b)=>Math.abs(Math.log2(a/x))<Math.abs(Math.log2(b/x))?a:b);
const pairText=r=>'ISO '+r.iso+' • f/'+r.N+' • '+fmtSh(r.t);
function scales(){
  const c=camera(),l=lens(),key=[val('cameraSelect'),val('lensSelect'),focal()].join('|');
  if(key===lastGear)return;
  lastGear=key;
  const bounds=l?lensApertureAtFocal(l,focal()):{minA:1,maxA:32};
  const stops=c?.aperture_step==='full'?[1,1.4,2,2.8,4,5.6,8,11,16,22,32,45,64]:
    [1,1.1,1.2,1.4,1.6,1.8,2,2.2,2.5,2.8,3.2,3.5,4,4.5,5,5.6,6.3,7.1,8,9,10,11,13,14,16,18,20,22,25,29,32,36,40,45,51,57,64];
  apertures=[...new Set([bounds.minA,...stops.filter(n=>n>bounds.minA&&n<bounds.maxA),bounds.maxA])];
  const fastest=1/(c?.max_shutter_den||8000);
  times=(c?.shutter_step==='full'?shuttersFull:shuttersThird).filter(t=>t>=fastest&&(c?.name!=='Pentax K1000'||t<=1));
  if(!times.includes(fastest))times.push(fastest);
  const n=+val('ap')||8,t=+val('time')||1/125;
  fill('ap',apertures.map(n=>[n,'f/'+n]));fill('time',times.map(t=>[t,fmtSh(t)]));
  $('ap').value=near(apertures,n);$('time').value=near(times,t);
  $('floorTime').querySelectorAll('option').forEach(o=>o.disabled=+o.value>1/fastest);
  if(+val('floorTime')>1/fastest)$('floorTime').value=0;
}
window.dialTargets=()=>({N:'AM'.includes(mode)?+val('ap'):0,t:'SM'.includes(mode)?+val('time'):0,maxTime:1/+val('floorTime')});
window.fieldBracket=(r,span,step,param)=>{
  const ap=param==='aperture',list=ap?apertures:times;
  if(!list.length)return;
  const center=near(list,ap?r.N:r.t),idx=list.indexOf(center);
  const full=camera()?.[ap?'aperture_step':'shutter_step']==='full';
  const stride=full?1:step*3,count=span*(full?1:3);
  const frames=[];
  for(let i=-Math.round(count/stride);i<=Math.round(count/stride);i++){
    const v=list[idx-Math.sign(i)*Math.round(Math.abs(i*stride))];
    if(v)frames.push(signed((ap?-2:1)*Math.log2(v/center))+' EV · '+(ap?'f/'+v:fmtSh(v)));
  }
  set('brOut',frames.join('  /  ')+(!full&&step===.5?' · Rounded to available dial positions.':'')+(frames.length<2*Math.round(count/stride)+1?' · Limited by gear.':''));
};
// The compact readout is outside document flow so scrolling cannot shift its trigger.
const topMeter=$('topMeter'),topSlider=$('topSlider');
const mainTrack=$('evCtrl').querySelector('.ev-track'),pinnedTrack=$('topAdjust');
let pinLine=0,watchTrack;
const sceneLabel=$('evDescLabel'),topScene=$('topScene');
function syncLightAccess(){
  const pin=!topMeter.hidden&&mainTrack.getBoundingClientRect().top<=pinLine;
  if(pinnedTrack.hidden===pin){
    pinnedTrack.hidden=!pin;
    $('evCtrl').style.visibility=pin?'hidden':'';
  }
  const showScene=pin&&sceneLabel.getBoundingClientRect().bottom<=pinnedTrack.getBoundingClientRect().bottom;
  if(topScene.hidden===showScene)topScene.hidden=!showScene;
}
function pinMeter(){
  const hide=$('dials').getBoundingClientRect().bottom>document.querySelector('header').getBoundingClientRect().bottom;
  topMeter.hidden=hide;
  watchTrack?.disconnect();
  if(!hide){
    // Swap at the same track center. The native 12px thumb travels 6px
    // inside each end of its track, unlike the centered main handle.
    const track=mainTrack.getBoundingClientRect(),bar=topMeter.getBoundingClientRect();
    pinLine=bar.bottom+(44-track.height)/2;
    topMeter.style.setProperty('--track-inset',(track.left-bar.left-6)+'px');
    watchTrack=new IntersectionObserver(syncLightAccess,{rootMargin:'-'+Math.floor(pinLine)+'px 0px 0px 0px',threshold:[0,1]});
    watchTrack.observe(mainTrack);
    watchTrack.observe(sceneLabel);
  }
  syncLightAccess();
}
const watchDials=new IntersectionObserver(pinMeter,{rootMargin:'-54px 0px 0px 0px',threshold:[0,0.01]});
watchDials.observe($('dials'));
window.addEventListener('scroll',syncLightAccess,{passive:true});
window.addEventListener('pageshow',event=>{
  if(!event.persisted){
    for(const panel of wrap.querySelectorAll('details[open]:not(#previewPanel)'))panel.open=false;
    window.scrollTo(0,0);
  }
  pinMeter();
});
window.addEventListener('resize',pinMeter);
topSlider.addEventListener('input',()=>{
  const next=+topSlider.value;
  if(exposureMeterSource==='incident')setIncidentEV(next);
  else{
    selectSceneReading();
    setEvControlValue(next,'api');
  }
});
function refreshTopMeter(r){
  const incident=exposureMeterSource==='incident';
  const value=effectiveEV();
  set('topISO','ISO '+r.iso);
  set('topAperture','f/'+r.N);
  set('topTime',fmtSh(r.t));
  set('topValue','EV '+value.toFixed(1));
  set('topScene',EV_DESC[String(Math.round(value))]||(incident?'Incident light':'Scene light'));
  set('topSource',incident?'Incident EV':'Scene EV');
  topSlider.max=incident?20:16;
  topSlider.value=value.toFixed(1);
  topSlider.setAttribute('aria-valuetext',value.toFixed(1)+' EV');
}
function render(limited){
  const r=window.fieldExposure,d=evFromExposure(r.N,r.t,r.iso),err=effectiveEV()-thirds/3-d;
  $('ap').value=r.N;$('time').value=r.t;
  refreshTopMeter(r);
  set('rollExposure',pairText(r)+' · EV '+effectiveEV().toFixed(1));
  set('rollGear',[val('cameraSelect'),val('lensSelect'),currentFilm()?.name].filter(Boolean).join(' · '));
  renderIntent(r);
  set('apReading','f/'+r.N);
  set('timeReading',fmtSh(r.t));
  set('isoReading',r.iso);set('isoLabel',auto()?'ISO · AUTO':'ISO · FIXED');
  set('modeName',({P:'Program',A:'Aperture priority',S:'Shutter priority',M:'Manual'})[mode]);
  document.querySelectorAll('#modes button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
  $('apLabel').classList.toggle('lock','AM'.includes(mode));$('timeLabel').classList.toggle('lock','SM'.includes(mode));
  $('scale').style.setProperty('--pin',Math.min(100,Math.max(0,50+err*100/6))+'%');
  $('scale').setAttribute('aria-valuenow',Math.min(3,Math.max(-3,err)).toFixed(2));
  set('deviation',Math.abs(err)<.15?'On target':signed(err)+' EV '+(err>0?'over':'under'));
  $('stopNote').hidden=limited||Math.abs(err)<.15;
  set('zero','EV '+signed(thirds/3));
  for(const id of ['cameraSelect','lensSelect','filmSelect'])if(val(id)!=='__custom__')$(id).dataset.current=val(id);
  set('gearLine',[val('cameraSelect'),val('lensSelect'),currentFilm()?.name].filter(Boolean).join('  /  ')||'No gear selected');
  set('output',pairText(r));set('headerRecommendation',pairText(r));
  const reason='At EV '+effectiveEV().toFixed(1)+', '+(auto()?'Auto ISO chose ':'fixed ISO is ')+r.iso+'. '+(mode==='P'?'Program balances motion and depth.':mode==='A'?'Aperture stays fixed as light changes.':mode==='S'?'Shutter speed stays fixed as light changes.':'Both dials stay fixed. '+(auto()?'Choose fixed ISO for full manual exposure.':'Follow the meter to adjust exposure.'));
  const displayReason=mode==='P'?(shift?'You shifted to an equivalent pair. ':
    'Program compared the available aperture and shutter combinations at ISO '+r.iso+'. ')+
    (getCI().panning?'Panning favors a longer shutter. ':getCI().tripod?'Tripod mode allows slower shutter speeds. ':
     getCI().freeze<.5?'A slower shutter allows motion blur. ':'Faster shutter speeds help reduce blur. '):reason+' ';
  const detail=Math.abs(err)<.15?'This pair is on target.':(limited?'The selected limits leave ':'The target falls between dial settings. This pair is ')+
    Math.abs(err).toFixed(2)+' EV '+(err>0?'over.':'under.');
  set('whyDetails',displayReason+detail);
  set('lesson',reason+' Opening the lens one stop doubles the light. Halving the exposure time offsets that change.');
  $('preview').style.filter='brightness('+Math.max(.1,Math.min(4,2**((err+thirds/3)/2)))+')';
  $('bokeh').setAttribute('stdDeviation',Math.min(8,10/r.N));
  $('trail').setAttribute('stdDeviation',Math.min(18,r.t*190)+' 0');
  $('starLens').placeholder=focal();
  const step=$('mtBracketStep'),full=camera()?.[val('mtBracketParam')==='aperture'?'aperture_step':'shutter_step']==='full';
  for(const o of step.options)o.disabled=full&&+o.value<1;
  if(step.selectedOptions[0]?.disabled)step.value=1;
  updateDOF();updateMotion();updateBracket();updateReciprocity();updatePushPull();
  filters();stars();
}
// Search the actual dials together. Full-stop markings such as f/11 and
// 1/125 are rounded, so equivalent settings can differ by a fraction of a stop.
function chooseExposure(ev,iso,locks,available){
  const stops=locks.N?[locks.N]:apertures;
  const speeds=locks.t?[locks.t]:available;
  const ci=getCI(),mm=focal();
  const minEV=evFromExposure(stops[0],speeds[0],iso);
  const maxEV=evFromExposure(stops.at(-1),speeds.at(-1),iso);
  const desiredN=[Math.min(16,stops.at(-1)),11,8,4,stops[0]][Math.round(ci.blur*4)];
  const targetN=Math.min(stops.at(-1),Math.max(stops[0],desiredN));
  const targetT=motionTimes[Math.round(ci.freeze*4)]
    *Math.max(.25,Math.min(4,50/mm))*(ci.panning?3:1);
  const handheld=!ci.tripod&&!ci.panning&&ci.freeze>=.5;
  const steady=1/Math.max(60,2*mm);
  // Choose one consistent representative per full stop before comparing
  // distances. Otherwise tiny differences in marked values can swap the
  // preferred pair several times within one interval on the light slider.
  const c=camera();
  const full=c?.shutter_step==='full'&&c?.aperture_step==='full';
  const groups=new Map();
  const options=[];
  let closest=Infinity;
  for(const N of stops){
    const depth=2*Math.log2(N/targetN);
    for(const t of speeds){
      const error=Math.abs(ev-evFromExposure(N,t,iso));
      if(!full&&error>closest+.1)continue;
      closest=Math.min(closest,error);
      const motion=Math.log2(t/targetT);
      const shake=handheld?Math.max(0,Math.log2(t/steady)):0;
      const depthWeight=1+6*Math.abs(ci.blur-.5);
      const motionWeight=ci.panning||ci.freeze!==.5?4:ci.tripod?0:.6;
      // Avoid slow handheld exposures, but never trade away a full stop to do so.
      const cost=depthWeight*depth**2+motionWeight*motion**2+20*shake**2;
      const candidate={N,t,error,cost};
      if(full){
        // A lens can open to a partial stop (e.g. f/1.7). Keep that
        // option distinct from the regular full-stop aperture scale.
        const av=2*Math.log2(N);
        const mark=(Math.abs(av-Math.round(av))<.1?Math.round(av):av)-Math.round(Math.log2(t));
        if(!groups.has(mark)||cost<groups.get(mark).cost)groups.set(mark,candidate);
      }else options.push(candidate);
    }
  }
  if(full){
    const best=[...groups.values()].reduce((a,b)=>b.error<a.error?b:a);
    return {N:best.N,t:best.t,minEV,maxEV};
  }
  const tolerance=ev<minEV||ev>maxEV?0:.1;
  const best=options.filter(o=>o.error<=closest+tolerance)
    .reduce((a,b)=>b.cost<a.cost||(b.cost===a.cost&&b.error<a.error)?b:a);
  return {N:best.N,t:best.t,minEV,maxEV};
}
let pairs=[];
// Keep the visible controls in place if a reading changes content above them.
// Measure only while the light strip is pinned, never when opening a panel.
function readingAnchor(){
  if(pinnedTrack.hidden||topMeter.hidden||restoring)return;
  const edge=pinnedTrack.getBoundingClientRect().bottom;
  const controls=wrap.querySelectorAll('#evInput,#creativeToggle,.intent-row,#previewPanel summary,#expert,#fieldBook summary,#advancedDrawer summary,#incidentDial,#advancedDrawer .mt-grid,#fieldBook .pair');
  for(const el of controls){
    const rect=el.getBoundingClientRect();
    if(rect.top>=innerHeight)break;
    if(rect.bottom>edge)return {el,top:rect.top};
  }
}
window.recalc=function(){
  const anchor=readingAnchor();
  scales();
  $('evBias').value=-thirds/3;
  // Update ISO once. Running the legacy meter here would render a second
  // recommendation and two complete alternative tables on every slider step.
  const locks=dialTargets(),iso=getSelectedISO(),ev=effectiveEV()-thirds/3;
  refreshISOControls();
  const available=auto()&&!locks.t?times.filter(x=>x<=locks.maxTime):times;
  let {N,t,minEV,maxEV}=chooseExposure(ev,iso,locks,available);
  const baseline=evFromExposure(N,t,iso);
  pairs=apertures.map(n=>({N:n,t:near(available,requiredShutter(baseline,iso,n)),iso}))
    .filter(p=>Math.abs(evFromExposure(p.N,p.t,iso)-baseline)<.25);
  if(mode==='P'&&shift){
    const index=pairs.findIndex(r=>r.N===N);
    shift=Math.max(-index,Math.min(shift,pairs.length-1-index));
    ({N,t}=pairs[index+shift]);
  }
  const r=window.fieldExposure={iso,N,t};
  const delta=ev-evFromExposure(N,t,iso);
  const warnings=[];
  const limited=ev<minEV-.15||ev>maxEV+.15;
  if(limited){
    const constraint=mode==='P'?'At the gear limits':mode==='A'?'Aperture locked':mode==='S'?'Shutter locked':'Both dials locked';
    const action=delta>0?(mode==='P'?'Use an ND filter or less light.':'Use a faster shutter or smaller aperture.'):
      (mode==='P'?'Add light or use a longer timed exposure.':'Open the lens or slow the shutter.');
    warnings.push(constraint+' · '+Math.abs(delta).toFixed(1)+' stops '+(delta>0?'over. ':'under. ')+action);
  }
  const ci=getCI();
  const slow=!ci.tripod&&!ci.panning&&t>shakeThreshold(focal());
  if(slow)warnings.push('Slow handheld shutter. Brace the camera or use a tripod.');
  if(mode==='M'&&auto())warnings.push('Auto ISO is active. Tap ISO for full manual control.');
  const shortWarning=limited
    ? ({P:'Gear limit',S:'Shutter locked',A:'Aperture locked',M:'Dials locked'}[mode]+' · ')+Math.abs(delta).toFixed(1)+' stops '+(delta>0?'over':'under')
    : slow?'Slow shutter · Brace or use a tripod.'
    : warnings.length?'Auto ISO active · Tap ISO for manual.':'';
  set('warning',shortWarning);
  const rows=pairs.filter(p=>p.N!==N);
  for(const id of ['altTable','altTableFull']){
    const body=$(id).querySelector('tbody');body.replaceChildren();
    for(const row of id==='altTable'?rows.slice().sort((a,b)=>Math.abs(Math.log(a.N/N))-Math.abs(Math.log(b.N/N))).slice(0,4):rows){
      const tr=body.insertRow();
      for(const v of [row.iso,'f/'+row.N,fmtSh(row.t)])tr.insertCell().textContent=v;
    }
  }
  $('noPairs').hidden=rows.length>0;
  $('altTable').parentElement.hidden=!rows.length;
  $('toggleFull').parentElement.hidden=rows.length<=4;
  syncPanels();
  $('altToggle').title='Equivalent pairs at this ISO, ignoring dial locks';
  render(limited);
  if(warnings.length)$('whyDetails').append(' '+warnings.join(' '));
  if(anchor){
    const delta=anchor.el.getBoundingClientRect().top-anchor.top;
    // Do not scroll the active slider back across its own pin threshold.
    const limit=mainTrack.getBoundingClientRect().top-pinLine;
    const correction=Math.max(delta,Math.ceil(limit));
    if(Math.abs(correction)>=1)window.scrollBy(0,correction);
  }
};
function changeMode(m){mode=m;shift=0;recalc()}
for(const b of $('modes').children)b.onclick=()=>changeMode(b.dataset.mode);
$('ap').onchange=()=>changeMode('SM'.includes(mode)?'M':'A');
$('time').onchange=()=>changeMode('AM'.includes(mode)?'M':'S');
for(const [id,n] of [['darker',-1],['zero',0],['lighter',1]])on(id,()=>{thirds=n?Math.max(-9,Math.min(9,thirds+n)):0;shift=0;recalc()});
function showISO(open){
 $('isoPanel').hidden=!open;
 $('sensitivity').setAttribute('aria-expanded',String(open));
}
function closeISO(){
 showISO(false);
 $('sensitivity').focus({preventScroll:true});
}
on('isoClose',closeISO);
$('isoPanel').addEventListener('keydown',e=>{if(e.key==='Escape')closeISO()});
on('sensitivity',()=>{
 if(currentCaptureMode()==='film'){if(!$('gearCard').offsetHeight)gearBtn.click();$('isoSelect').scrollIntoView({block:'center'});return}
 showISO($('isoPanel').hidden);
 if(!$('isoPanel').hidden){openPanel=null;syncPanels()}
});
let touch;
$('dials').ontouchstart=e=>touch=e.touches[0];
$('dials').ontouchend=e=>{
 const dx=e.changedTouches[0].clientX-touch.clientX;
 if(mode==='P'&&Math.abs(dx)>48&&Math.abs(e.changedTouches[0].clientY-touch.clientY)<32){shift+=Math.sign(dx);recalc()}
};
$('isoFloor').onchange=()=>{if(+val('isoFloor')>+val('isoCeiling'))$('isoCeiling').value=val('isoFloor');recalc()};
$('isoCeiling').onchange=()=>{if(+val('isoFloor')>+val('isoCeiling'))$('isoFloor').value=val('isoCeiling');recalc()};
for(const id of ['floorTime','mtBracketParam'])$(id).addEventListener('change',()=>recalc());
function view(advanced){
 $('expert').setAttribute('aria-expanded',String(advanced));
 $('fieldBook').hidden=!advanced;
 $('advancedDrawer').style.display=advanced?'block':'none';
}
on('expert',()=>{
 const opening=$('fieldBook').hidden;
 view(opening);
 if(opening){
   const top=$('expert').getBoundingClientRect().top;
   if(top>innerHeight-255)window.scrollBy(0,top-Math.max(65,innerHeight-320));
 }
});
function night(enabled){document.documentElement.classList.toggle('redLight',enabled);$('night').setAttribute('aria-pressed',enabled)}
on('night',()=>night(!document.documentElement.classList.contains('redLight')));
function units(feet){
 for(const id of ['mtDofDistance','mtMotionDistance']){
   const el=$(id),scale=feet ? .3048 : 1;
   if(!el.dataset.unit&&feet)el.value=id==='mtDofDistance'?10:30;
   if(el.dataset.unit&&el.value&&el.dataset.unit!==val('units'))el.value=+(+el.value*(feet?1/.3048:.3048)).toFixed(3);
   el.dataset.unit=val('units');el.step='any';el.min=.1/scale;
   el.parentElement.firstChild.textContent=(id==='mtDofDistance'?'Focus':'Subject')+' distance ('+val('units')+')';
 }
}
$('units').value=read('distanceUnits','ft');
$('units').onchange=()=>{save('distanceUnits',val('units'));units(val('units')==='ft');recalc()};
const keys=['captureMode','cameraSelect','lensSelect','focalInput','filmSelect','isoSelect','quickISO','isoFloor','isoCeiling','floorTime','mtDofFormat'];
// Each strip illustrates the requested look, independent of the metered result.
const segments=['ciBlurSeg','ciMoveSeg','ciGrainSeg'];
const looks=[
 ['Background',['Sharp','Mostly sharp','Balanced','Soft','Very soft']],
 ['Motion',['Motion blur','Slight blur','Balanced','Sharp','Freeze action']],
 ['Grain / noise',['Clean','Fine','Balanced','Grainy','Gritty']]
];
// Use one scene at every step so the only difference is texture.
function textureSample(i){
 const canvas=document.createElement('canvas');
 canvas.width=120;canvas.height=80;
 canvas.setAttribute('aria-hidden','true');
 const ctx=canvas.getContext('2d');
 const sky=ctx.createLinearGradient(0,0,0,80);
 sky.addColorStop(0,'#83959a');sky.addColorStop(.62,'#f1d29e');
 ctx.fillStyle=sky;ctx.fillRect(0,0,120,80);
 ctx.fillStyle='#fff0ca';ctx.beginPath();ctx.arc(75,32,13,0,Math.PI*2);ctx.fill();
 for(const [color,path] of [['#8c8573','M0 48L26 28 59 49 95 34 120 44V80H0Z'],['#535e56','M0 47L24 41 64 59 100 44 120 46V80H0Z'],['#2d3735','M0 56Q40 72 84 55L120 51V80H0Z']]){
   ctx.fillStyle=color;ctx.fill(new Path2D(path));
 }
 const pixels=ctx.getImageData(0,0,120,80);
 let seed=32;
 const random=()=>((seed=seed*16807%2147483647)/2147483647);
 const size=[1,1,1,2,2][i];
 for(let y=0;y<80;y+=size)for(let x=0;x<120;x+=size){
   const noise=(random()+random()-1)*[0,24,52,58,98][i];
   for(let dy=y;dy<Math.min(80,y+size);dy++)for(let dx=x;dx<x+size;dx++){
     const offset=4*(dy*120+dx);
     for(let c=0;c<3;c++)pixels.data[offset+c]+=noise;
   }
 }
 ctx.putImageData(pixels,0,0);
 return canvas;
}
function intentFrame(row,i){
 const blur=[0,.55,1.2,2.1,3.5][i];
 const trail=[4,2.4,1,.45,0][i];
 const id='look'+row+i;
 const scene=row===0?`
  <filter id="${id}"><feGaussianBlur stdDeviation="${blur}"/></filter>
  <g filter="url(#${id})"><circle cx="43" cy="10" r="6" fill="#edac50"/>
  <path fill="#738d96" d="M-4 27L13 6l11 13 8-9 20 20 12-10v23H-4Z"/>
  <path fill="#fcf0ce" d="M7 13l6-7 6 7-6-3Z"/>
  <path fill="#425955" d="M-4 21L9 31l11-10 12 10 20-14 12 5v20H-4Z"/>
  <path fill="#263f39" d="M9 17l-6 14h4l-5 6h15l-6-6h4Zm40 5-8 16h16Z"/></g>
  <path fill="#2c2923" stroke="#f9e3b7" stroke-width=".9" d="M18 42l2-11q1-4 7-5v-3a6 6 0 1 1 6 0v3q6 1 7 5l2 11Z"/>`:
  `<g data-layer="road"><circle cx="11" cy="9" r="5" fill="#efb35e"/>
  <path fill="#97a7a0" d="M-16 19H0l16-7 16 7L49 9l11 6h16v15H-16Z"/>
  <path fill="#59625e" d="M-16 26H76v14H-16z"/><path stroke="#f8dfaa" stroke-width="1.5" stroke-dasharray="10 6" d="M-16 35H76"/>
  <path stroke="#455d54" stroke-width="2" d="M5 26V17M15 26V15M47 26V13M55 26V18"/></g>
  <g data-layer="car" filter="url(#${id})">
  <path fill="#b23f24" stroke="#632e25" d="M11 28v-8l6-1 6-6h13l8 6 7 2v7Z"/>
  <path fill="#f5ead0" d="M20 19l4-5h4v5Zm10 0v-5h5l6 5zM46 22h5v2h-5z"/>
  <path stroke="#efbb69" d="M12 25h38"/>
  <g fill="#e7d5b0" stroke="#282722" stroke-width="3"><circle cx="20" cy="28" r="3"/><circle cx="42" cy="28" r="3"/></g></g>`;
 const artwork=row===1?`<defs><filter id="${id}" x="-50%" width="200%"><feGaussianBlur stdDeviation="${trail} 0"/></filter>
 <filter id="${id}Shake"><feGaussianBlur data-shake="" edgeMode="duplicate" stdDeviation="0"/></filter></defs><g filter="url(#${id}Shake)">${scene}</g>`:scene;
 return `<svg aria-hidden="true" viewBox="0 0 60 40" preserveAspectRatio="xMidYMid slice"><rect width="60" height="40" fill="#e9dec0"/>${artwork}</svg>`;
}
segments.forEach((id,row)=>{
 const strip=$(id),[title,names]=looks[row];
 strip.previousElementSibling.remove();
 strip.setAttribute('role','group');
 strip.setAttribute('aria-label',title);
 strip.insertAdjacentHTML('beforebegin',`<div class="lookTitle"><strong>${title}</strong><span id="${id}Choice"></span></div>`);
 strip.insertAdjacentHTML('afterend',`<div class="lookEnds"><span>${names[0]}</span><span>${names[4]}</span></div>`);
 [...strip.children].forEach((b,i)=>{
   b.setAttribute('aria-label',names[i]);
   b.title=names[i];
   if(row<2)b.innerHTML=intentFrame(row,i);
   else b.replaceChildren(textureSample(i));
 });
});
$('ciGrainSeg').parentElement.insertAdjacentHTML('afterend','<div class="sub" id="fixedTexture"></div>');
const support=$('ciTripod2').closest('div');
support.insertAdjacentHTML('beforeend','<button id="resetIntent" type="button">Reset look</button>');
$('ciSummary').hidden=true;
support.insertAdjacentHTML('afterend','<div class="sub" id="intentNote"></div>');
// A fresh choice starts from the recommended pair, preserving any dial locks.
$('creativeCard').addEventListener('click',e=>{
 if(e.target.closest('button,input'))shift=0;
},true);
on('resetIntent',()=>{
 for(const id of segments)for(const b of $(id).children)b.classList.toggle('active',b.dataset.val==='balanced');
 $('ciTripod2').checked=$('ciPanning2').checked=false;
 updateCISummary();recalc();
});
// Transfer only directional motion. Aperture blur stays on the mountains.
function setMotionLayer(svg,id,pan){
 const car=svg.querySelector('[data-layer="car"]'),road=svg.querySelector('[data-layer="road"]');
 (pan?car:road).removeAttribute('filter');
 (pan?road:car).setAttribute('filter','url(#'+id+')');
}
// Shake moves the entire frame. Tracking and depth of field are separate.
function shakeThreshold(mm){return 1.1/Math.max(30,mm)}
function cameraShake(seconds,mm,ci,scale){
 if(ci.tripod)return '0';
 const stops=Math.max(0,Math.log2(seconds/shakeThreshold(mm)));
 if(!stops)return '0';
 const amount=Math.min(2,stops*.65)*scale;
 return ci.panning?'0 '+amount*.4:amount*.65+' '+amount;
}
function renderMotion(ci,r){
 const pan=ci.panning;
 const shake=cameraShake(r.t,focal(),ci,2.5);
 $('previewShake').setAttribute('stdDeviation',shake);
 const caption=ci.tripod
   ?(pan?'Tripod pan · Steady tracking keeps the car sharp as the background streaks.':'Tripod · The camera stays still. A slower shutter blurs the moving car.')
   :pan?'Panning · Follow the car to streak the background.':
    shake!=='0'?'Handheld · At this speed, camera shake can soften the whole scene.':'Handheld · This speed limits camera shake.';
 set('previewCaption',caption);
 $('preview').setAttribute('aria-label',caption);
 const strip=$('ciMoveSeg');
 const support=ci.tripod?(pan?'Tripod pan':'Tripod'):(pan?'Panning':'Handheld');
 if(strip.dataset.support===support)return;
 strip.dataset.support=support;
 const title=ci.tripod?support:pan?'Panning':'Motion';
 const names=pan?['Long streaks','Soft streaks','Balanced','Nearly sharp','Still background']:looks[1][1];
 strip.previousElementSibling.firstElementChild.textContent=title;
 strip.setAttribute('aria-label',title);
 strip.nextElementSibling.firstElementChild.textContent=names[0];
 strip.nextElementSibling.lastElementChild.textContent=names[4];
 [...strip.children].forEach((button,i)=>{
   const svg=button.querySelector('svg');
   setMotionLayer(svg,svg.querySelector('filter').id,pan);
   // The strip illustrates the five reference speeds at 50 mm.
   svg.querySelector('[data-shake]').setAttribute('stdDeviation',cameraShake(motionTimes[i]*(pan?3:1),50,ci,1));
   button.title=names[i];
   button.setAttribute('aria-label',names[i]);
 });
 setMotionLayer($('preview'),'motion',pan);
}
function renderIntent(r){
 const ci=getCI();
 renderMotion(ci,r);
 const film=currentCaptureMode()==='film',fixed=!auto();
 const texture=$('ciGrainSeg'),label=currentGrainLabel();
 texture.previousElementSibling.firstElementChild.textContent=label;
 texture.setAttribute('aria-label',label);
 $('fixedTexture').hidden=!fixed;
 if(fixed){
   const tips=film?['Choose a fine-grain film for a smoother look.','Try a fine-grain film in good light.','Grain depends on your film and processing.','Try a grainier film stock on your next roll.','Try a coarse-grained film on your next roll.']:
    ['Use a lower ISO or add light.','Try a slightly lower ISO.','Enable Auto ISO to follow this preference.','A higher ISO can add noise.','Try higher ISO or add texture in editing.'];
   set('fixedTexture',tips[Math.round(getCI().grain*4)]);
 }
 const locked=['AM'.includes(mode),'SM'.includes(mode),false];
 segments.forEach((id,row)=>{
   const strip=$(id);
   for(const b of strip.children)b.setAttribute('aria-pressed',String(b.classList.contains('active')));
   const name=strip.querySelector('.active')?.getAttribute('aria-label')||'Balanced';
   const value=[ 'f/'+r.N,fmtSh(r.t),'ISO '+r.iso ][row];
   set(id+'Choice',(locked[row]?'Locked':name)+' · '+value);
 });
 const note=mode!=='P'?'Choose P to let the meter adjust both dials.':
   ci.panning?'Follow your subject as you shoot to streak the background.':
   ci.tripod?'A tripod steadies the scene. Use a faster shutter to freeze the car.':
   ci.freeze<.5?'Keep the camera still to blur only the moving subject.':'';
 $('intentNote').hidden=!note;
 set('intentNote',note);
}

function settings(){
 return {...Object.fromEntries(keys.map(k=>[k,val(k)])),manual:$('isoAutoBtn').getAttribute('aria-pressed')!=='true',
   intent:segments.map(k=>$(k).querySelector('.active')?.dataset.val),tripod:$('ciTripod2').checked,pan:$('ciPanning2').checked,
   night:document.documentElement.classList.contains('redLight')};
}
function snapshot(){return {...window.fieldExposure,thirds,ev:effectiveEV(),source:exposureMeterSource,date:new Date().toISOString(),setup:settings(),film:currentFilm()?.name}}
function assign(k,v){if(v==null||v==='__custom__')return;const e=$(k);if(e.options&&![...e.options].some(o=>o.value===String(v)))return;e.value=v}
function restore(s){
 restoring=true;mode='P';shift=thirds=0;
 assign('captureMode',s.captureMode);$('captureMode').dispatchEvent(new Event('change'));
 refreshCameras();assign('cameraSelect',s.cameraSelect);refreshLenses();assign('lensSelect',s.lensSelect);
 updateFocalConstraint(lens(),true);
 refreshFilms();assign('filmSelect',s.filmSelect);refreshISOForSelectedBrand();
 for(const k of keys.slice(3))assign(k,s[k]);
 if(s.manual===($('isoAutoBtn').getAttribute('aria-pressed')==='true'))$('isoAutoBtn').click();
 assign('quickISO',s.quickISO);
 segments.forEach((k,i)=>$(k).querySelector('[data-val="'+s.intent?.[i]+'"]')?.click());
 $('ciTripod2').checked=!!s.tripod;$('ciPanning2').checked=!!s.pan;updateCISummary();
 units(val('units')==='ft');night(!!s.night);showISO(false);
 lastGear='';restoring=false;recalc();
}
function recall(x){
 restore({...x.setup,manual:true,quickISO:x.iso});
 selectSceneReading();
 if(x.source==='incident'||x.ev>16)setIncidentEV(x.ev);else setEvControlValue(x.ev,'api');updateMeterSourceUI();
 thirds=x.thirds??0;
 $('ap').value=near(apertures,x.N);$('time').value=near(times,x.t);changeMode('M');
 window.scrollTo(0,0);
}
const kits=read('kits',[]);
function kitList(){fill('kits',[['','Select kit'],...kits.map((k,i)=>[i,k.name])])}
kitList();
on('kitSave',()=>{
 const name=val('kitName').trim();
 if(!name)return set('kitInfo','Give the kit a name first.');
 const i=kits.findIndex(k=>k.name===name);
 if(i>=0&&!confirm('Replace this kit?'))return;
 kits[i<0?kits.length:i]={name,setup:settings()};
 if(save('kits',kits)){kitList();$('kitName').value='';set('kitInfo','Saved '+name)}
});
$('kits').onchange=()=>{if(val('kits')){const k=kits[val('kits')];restore(k.setup);$('kitName').value=k.name;set('kitInfo','Loaded '+k.name)}};
on('kitDelete',()=>{if(val('kits')&&confirm('Remove this saved kit?')){kits.splice(+val('kits'),1);save('kits',kits);kitList();set('kitInfo','Kit removed.')}});
on('gearReset',()=>{
 $('kits').value='';
 $('kitName').value='';
 set('kitInfo','');
 thirds=0;
 changeMode('P');
});
$('captureMode').addEventListener('change',()=>{showISO(false);changeMode('P')});
const journal=createExposureHistory({snapshot,recall,pairText,read,save,thumbnail});
let stocks=allFilms();
fill('stock',stocks.map((f,i)=>[i,f.name]));
function stockDetails(){
 const f=stocks[val('stock')];
 const info=$('stockInfo');
 info.textContent='ISO '+f.box_iso+' · '+(f.name.startsWith('Ilford')?'Black and white':/Tri-X|T-Max|Acros/.test(f.name)?'Black and white':filmsBuiltin.includes(f)?'Color negative':'Custom film');
 function source(url,label){
   const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener';a.textContent=label;info.append(a);
 }
 if(f.name==='Kodak Gold 200'){
   info.append(' · Daylight balanced, vivid colors, fine grain. Latitude −2 to +3 stops. ');
   source('https://www.kodak.com/en/still-film/product/consumer/gold-200-film/','Kodak');
 }
 if(f.name==='Ilford HP5+ 400'){
   info.append(' · Wide latitude, fine grain and moderate contrast. ');
   source('https://www.ilfordphoto.com/hp5-plus-120','HP5 Plus');
 }
 if(f.name.startsWith('Ilford')){
   const a=document.createElement('a');a.href='https://www.ilfordphoto.com/amfile/file/download/file/1964/product/698/';a.target='_blank';a.textContent=' Ilford exposure guide';info.append(a);
 }
}
$('stock').onchange=stockDetails;stockDetails();
on('rollHistory',()=>{rollScreen.close();$('openHistory').click()});
function prepareRoll(){
 syncRolls();
 if(active())return;
 const current=currentFilm()?.name||stocks[val('stock')]?.name;
 stocks=allFilms();fill('stock',stocks.map((f,i)=>[i,f.name]));
 $('stock').value=Math.max(0,stocks.findIndex(f=>f.name===current));stockDetails();
}
let rolls=read('rolls',[]);
const active=()=>rolls.find(r=>!r.finished);
function archive(){
 const roll=rolls[val('rolls')];if(!roll)return;
 $('lab').value=roll.lab||'';$('contactSheet').replaceChildren();
 roll.shots.forEach((x,i)=>{
   const row=document.createElement('p');
   row.textContent='#'+(i+1)+' · '+pairText(x)+' · '+new Date(x.date).toLocaleString()+' · '+[x.setup.lensSelect,x.place,x.note].filter(Boolean).join(' / ');
   if(x.photo){const img=new Image();img.src=x.photo;img.alt='Frame '+(i+1);row.append(img)}
   $('contactSheet').prepend(row);
 });
}
function book(selected){
 const roll=active();$('newRoll').hidden=!!roll;$('currentRoll').hidden=!roll;
 set('rollTitle',roll?'Frame '+(roll.shots.length+1)+' of '+roll.size:rolls.length?rolls.length+' archived':'Start a roll');
 set('logShot',roll?'Log frame '+(roll.shots.length+1):'Log frame');
 if(roll)set('framesLeft',roll.stock+' · '+(roll.size-roll.shots.length)+' frames left');
 $('archives').hidden=!rolls.length;
 fill('rolls',rolls.map((r,i)=>[i,'#'+(rolls.length-i)+' '+r.stock+' · '+r.shots.length+' frames']));
 const index=rolls.findIndex(r=>r.started===selected);
 if(index>=0)$('rolls').value=index;
 archive();
}
function syncRolls(){
 const selected=rolls[val('rolls')]?.started;
 const previous=active()?.started;
 rolls=read('rolls',[]);
 if(previous!==active()?.started){
   $('shotNote').value=$('reference').value='';
   set('rollMsg','');
 }
 book(selected);
}
window.addEventListener('storage',e=>{
 if(e.key==='field.rolls'&&!rollScreen.open)syncRolls();
 if(['field.rolls','field.history','field.frameEdits'].includes(e.key)&&!$('journal').open)journal.refresh();
});
// Always edit the latest roll under a shared lock, including after decoding a photo.
// 'started' stays stable when newer rolls change the archive indexes.
async function editRolls(change){
 function write(){
   const list=JSON.parse(localStorage.getItem('field.rolls')??'[]');
   if(!Array.isArray(list)){
     set('rollMsg','Rolls unavailable. Reopen Film rolls before saving.');
     return false;
   }
   if(!change(list)){
     set('rollMsg','This roll changed in another tab. Reopen Film rolls before saving.');
     return false;
   }
   if(!save('rolls',list)){
     set('rollMsg','Unable to save this change. Check device storage.');
     return false;
   }
   rolls=list;
   return true;
 }
 try{return navigator.locks?await navigator.locks.request('meter-pro-rolls',write):write()}
 catch{set('rollMsg','Unable to update film rolls. Please try again.');return false}
}
$('rolls').onchange=archive;
$('lab').oninput=()=>{
 const id=rolls[val('rolls')].started,text=val('lab');
 editRolls(list=>{
   const target=list.find(r=>r.started===id);
   if(!target||list.length!==rolls.length||target.lab!==rolls.find(r=>r.started===id)?.lab)return false;
   target.lab=text;
   return true;
 });
};
on('startRoll',async()=>{
 const size=+val('capacity'),f=stocks[val('stock')];
 if(!Number.isInteger(size)||size<1||size>999)return set('rollMsg','Choose 1–999 frames.');
 const stock=allFilms().find(item=>item.brand===f.brand&&item.box_iso===f.box_iso);
 if(stock?.name!==f.name)return set('rollMsg','Check the film stock under Gear first.');
 $('startRoll').disabled=true;
 const saved=await editRolls(list=>{
   if(list.some(r=>!r.finished))return false;
   list.unshift({stock:f.name,size,started:new Date().toISOString(),shots:[]});
   return true;
 });
 $('startRoll').disabled=false;
 if(!saved)return;
 // Loading a roll changes the film speed, not the photographer's dial locks.
 if(currentCaptureMode()!=='film'){
   const savedMode=mode,n=+val('ap'),t=+val('time');
   $('captureMode').value='film';
   $('captureMode').dispatchEvent(new Event('change'));
   $('ap').value=near(apertures,n);
   $('time').value=near(times,t);
   mode=savedMode;
 }
 assign('filmSelect',f.brand);
 refreshISOForSelectedBrand();
 assign('isoSelect',f.box_iso);
 recalc();
 $('shotNote').value=$('reference').value='';
 set('rollMsg','');book();
});
on('endRoll',async()=>{
 const id=active()?.started;
 if(!id||!confirm('Finish this roll and keep it in the archive?'))return;
 if(await editRolls(list=>{
   const roll=list.find(r=>r.started===id&&!r.finished);
   if(!roll)return false;
   roll.finished=new Date().toISOString();
   return true;
 })){set('rollMsg','Roll archived.');book()}
});
async function thumbnail(file,size=320,quality=.65){
 if(!file)return;
 const img=new Image(),url=URL.createObjectURL(file);
 try{
   img.src=url;await img.decode();
   const c=document.createElement('canvas'),ratio=Math.min(1,size/Math.max(img.width,img.height));
   c.width=img.width*ratio;c.height=img.height*ratio;
   c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',quality);
 }finally{URL.revokeObjectURL(url)}
}
async function log(){
 const roll=active();
 if(!roll)return;
 if(roll.stock!==currentFilm()?.name){alert('Select '+roll.stock+' in Film mode to continue this roll.');return}
 const x={...snapshot(),note:val('shotNote'),place:val('place')};
 $('logShot').disabled=$('endRoll').disabled=true;
 try{
   x.photo=await thumbnail($('reference').files[0]);
   let frame,complete;
   if(!await editRolls(list=>{
     const target=list.find(r=>r.started===roll.started&&!r.finished);
     if(!target||target.shots.length>=target.size)return false;
     frame=target.shots.push(x);
     complete=frame===target.size;
     if(complete)target.finished=x.date;
     return true;
   }))return;
   $('shotNote').value=$('reference').value='';
   set('rollMsg',(complete?'Roll complete. ':'')+'Frame '+frame+' saved to history.');
   book();journal.refresh();
 }catch{alert('Could not read this image. Choose a JPEG or clear the photo.')}
 finally{$('logShot').disabled=$('endRoll').disabled=false}
}
on('logShot',log);
on('export',()=>{
 const r=rolls[val('rolls')],a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([JSON.stringify(r,null,2)],{type:'application/json'}));a.download='Roll-'+r.started.slice(0,10)+'-'+(rolls.length-val('rolls'))+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
});
let seconds=0,timer,audio,wake;
function duration(t){
 if(t<1)return +t.toPrecision(4)+' s';
 return (t>=60?Math.floor(t/60)+' min ':'')+ +(t%60).toFixed(2)+' s';
}
function filters(){
 const t=val('baseTime').trim()?parseShutterText(val('baseTime')):window.fieldExposure?.t;
 const n=+val('nd'),film=currentFilm(),curve=RECIP_TABLE[film?.name];
 seconds=0;
 if(!(t>0&&n>=0&&n<=24&&val('nd'))){set('filtered','Enter a shutter time and 0–24 stops.');set('needed','');return}
 const raw=t*2**n;
 seconds=curve?curve(raw):raw;
 set('filtered',fmtSh(t)+' × '+Number((2**n).toFixed(2))+' → '+duration(raw)+(film&&raw>1?(curve?' · '+film.name+' corrected ≈ '+duration(seconds):' · No film correction available.'):''));
 set('needed',+val('wanted')>0?'Filter for target before film correction · '+(+val('wanted')>=t?Math.log2(+val('wanted')/t).toFixed(2)+' stops':'Target is faster than base.'):'');
}
for(const id of ['nd','baseTime','wanted'])$(id).oninput=filters;
for(const b of $('filters').children)b.onclick=()=>{$('nd').value=b.textContent;filters()};
function stop(){clearInterval(timer);wake?.release();$('startTimer').disabled=false;set('countdown','')}
on('stopTimer',stop);
on('startTimer',()=>{
 if(!(seconds>0&&Number.isFinite(seconds)))return;
 const end=Date.now()+seconds*1000;
 $('startTimer').disabled=true;
 try{audio??=new AudioContext();audio.resume()}catch{}
 navigator.wakeLock?.request('screen').then(w=>{if($('startTimer').disabled)wake=w;else w.release()}).catch(()=>{});
 timer=setInterval(()=>{
   const left=end-Date.now();
   if(left>0){set('countdown',duration(left/1000));return}
   stop();set('countdown','Time up');
   if(audio){const osc=audio.createOscillator();osc.connect(audio.destination);osc.start();osc.stop(audio.currentTime+.45)}
 },50);
});
SunCalc.addTime(-4,'goldStart','goldEnd');
function sun(){
 const lat=+val('latitude'),lon=+val('longitude');
 if(!val('latitude')||!val('longitude')||Math.abs(lat)>90||Math.abs(lon)>180||!val('day'))return set('sun','Enter valid coordinates and a date.');
 const noon=new Date(val('day')+'T12:00:00Z');
 const data=SunCalc.getTimes(new Date(+noon-lon*240000),lat,lon);
 const clock=d=>isNaN(+d)?'—':d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
 set('sun','Blue · '+clock(data.dawn)+' – '+clock(data.goldStart)+' / '+clock(data.goldEnd)+' – '+clock(data.dusk)+'\nGolden · '+clock(data.goldStart)+' – '+clock(data.goldenHourEnd)+' / '+clock(data.goldenHour)+' – '+clock(data.goldEnd)+'\nSunrise '+clock(data.sunrise)+' · Sunset '+clock(data.sunset)+'\nDevice time · '+Intl.DateTimeFormat().resolvedOptions().timeZone+' · — means no crossing.');
}
$('day').value=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
on('locate',()=>{
 if(!navigator.geolocation)return set('sun','Enter coordinates manually.');
 navigator.geolocation.getCurrentPosition(p=>{$('latitude').value=p.coords.latitude.toFixed(5);$('longitude').value=p.coords.longitude.toFixed(5);sun()},()=>set('sun','Location unavailable. Enter coordinates manually.'),{timeout:10000});
});
function stars(){
 const f=+val('starLens')||focal(),crop=+val('crop');
 set('stars',f>0&&crop>0?'Stars · Try '+(500/f/crop).toFixed(2)+' s or less at '+f+' mm. The 500 rule is approximate. Zoom in and shorten if stars trail.':'Enter a positive focal length and crop factor.');
}
for(const id of ['day','latitude','longitude'])$(id).oninput=sun;
for(const id of ['crop','starLens'])$(id).oninput=stars;
book();sun();
const saved=read('settings',null);
// A saved kit or older installation may contain an obsolete 'advanced' flag.
view(false);
if(saved)restore(saved);else{units(val('units')==='ft');recalc()}
let pending;
function persist(){if(!restoring)save('settings',settings())}
for(const type of ['change','click','input'])document.addEventListener(type,()=>{clearTimeout(pending);pending=setTimeout(persist,150)});
window.addEventListener('pagehide',persist);
if('serviceWorker' in navigator&&location.protocol!=='file:'){
 navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>set('offline','Ready offline on this device.')).catch(()=>set('offline','Offline setup failed. Reload while connected.'));
}else set('offline','Offline caching requires a supported browser and HTTPS.');
});

/* Share the clean public URL even when launched from a saved copy. */
(()=>{
 const dialog=document.getElementById('appShare');
 const link=document.getElementById('shareLink');
 const status=document.getElementById('shareStatus');
 const share=document.getElementById('nativeShare');
 const open=document.getElementById('openShare');
 open.onclick=()=>{
   status.textContent='';
   share.hidden=typeof navigator.share!=='function';
   share.parentElement.style.gridTemplateColumns=share.hidden?'1fr':'';
   dialog.showModal();
 };
 document.getElementById('closeShare').onclick=()=>dialog.close();
 dialog.addEventListener('click',e=>{
   if(e.target!==dialog)return;
   const r=dialog.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
 });
 dialog.addEventListener('close',()=>open.focus({preventScroll:true}));
 share.onclick=async()=>{
   try{await navigator.share({title:'Meter Pro',url:link.href})}
   catch(e){if(e.name!=='AbortError')status.textContent='Sharing unavailable. Use Copy link.'}
 };
 document.getElementById('copyShare').onclick=async()=>{
   try{await navigator.clipboard.writeText(link.href);status.textContent='Link copied.'}
   catch{
     const selection=window.getSelection(),range=document.createRange();
     range.selectNodeContents(link);selection.removeAllRanges();selection.addRange(range);
     status.textContent='Select Copy to copy the highlighted link.';
   }
 };
})();
