
/* Optional phone camera meter. No images are uploaded or retained. */
(function(){
  'use strict';
  var stream=null, capture=null, token=0, reading=null;
  var el=function(id){return document.getElementById(id);};
  var active=function(){return el('cameraMeterModal')?.style.display==='flex';};
  function msg(text,bad){var e=el('cameraMeterStatus');if(e){if(e.textContent!==text)e.textContent=text;e.style.color=bad?'var(--accent)':'var(--muted)';}}
  let previewTimer,exposureTimer,brightness=null;
  const sampleCanvas=document.createElement('canvas');
  sampleCanvas.width=sampleCanvas.height=24;
  const pixels=sampleCanvas.getContext('2d',{willReadFrequently:true});
  function state(label,live=false){
    el('finderState').textContent=label;
    el('finderState').dataset.live=String(live);
  }
  function preview(){
    const v=el('cameraMeterVideo');
    if(!stream||reading||v.readyState<2||!v.videoWidth||!pixels)return;
    const side=Math.min(v.videoWidth,v.videoHeight)*.25;
    try{
      pixels.drawImage(v,(v.videoWidth-side)/2,(v.videoHeight-side)/2,side,side,0,0,24,24);
      const p=pixels.getImageData(0,0,24,24).data;
      let sum=0;
      for(let i=0;i<p.length;i+=4)sum+=.2126*p[i]+.7152*p[i+1]+.0722*p[i+2];
      const level=sum*100/(255*24*24);
      brightness=brightness===null?level:brightness*.6+level*.4;
      el('cameraMeterValue').textContent=Math.round(brightness)+'%';
      el('cameraMeterMeta').textContent='Preview brightness';
      el('cameraMeterMeasure').disabled=false;
    }catch{msg('Preview unavailable. Take a meter photo for EV.',true)}
  }
  function relativePreview(){
    reading=null;el('cameraMeterUse').disabled=true;
    msg('Live preview brightness only. Take a meter photo to get EV.');
    preview();
  }
  async function sampleExposure(request){
    if(request!==token||!active()||!capture||document.hidden)return;
    try{
      const photo=await capture.takePhoto({fillLightMode:'off'});
      if(request!==token||!active())return;
      const meta=await readPhoto(photo);
      if(request!==token||!active())return;
      if(!meta||!(meta.N>0&&meta.t>0&&meta.iso>0)||(meta.flash&1))return relativePreview();
      show(meta,'Live');
      if(!reading)return relativePreview();
      exposureTimer=setTimeout(()=>sampleExposure(request),1500);
    }catch{if(request===token&&active())relativePreview()}
  }
  let saved=[];
  function savedList(){
    const list=el('savedMeterList');list.replaceChildren();
    el('savedMeterTitle').textContent='Saved readings · '+saved.length;
    saved.forEach((sample,i)=>{
      const row=document.createElement('div'),text=document.createElement(Number.isFinite(sample.ev)?'button':'span');
      if(Number.isFinite(sample.ev)){
        text.className='recallMeter';
        text.onclick=()=>{
          stop();clear();
          el('cameraMeterMeta').textContent='Saved reading';
          ready(sample.ev-offset(),'Saved');
          el('cameraMeterModal').firstElementChild.scrollTop=0;
        };
      }
      text.textContent=sample.label+' · '+new Date(sample.at).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
      const remove=document.createElement('button');
      remove.textContent='×';remove.setAttribute('aria-label','Delete '+text.textContent);
      remove.onclick=()=>{
        if(confirm('Delete this reading?'))storeSamples(saved.filter((_,n)=>n!==i));
      };
      row.append(text,remove);list.append(row);
    });
  }
  function storeSamples(next){
    try{localStorage.setItem('field.phoneReadings',JSON.stringify(next))}
    catch{msg('Could not save. Check available storage.',true);return false}
    saved=next;savedList();return true;
  }
  function saveReading(){
    if(!reading&&brightness===null)return;
    const label=reading?'EV '+reading.ev.toFixed(1):'Brightness '+Math.round(brightness)+'%';
    if(!storeSamples([{label,at:Date.now(),ev:reading?Number(reading.ev.toFixed(1)):null},...saved]))return;
    if(reading){samples.push(reading.raw);summarize()}
    el('sampleInfo').textContent='Saved '+label+(reading&&samples.length>1?' · Range '+(Math.max(...samples)-Math.min(...samples)).toFixed(1)+' stops':'');
  }
  function clear(){reading=null;brightness=null;el('cameraMeterMeasure').disabled=true;el('cameraMeterValue').textContent='EV —';el('cameraMeterMeta').textContent='';el('cameraMeterUse').disabled=true;}
  function stop(){
    ++token;
    if(stream){stream.getTracks().forEach(function(t){try{t.stop();}catch(_){};});}
    stream=null;capture=null;
    var v=el('cameraMeterVideo');if(v){try{v.pause();}catch(_){};v.srcObject=null;}
    clearInterval(previewTimer);clearTimeout(exposureTimer);
    brightness=null;
    if(!reading)clear();
    state(reading?'Held':'Standby');
  }
  function close(){el('cameraMeterModal').style.display='none';stop();clear();}
  async function open(){
    el('cameraMeterModal').querySelectorAll('details').forEach(d=>d.open=false);
    el('cameraMeterModal').style.display='flex';samples=[];clear();summarize();msg('Requesting camera access…');
    el('cameraMeterModal').firstElementChild.scrollTop=0;await start();
  }
  async function start(){
    stop();var current=token;state('Opening');
    if(!navigator.mediaDevices?.getUserMedia){state('Offline');msg('Camera preview is not available in this browser. Try Take meter photo instead.',true);return;}
    try{
      var media=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:960}},audio:false});
      if(!active()||current!==token){media.getTracks().forEach(function(t){t.stop();});return;}
      stream=media;
      var track=stream.getVideoTracks()[0];
      var video=el('cameraMeterVideo');video.srcObject=stream;video.muted=true;video.setAttribute('playsinline','');
      await video.play();
      if(!active()||token!==current||reading)return;
      track.onended=()=>{if(current===token){stop();msg('Preview stopped. Tap Restart preview to continue.')}};
      if(typeof ImageCapture==='function'){try{capture=new ImageCapture(track);}catch(_){}}
      state('Live',true);
      preview();previewTimer=setInterval(preview,180);
      if(capture?.takePhoto){
        msg('Checking camera exposure data…');
        exposureTimer=setTimeout(()=>sampleExposure(current),650);
      }else relativePreview();
    }catch(e){
      if(!active()||token!==current||reading)return;
      stop();state('Offline');
      if(e?.name==='NotAllowedError')msg('Camera access was denied. Enable camera permission, or use Take meter photo.',true);
      else msg('Camera preview is unavailable. You can still try Take meter photo.',true);
    }
  }
  function parseJpeg(arrayBuffer){
    var v=new DataView(arrayBuffer);
    if(v.byteLength<4||v.getUint16(0,false)!==0xFFD8)return null;
    var at=2;
    while(at+4<=v.byteLength){
      if(v.getUint8(at)!==255){at++;continue;}
      var mark=v.getUint16(at,false);at+=2;
      if(mark===0xFFDA||mark===0xFFD9)break;
      if(at+2>v.byteLength)break;
      var len=v.getUint16(at,false);
      if(len<2||at+len>v.byteLength)break;
      if(mark===0xFFE1&&len>=14){
        var exif='';for(var j=0;j<6;j++)exif+=String.fromCharCode(v.getUint8(at+2+j));
        if(exif==='Exif\x00\x00')return parseTiff(v,at+8);
      }
      at+=len;
    }
    return null;
  }
  function parseTiff(v,start){
    if(start+8>v.byteLength)return null;
    var mark=v.getUint16(start,false);
    if(mark!==0x4949&&mark!==0x4D4D)return null;
    var little=mark===0x4949;
    var U16=function(p){return v.getUint16(p,little);};
    var U32=function(p){return v.getUint32(p,little);};
    var I32=function(p){return v.getInt32(p,little);};
    if(U16(start+2)!==42)return null;
    var out={}, visited={};
    function read(rel,depth){
      if(depth>3||visited[rel])return;visited[rel]=1;
      var p=start+rel;if(p<start||p+2>v.byteLength)return;
      var count=U16(p);if(count>512)return;
      for(var i=0;i<count;i++){
        var q=p+2+i*12;if(q+12>v.byteLength)break;
        var tag=U16(q),type=U16(q+2),num=U32(q+4);
        var size=({1:1,2:1,3:2,4:4,5:8,7:1,9:4,10:8})[type]||0;
        if(!size||num===0||num>10000)continue;
        var bytes=size*num;
        var a=bytes<=4?q+8:start+U32(q+8);
        if(a<0||a+Math.min(bytes,8)>v.byteLength)continue;
        var value=null;
        if(type===3)value=U16(a);
        else if(type===4)value=U32(a);
        else if(type===9)value=I32(a);
        else if(type===5){var d=U32(a+4);value=d?U32(a)/d:null;}
        else if(type===10){var d2=I32(a+4);value=d2?I32(a)/d2:null;}
        if(tag===0x8769 && value!==null)read(value,depth+1);
        else if(tag===0x829A)out.t=value;
        else if(tag===0x829D)out.N=value;
        else if(tag===0x8827)out.iso=value;
        else if(tag===0x8832 && !out.iso)out.iso=value;
        else if(tag===0x9201)out.shutterAPEX=value;
        else if(tag===0x9202)out.apertureAPEX=value;
        else if(tag===0x9204)out.exposureBias=value;
        else if(tag===0x9209)out.flash=value;
      }
    }
    try{read(U32(start+4),0);}catch(e){return null;}
    if(!out.t&&Number.isFinite(out.shutterAPEX))out.t=Math.pow(2,-out.shutterAPEX);
    if(!out.N&&Number.isFinite(out.apertureAPEX))out.N=Math.pow(2,out.apertureAPEX/2);
    return out;
  }
  async function readPhoto(blob){
    if(!blob||blob.size<12)throw new Error('No photo was captured.');
    const head=new DataView(await blob.slice(0,16).arrayBuffer());
    if(head.getUint16(0,false)===0xFFD8){
      const jpeg=parseJpeg(await blob.slice(0,2*1024*1024).arrayBuffer());
      if(jpeg?.N && jpeg.t && jpeg.iso)return jpeg;
    }
    try{
      const data=await exifr.parse(blob,{translateValues:false,reviveValues:false,gps:false,
        pick:['ExposureTime','FNumber','ISO','Flash','ExposureCompensation','ExposureBiasValue']});
      if(data)return {t:data.ExposureTime,N:data.FNumber,iso:data.ISO,flash:data.Flash,
        exposureBias:data.ExposureCompensation??data.ExposureBiasValue};
    }catch(_){}
    throw Error('No readable exposure data. Try an original JPEG or enter the settings printed in the photo details.');
  }
  let samples=[];
  function offset(){return Math.min(4,Math.max(-4,Number(el('phoneOffset').value)||0));}
  function summarize(){
    const values=samples.map(x=>x+offset());
    const low=Math.min(...values),high=Math.max(...values);
    el('sampleInfo').textContent=values.length?
      values.length+' readings · Shadows '+low.toFixed(1)+' · Highlights '+high.toFixed(1)+' · Range '+(high-low).toFixed(1)+' stops':
      'Save readings to compare light.';
    el('useMean').disabled=!values.length;
  }
  function ready(raw,origin){
    const ev=raw+offset();
    reading={raw,ev,origin};
    el('cameraMeterValue').textContent='EV '+ev.toFixed(1);
    const valid=ev>=-4&&ev<=16;
    el('cameraMeterUse').disabled=!valid;
    el('cameraMeterMeasure').disabled=false;
    state(origin==='Live'?'Live':origin,origin==='Live');
    msg(valid?(origin==='Live'?'Live EV · Save a reading or apply it to the meter.':'Reading ready. Save it or apply it to the meter.'):'Outside the meter range (−4 to 16 EV).',!valid);
  }
  function show(meta,origin){
    var N=Number(meta?.N),t=Number(meta?.t),iso=Number(meta?.iso);
    if(Number.isFinite(meta?.flash) && (meta.flash&1)){msg('Flash fired, so this cannot be treated as an ambient-light reading. Try again without flash.',true);return;}
    if(!(N>0&&t>0&&iso>0)){
      var available=[];if(N>0)available.push('f/'+N.toFixed(1));if(t>0)available.push('shutter available');if(iso>0)available.push('ISO '+Math.round(iso));
      el('cameraMeterMeta').textContent='Incomplete photo data';
      msg('Missing aperture, shutter or ISO. Try another photo or enter the settings below.',true);
      return;
    }
    var bias=Number.isFinite(meta.exposureBias)?meta.exposureBias:0;
    var ev=Math.log2(N*N/t)-Math.log2(iso/100)+bias;
    if(!Number.isFinite(ev)){msg('The exposure data was invalid. Try another reading.',true);return;}

    var shutter=t>=1?t.toFixed(2)+' s':'1/'+Math.round(1/t)+' s';
    el('cameraMeterMeta').textContent='f/'+N.toFixed(1)+' · '+shutter+' · ISO '+Math.round(iso)+(bias?(' · '+(bias>0?'+':'')+bias.toFixed(1)+' EV'):'');
    ready(ev,origin);
  }
  async function fileChanged(){
    var input=this, file=input?.files?.[0];
    if(!file)return;
    stop();const request=token;clear();msg('Reading exposure data from the photo…');
    try{
      var meta=await readPhoto(file);
      if(active()&&request===token)show(meta,'Camera photo');
    }catch(e){if(active()&&request===token)msg(e.message||'Unable to read this photo’s exposure data.',true);}
    finally{input.value='';}
  }
  function takePhoto(){
    stop();msg('Take a photo of the scene. The photo remains on your phone and is not uploaded.');
    var input=el('cameraMeterFile');if(input)input.click();
  }
  function apply(){
    if(!reading)return;
    if(reading.ev < -4 || reading.ev > 16)return;
    var ev=Math.round(reading.ev*10)/10;
    if(typeof exposureMeterSource!=='undefined')exposureMeterSource='scene';
    window.__phoneMeterApplying=true;
    window.__phoneMeterEV=ev;
    try{
      if(typeof window.setEvControlValue==='function')window.setEvControlValue(ev,'api');
      else{
        var s=el('evSlider');if(s){s.value=ev.toFixed(1);s.dispatchEvent(new Event('input',{bubbles:true}));}
      }
      if(typeof updateMeterSourceUI==='function')updateMeterSourceUI();
      if(typeof recalc==='function')recalc();
    }finally{window.__phoneMeterApplying=false;}
    close();
  }
  function bind(){
    el('cameraMeterFile').insertAdjacentHTML('afterend',`
      <div class="fieldGroup">
        <div class="pair"><button id="retryCamera">Restart preview</button><button id="pickPhoto">Open photo</button></div>
        <input hidden type="file" id="phonePhoto" accept="image/*,.heic,.heif">
        <p id="sampleInfo" class="sub" role="status"></p>
        <details><summary id="savedMeterTitle">Saved readings</summary><div id="savedMeterList"></div></details>
        <div class="pair"><button id="useMean">Average EV</button><button id="clearSamples">Reset average</button></div>
        <details><summary>Calibration &amp; manual entry</summary>
        <label>Phone correction in stops<input id="phoneOffset" type="number" min="-4" max="4" step=".1" value="0"></label>
        <p class="sub">If the phone reads 12 and your meter reads 12.5, enter +0.5. The correction applies to all phone readings.</p>
        <div class="trio"><label>ISO<input id="phoneIso" type="number" min="1"></label><label>f-stop<input id="phoneN" type="number" step="any" min=".1"></label><label>Shutter<input id="phoneT" placeholder="1/125"></label></div>
        <button id="manualPhone">Read from photo settings</button></details>
      </div>`);
    try{saved=JSON.parse(localStorage.getItem('field.phoneReadings')||'[]')}catch{}
    savedList();
    try{el('phoneOffset').value=localStorage.phoneCorrection||0;}catch(_){}
    el('phoneOffset').onchange=()=>{
      el('phoneOffset').value=offset();
      try{localStorage.phoneCorrection=offset();}catch(_){}
      if(reading)ready(reading.raw,reading.origin);
      summarize();
    };
    el('retryCamera').onclick=()=>{clear();msg('Starting preview…');start();};
    el('phonePhoto').onchange=fileChanged;
    el('pickPhoto').onclick=()=>{stop();el('phonePhoto').click();};
    el('manualPhone').onclick=()=>{
      stop();clear();
      show({N:+el('phoneN').value,iso:+el('phoneIso').value,t:parseShutterText(el('phoneT').value)},'Manual');
    };
    el('useMean').onclick=()=>{
      if(!samples.length)return;
      stop();
      el('cameraMeterMeta').textContent='Mean of '+samples.length+' EV readings';
      ready(samples.reduce((sum,x)=>sum+x,0)/samples.length,'Mean');
    };
    el('clearSamples').onclick=()=>{samples=[];summarize();};

    el('cameraMeterOpen')?.addEventListener('click',open);
    el('cameraMeterClose')?.addEventListener('click',close);
    el('cameraMeterMeasure')?.addEventListener('click',saveReading);
    el('cameraMeterTakePhoto')?.addEventListener('click',takePhoto);
    el('cameraMeterFile')?.addEventListener('change',fileChanged);
    el('cameraMeterUse')?.addEventListener('click',apply);
    el('cameraMeterModal')?.addEventListener('click',function(e){if(e.target===this)close();});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&active())close();});
    document.addEventListener('visibilitychange',function(){if(document.hidden&&active())stop();});
    window.addEventListener('pagehide',stop);
    var clearManual=function(){if(!window.__phoneMeterApplying){window.__phoneMeterEV=null;if(typeof updateMeterSourceUI==='function')updateMeterSourceUI();}};
    el('evCtrl')?.addEventListener('pointerdown',clearManual);
    el('evCtrl')?.addEventListener('keydown',clearManual);
    el('evInput')?.addEventListener('input',clearManual);
    el('luxInput')?.addEventListener('input',clearManual);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind);else bind();
})();