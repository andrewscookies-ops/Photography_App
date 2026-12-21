/* Exposure history shares the existing settings snapshots. Keep image data
   out of localStorage so saving photos doesn't consume space for meter data. */
function createExposureHistory(options){
 'use strict';
 const {snapshot,recall,pairText,read,save,thumbnail}=options;
 const $=id=>document.getElementById(id);
 const dialog=document.createElement('dialog');
 dialog.id='journal';
 dialog.setAttribute('aria-labelledby','journalTitle');
 dialog.innerHTML=`
 <div class="journalBar"><button id="journalBack">‹ Meter</button><h2 id="journalTitle">Exposure history</h2></div>
 <div class="journalBody">
 <section id="journalList">
  <div class="journalNow"><div><small>Current exposure</small><strong id="nowPair"></strong></div><button id="remember">+ Save</button></div>
  <input id="findShot" type="search" placeholder="Search notes, gear or settings" aria-label="Search exposures">
  <div class="journalFilters">
   <select id="collectionFilter" aria-label="Filter by collection"></select>
   <button id="starFilter" aria-label="Favorites only" aria-pressed="false">☆</button>
   <select id="sortShots" aria-label="Sort exposures"><option>Newest first</option><option>Oldest first</option><option>By ISO</option><option>By aperture</option></select>
  </div>
  <div id="past"></div>
  <p class="sub" id="journalInfo"></p>
  <button id="exportHistory">Export history with photos · JSON</button>
  <p class="sub">Saved in this browser only. Export before clearing site data.</p>
 </section>
 <section id="shotView" hidden>
  <div class="shotPlate"><div class="rail"><strong id="shotPair"></strong><button id="favoriteShot" aria-label="Favorite exposure"></button></div>
  <div id="shotDate"></div><div id="shotGear"></div></div>
  <button id="useShot">Use these settings</button>
  <label>Title<input id="shotTitle" maxlength="100" placeholder="Untitled exposure"></label>
  <label>Collection<input id="shotCollection" list="collectionNames" maxlength="64" placeholder="Choose or create a collection"></label>
  <datalist id="collectionNames"></datalist>
  <label>Notes<textarea id="exposureNotes" rows="3" maxlength="3000" placeholder="Location, lighting, what worked…"></textarea></label>
  <div id="photoStrip"></div>
  <label class="attach">＋ Add photos<input type="file" multiple accept="image/*" id="attachPhotos"></label>
  <p class="sub">Photos are saved as smaller copies on this device.</p>
  <div class="rail shotActions"><button id="deleteShot">Delete entry</button><button id="saveShot">Save changes</button></div>
 </section>
 <p id="journalMessage" role="status"></p>
 </div>`;
 document.body.append(dialog);
 let entries=[],stored=[],edits={},editing,photos,dirty=false,busy=false,dbPromise,listY=0;
 // Roll frames are already durable snapshots. Only store history-specific
 // edits separately, so a full roll never duplicates its photos or settings.
 const framePhotos=new Map();
 function refresh(){
   stored=read('history',[]);
   edits=read('frameEdits',{});
   entries=stored.slice();
   framePhotos.clear();
   const rolls=read('rolls',[]);
   rolls.forEach((roll,i)=>{
     const rollNumber=rolls.length-i;
     roll.shots.forEach((shot,j)=>{
       const frameId='roll/'+roll.started+'/'+j;
       const edit=edits[frameId];
       if(edit?.removed)return;
       const {photo,...exposure}=shot;
       if(photo)framePhotos.set(frameId,photo);
       entries.push({...exposure,frameId,rollNumber,frameNumber:j+1,
         film:shot.film||roll.stock,title:'Frame '+(j+1)+' · '+roll.stock,
         collection:'Roll '+rollNumber+' · '+roll.stock,
         notes:[shot.place,shot.note].filter(Boolean).join('\n'),
         photos:photo?[frameId]:[],...edit});
     });
   });
   entries.sort((a,b)=>b.date.localeCompare(a.date));
   count();
 }
 const date=x=>new Date(x.date).toLocaleString(undefined,{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
 const gear=x=>[x.frameId&&('Roll '+x.rollNumber+' · Frame '+x.frameNumber),x.setup.cameraSelect,x.setup.lensSelect,x.film].filter(Boolean).join(' · ');
 const ev=x=>'EV '+x.ev.toFixed(1);
 const message=s=>{$('journalMessage').textContent=s};
 const key=()=>crypto.randomUUID();
 function photoDB(){
   if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
     const request=indexedDB.open('meter-pro-exposures',1);
     request.onupgradeneeded=()=>request.result.createObjectStore('photos');
     request.onsuccess=()=>resolve(request.result);
     request.onerror=()=>reject(request.error);
   }).catch(e=>{dbPromise=null;throw e});
   return dbPromise;
 }
 async function imageStore(ids,action='get'){
   if(!ids.length)return [];
   if(action!=='put'&&ids.some(id=>id.startsWith('roll/'))){
     const external=ids.filter(id=>!id.startsWith('roll/'));
     const results=await imageStore(external,action);
     if(action==='delete')return results;
     let i=0;
     return ids.map(id=>id.startsWith('roll/')?framePhotos.get(id):results[i++]);
   }
   const db=await photoDB();
   return new Promise((resolve,reject)=>{
     const tx=db.transaction('photos',action==='get'?'readonly':'readwrite');
     const store=tx.objectStore('photos');
     const requests=ids.map(item=>action==='put'?store.put(item.data,item.id):store[action](item));
     tx.oncomplete=()=>resolve(requests.map(r=>r.result));
     tx.onabort=()=>reject(tx.error);
   });
 }
 function count(){$('historyCount').textContent=entries.length===1?'1 exposure':entries.length+' exposures'}
 function commit(next,frame){
   const storage=frame?'frameEdits':'history';
   const prev=frame?edits:stored;
   if(JSON.stringify(read(storage,frame?{}:[]))!==JSON.stringify(prev)){
     message('History changed in another tab. Reopen Exposure history to see the latest entries.');
     return false;
   }
   let data;
   if(frame){
     const entry=next.find(x=>x.frameId===frame);
     const patch=entry?{title:entry.title,collection:entry.collection,notes:entry.notes,
       favorite:entry.favorite,photos:entry.photos}:{removed:true};
     data={...edits,[frame]:patch};
   }else data=next.filter(x=>!x.frameId);
   if(!save(storage,data)){message('Storage is full. Export your history before freeing space.');return false}
   if(frame)edits=data;else stored=data;
   entries=next;count();return true;
 }
 function remember(){
   refresh();
   const x={...snapshot(),id:key()};
   if(commit([x,...entries]))return x;
 }
 function collections(){
   const names=[...new Set(entries.map(x=>x.collection).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
   const filter=$('collectionFilter'),selected=filter.value;
   filter.replaceChildren(new Option('Collections',''),...names.map(n=>new Option(n,n)));
   if(names.includes(selected))filter.value=selected;
   $('collectionNames').replaceChildren(...names.map(n=>new Option(n,n)));
 }
 // Only load photo covers near the visible portion of the history.
 const covers=new IntersectionObserver(items=>{
   for(const {target,isIntersecting} of items){
     if(!isIntersecting)continue;
     covers.unobserve(target);
     imageStore([target.dataset.photo]).then(([url])=>{
       if(!url||!target.isConnected)return;
       const img=new Image();img.alt='';img.src=url;target.replaceChildren(img);
     }).catch(()=>{}); // The EV remains visible if a photo is unavailable.
   }
 },{root:dialog,rootMargin:'300px'});
 function list(){
   const term=$('findShot').value.trim().toLowerCase();
   const collection=$('collectionFilter').value;
   const starred=$('starFilter').getAttribute('aria-pressed')==='true';
   const matches=entries.filter(x=>(!starred||x.favorite)&&(!collection||collection===x.collection)&&
     (!term||[x.title,x.collection,x.notes,gear(x),date(x),pairText(x),ev(x)].join(' ').toLowerCase().includes(term)));
   const order=$('sortShots').selectedIndex;
   if(order===1)matches.reverse();
   if(order>1)matches.sort((a,b)=>order===2?a.iso-b.iso:a.N-b.N);
   const past=$('past');
   covers.disconnect();
   past.replaceChildren();
   for(const x of matches){
     const b=document.createElement('button');
     b.className='shotRow';
     b.innerHTML='<span class="shotCover" aria-hidden="true"></span><span><b></b><strong></strong><small></small></span><span aria-hidden="true">›</span>';
     const cover=b.firstChild;
     cover.textContent=ev(x);
     if(x.photos?.length){
       cover.dataset.photo=x.photos[0];
       covers.observe(cover);
     }
     b.querySelector('b').textContent=(x.favorite?'★ ':'')+(x.title||x.collection||date(x));
     b.querySelector('strong').textContent=pairText(x);
     b.querySelector('small').textContent=[x.title||x.collection?date(x):gear(x),x.frameId?'Roll '+x.rollNumber:x.title&&x.collection,x.photos?.length?x.photos.length+(x.photos.length===1?' photo':' photos'):''].filter(Boolean).join(' · ')||ev(x);
     b.onclick=()=>edit(x);
     past.append(b);
   }
   $('journalInfo').textContent=!entries.length?'Save the current exposure to start your collection.':!matches.length?'No matches. Try another search or filter.':matches.length+' of '+entries.length+' saved';
   $('exportHistory').hidden=!entries.length;
 }
 function showList(){
   editing=null;dirty=false;photos=[];
   $('photoStrip').replaceChildren();
   $('shotView').hidden=true;$('journalList').hidden=false;
   $('journalBack').textContent='‹ Meter';$('journalTitle').textContent='Exposure history';
   $('nowPair').textContent=pairText(snapshot());
   collections();list();dialog.scrollTop=listY;
 }
 function leave(){
   if(busy||dirty&&!confirm('Discard unsaved changes?'))return;
   message('');
   if(editing)showList();else dialog.close();
 }
 $('openHistory').onclick=()=>{
   refresh();listY=0;message('');
   dialog.showModal();showList();
 };
 $('journalBack').onclick=leave;
 dialog.onclose=()=>{
   covers.disconnect();$('past').replaceChildren();$('photoStrip').replaceChildren();
   editing=null;photos=[];dirty=false;
 };
 dialog.oncancel=e=>{e.preventDefault();leave()};
 $('findShot').oninput=list;
 $('sortShots').onchange=$('collectionFilter').onchange=list;
 function star(button,active){
   button.setAttribute('aria-pressed',String(active));button.textContent=active?'★':'☆';
 }
 $('starFilter').onclick=()=>{
   star($('starFilter'),$('starFilter').getAttribute('aria-pressed')!=='true');list();
 };
 $('remember').onclick=()=>{
   const x=remember();
   if(x){
     $('findShot').value=$('collectionFilter').value='';star($('starFilter'),false);
     $('sortShots').selectedIndex=0;edit(x);
   }
 };
 function setBusy(value){
   busy=value;
   for(const el of dialog.querySelectorAll('button,input,textarea,select'))el.disabled=value;
 }
 async function edit(x){
   editing=x;listY=dialog.scrollTop;dirty=false;message('');
   $('journalList').hidden=true;$('shotView').hidden=false;
   $('journalBack').textContent='‹ History';$('journalTitle').textContent='Exposure details';
   $('shotPair').textContent=pairText(x);
   $('shotDate').textContent=date(x)+' · '+ev(x);
   $('shotGear').textContent=gear(x);
   $('deleteShot').textContent=x.frameId?'Remove from history':'Delete entry';
   $('shotTitle').value=x.title||'';$('shotCollection').value=x.collection||'';
   $('exposureNotes').value=x.notes||'';
   star($('favoriteShot'),!!x.favorite);
   dialog.scrollTop=0;
   photos=(x.photos||[]).map(id=>({id}));
   setBusy(true);
   try{
     const urls=await imageStore(x.photos||[]);
     photos.forEach((p,i)=>p.data=urls[i]);
   }catch{message('Photo storage unavailable. Existing attachments are preserved.')}
   finally{setBusy(false);renderPhotos()}
 }
 function renderPhotos(){
   const strip=$('photoStrip');strip.replaceChildren();
   photos.forEach((p,i)=>{
     const frame=document.createElement('figure');
     if(p.data){
       const img=new Image();img.src=p.data;img.alt='Reference photo '+(i+1);frame.append(img);
     }else frame.textContent='Photo unavailable';
     const remove=document.createElement('button');remove.textContent='×';
     remove.setAttribute('aria-label','Remove photo '+(i+1));
     remove.onclick=()=>{photos.splice(i,1);dirty=true;renderPhotos()};
     frame.append(remove);strip.append(frame);
   });
 }
 $('attachPhotos').onchange=async e=>{
   const files=Array.from(e.target.files);e.target.value='';
   if(!files.length)return;
   setBusy(true);message('Preparing photos…');
   let failed=0;
   for(const f of files){
     try{photos.push({id:key(),data:await thumbnail(f,1440,.84),fresh:true});dirty=true}
     catch{failed++}
   }
   setBusy(false);renderPhotos();
   message(failed?'Some photos could not be read. Try JPEG or PNG.':'');
 };
 for(const id of ['shotTitle','shotCollection','exposureNotes'])$(id).oninput=()=>dirty=true;
 $('favoriteShot').onclick=()=>{dirty=true;star($('favoriteShot'),$('favoriteShot').getAttribute('aria-pressed')!=='true')};
 async function update(use=false){
   if(busy)return;
   const x={...editing,title:$('shotTitle').value.trim(),collection:$('shotCollection').value.trim(),
     notes:$('exposureNotes').value.trim(),favorite:$('favoriteShot').getAttribute('aria-pressed')==='true',photos:photos.map(p=>p.id)};
   const fresh=photos.filter(p=>p.fresh);
   const removed=(editing.photos||[]).filter(id=>!x.photos.includes(id));
   setBusy(true);
   try{
     await imageStore(fresh,'put');
     if(!commit(entries.map(item=>item===editing?x:item),editing.frameId)){
       await imageStore(fresh.map(p=>p.id),'delete');return;
     }
     dirty=false;
     const cleared=await imageStore(removed,'delete').then(()=>true,()=>false);
     if(use){dialog.close();recall(x)}
     else{showList();message(cleared?'Changes saved.':'Could not clear removed photo data.')}
   }catch{message('Could not save photos. Check device storage and try again.')}
   finally{setBusy(false)}
 }
 $('saveShot').onclick=()=>update();
 $('useShot').onclick=()=>{if(dirty)update(true);else{dialog.close();recall(editing)}};
 $('deleteShot').onclick=async()=>{
   const n=(editing.photos||[]).filter(id=>!id.startsWith('roll/')).length;
   if(!confirm('Delete “'+(editing.title||date(editing))+'”'+(n?' and '+n+' attached photo '+(n===1?'copy':'copies'):'')+'?'+(editing.frameId?' The original frame and reference photo stay in Film rolls.':'')))return;
   if(!commit(entries.filter(x=>x!==editing),editing.frameId))return;
   setBusy(true);
   try{await imageStore(editing.photos||[],'delete');message('Entry deleted.')}
   catch{message('Entry deleted. Could not clear photo data.')}
   finally{setBusy(false);showList()}
 };
 $('exportHistory').onclick=async()=>{
   setBusy(true);message('Preparing export…');
   try{
     const data=[];
     for(const x of entries){
       const images=await imageStore(x.photos||[]);
       if(images.some(v=>!v))throw Error('Missing photo');
       data.push({...x,photos:images});
     }
     const a=document.createElement('a');
     a.download='Meter-Pro-'+new Date().toISOString().slice(0,10)+'.json';
     a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
     dialog.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
     message('');
   }catch{message('Export failed. Check that your attached photos are available.')}
   finally{setBusy(false)}
 };
 refresh();
 return {remember,refresh};
}
