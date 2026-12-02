/* Open Exercise Illustrations — CC0 1.0, source catalog checked by name/equipment.
   Images are fetched only when opened; only the user-selected offline pack is persistent. */
const OEI_ROOT='https://raw.githubusercontent.com/hitmanrepo/open-exercise-illustrations/main/';
const OEI_CACHE='gym-oei-pack-v1'; const OEI_LIMIT=5*1024*1024;
const oeiCatalog=BUNDLED_EXERCISES;
const oeiIndex=new Map(oeiCatalog.map(e=>[e.id,e]));
let oeiBusy=false;
const OEI_MAP={A1:'bench-press',A2:'lat-pulldown',A3:'squat',A4:'seated-leg-curl',A5:'dumbbell-shoulder-press',A6:'lateral-raises',A7:'plank:hold',A8:'dead-bug',B1:'pull-up',B2:'incline-dumbbell-press',B3:'bulgarian-split-squat',B4:'hip-thrusts',B5:'dumbbell-row',B6:'face-pulls',B7:'standing-calf-raise-machine',B8:'band-lateral-walk',B9:'pallof-press',C1:'smith-machine-incline-press',C2:'seated-cable-row',C3:'leg-press',C4:'dumbbell-step-up',C5:'hammer-curls',C6:'dips',C7:'bird-dog',X1:'romanian-deadlift',X2:'seated-calf-raise-machine',X3:'wall-tibialis-raise',X4:'glute-bridge',X5:'side-plank:hold',
'stretch:Рука поперёк груди (задняя дельта)':'cross-body-shoulder-stretch:hold','stretch:Растяжка сгибателей бедра с колена':'kneeling-hip-flexor-stretch:hold','stretch:Мягкая растяжка ягодичных лёжа (Figure 4)':'figure-four-stretch:hold','stretch:Растяжка трицепса над головой':'overhead-triceps-stretch:hold','stretch:Кошка-корова':'cat-cow','stretch:Растяжка сгибателей бедра':'kneeling-hip-flexor-stretch:hold','stretch:Вращения голеностопа и плеч':['ankle-circles:three','arm-circles:three'],'stretch:90/90 для бёдер':'ninety-ninety-hip-stretch:hold','stretch:Голубь (Pigeon Pose)':'pigeon-stretch:hold'};
const OEI_NOTES={B7:'Показан вариант на тренажёре.',X1:'Показан вариант со штангой.',X2:'Показан вариант на тренажёре.'};
const OEI_PARTIAL={'stretch:Растяжка грудных у стены':['doorway-chest-stretch:hold','Похожая растяжка у стойки, не точный вариант.'],'stretch:Растяжка широчайших с опорой':['overhead-lat-side-bend:hold','Другой вариант растяжки широчайших, без опоры. Не заменяет исходную технику.'],'stretch:Растяжка квадрицепса стоя с опорой':['standing-quad-stretch:hold','Похожая поза; в твоей программе обязательно используй опору.'],'stretch:Растяжка икр у стены (прямая и согнутая нога)':['wall-calf-stretch:hold','Показан только один вариант положения ноги.'],'stretch:Глубокий присед с удержанием':['bodyweight-squat','Показано динамическое приседание, не удержание.'],'stretch:Раскрытие грудного отдела':['thoracic-rotations','Показан близкий вариант вращения грудного отдела.']};
function oeiPath(id,frame){return `images/${id}/${frame}.webp`}
function oeiGroup(spec){const [id,kind]=spec.split(':');const frames=kind==='hold'?['hold']:kind==='three'?['start','mid','end']:['start','end'];return {id,paths:frames.map(f=>oeiPath(id,f))}}
function oeiNorm(value){
 return String(value??'').toLowerCase().normalize('NFKC').replaceAll('ё','е')
  .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
const oeiNameIndex=new Map();
for(const e of oeiCatalog){
 for(const name of new Set([e.name,...e.aliases].map(oeiNorm))){
  oeiNameIndex.set(name,oeiNameIndex.has(name)?null:e);
 }
}
function oeiFromEntry(e){return {id:e.id.slice(2),paths:e.oeiPaths}}
function oeiFind(key){
 const spec=OEI_MAP[key];
 if(spec)return {groups:(Array.isArray(spec)?spec:[spec]).map(oeiGroup),note:OEI_NOTES[key]||''};
 const partial=OEI_PARTIAL[key];
 if(partial)return {groups:[oeiGroup(partial[0])],note:partial[1]};
 const entry=oeiIndex.get(key);
 if(entry)return {groups:[oeiFromEntry(entry)],note:''};
 const exercise=catalog.find(e=>e.id===key)||allProgramExercises().find(e=>(e.visualId||e.id)===key)
  ||Object.values(state.custom||{}).find(c=>c.source===key)?.snapshot;
 const match=oeiNameIndex.get(oeiNorm(exercise?.name));
 return match?{groups:[oeiFromEntry(match)],note:'Совпадение по названию. Сверь вариант оборудования.'}:null;
}
function syncIllustrationLibrary(){
 LIB.splice(BASE.length+EXTRA.length,LIB.length,...oeiCatalog,...catalog);
 applyCustom();
}
async function oeiFetch(url){
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),18000);
 try{
  const response=await fetch(url,{cache:'no-store',signal:controller.signal});
  if(!response.ok)throw Error('HTTP '+response.status);
  return response;
 }finally{clearTimeout(timeout)}
}
function illustrationControls(){
 return `<div class="card stack"><h3>Иллюстрации для офлайна</h3>
 <button onclick="downloadIllustrationPack()">Скачать изображения моих программ</button>
 <button onclick="clearIllustrationPack()">Очистить офлайн-изображения</button>
 <small id="oeiStatus">Загрузка по запросу, до 5 МБ.</small>
 <small><a class="muted" href="anatomy/ATTRIBUTION.txt" target="_blank" rel="noopener">Everkinetic · CC BY-SA 4.0</a> ·
 <a class="muted" href="https://github.com/hitmanrepo/open-exercise-illustrations" target="_blank" rel="noopener">Open Exercise Illustrations · CC0</a></small></div>`;
}
function anatomyPaths(group){return ANATOMY_IMAGE_SETS[group.id]?.[2]}
function illustrationUrl(path){return path.startsWith('anatomy/')?new URL(path,location.href).href:OEI_ROOT+path}
function oeiCurrentKeys(){return [...new Set([...allProgramExercises().map(e=>e.visualId||e.id),...allProgramCool().map(x=>'stretch:'+x[0]),...Object.values(MOB).flatMap(a=>a.map(x=>'stretch:'+x[0]))])]}
function oeiPackPaths(){return [...new Set(oeiCurrentKeys().flatMap(k=>{const m=oeiFind(k);return m?m.groups.flatMap(g=>anatomyPaths(g)||g.paths):[]}))]}
async function oeiImage(path){const url=illustrationUrl(path);let r;try{if('caches'in window)r=await (await caches.open(OEI_CACHE)).match(url)}catch(e){}if(!r)r=await oeiFetch(url);const b=await r.blob();if(!/^image\//.test(b.type)||b.size===0)throw Error('Не изображение');return b}
async function downloadIllustrationPack(){if(oeiBusy)return;if(!('caches'in window)){alert('Офлайн-хранилище недоступно. Открой приложение по HTTPS.');return}oeiBusy=true;const paths=oeiPackPaths(),status=()=>document.getElementById('oeiStatus');let saved=0,bytes=0,failed=0;try{const cache=await caches.open(OEI_CACHE);const wanted=new Set(paths.map(illustrationUrl));for(const req of await cache.keys())if(!wanted.has(req.url))await cache.delete(req);for(const path of paths){const url=illustrationUrl(path);try{let r=await cache.match(url);if(!r)r=await oeiFetch(url);const b=await r.clone().blob();if(!/^image\//.test(b.type)||!b.size)throw Error('Не изображение');if(bytes+b.size>OEI_LIMIT){await cache.delete(url);failed++;continue}await cache.put(url,r);bytes+=b.size;saved++}catch(e){failed++}if(status())status().textContent=`Сохранено ${saved} / ${paths.length} кадров · ${(bytes/1048576).toFixed(2)} МБ`; }alert(`Офлайн-пакет: ${saved}/${paths.length} кадров, ${(bytes/1048576).toFixed(2)} МБ. Не сохранено: ${failed}.`)}catch(e){alert('Не удалось завершить офлайн-загрузку: '+e.message)}finally{oeiBusy=false;render()}}
async function clearIllustrationPack(){if(oeiBusy)return;try{await caches.delete(OEI_CACHE);alert('Офлайн-изображения очищены. История и импортированные вручную файлы не изменены.');render()}catch(e){alert('Не удалось очистить пакет')}}
function oeiSelectFrame(button,index){
 const group=button.closest('.oei-group');
 [...group.querySelectorAll('.oei-frames img')].forEach((img,i)=>{img.hidden=i!==index});
 [...group.querySelectorAll('.oei-nav button')].forEach((item,i)=>{item.setAttribute('aria-pressed',String(i===index))});
}
async function illustrationFrames(group){
 const anatomy=anatomyPaths(group);
 if(anatomy){
  try{return {blobs:await Promise.all(anatomy.map(oeiImage)),anatomy:true}}catch(e){/* Older offline packs can still supply CC0 frames. */}
 }
 return {blobs:await Promise.all(group.paths.map(oeiImage)),anatomy:false};
}
async function hydrateIllustration(el,key,linked,epoch){
 const found=(linked&&oeiFind(linked))||oeiFind(key);
 const current=()=>epoch===mediaEpoch&&el.isConnected;
 if(!found){
  if(current())el.innerHTML='<p class="muted illustration-message">Иллюстрации для этого варианта пока нет.</p>';
  return;
 }
 try{
  const frames=await Promise.allSettled(found.groups.map(illustrationFrames));
  if(!current())return;
  el.innerHTML=frames.map((result,gi)=>{
   const label=frames.length>1?`<small class="oei-credit">${gi===0?'Голеностоп':'Плечи'}</small>`:'';
   if(result.status==='rejected')return label+'<p class="muted illustration-message">Иллюстрация недоступна офлайн или не загрузилась.</p>';
   const {blobs,anatomy}=result.value;
   const name=oeiIndex.get('O:'+found.groups[gi].id)?.nameRu||'Положение упражнения';
   const positions=blobs.length===3?['Начало','Промежуточное','Конец']:blobs.length===2?['Начало','Конец']:['Положение'];
   const images=blobs.map((blob,i)=>{
    const url=URL.createObjectURL(blob);
    mediaUrls.push(url);
    return `<img src="${url}" alt="${esc(name)} · ${positions[i]}" ${i?'hidden':''}>`;
   });
   const controls=images.length>1?`<div class="oei-nav">${positions.map((position,i)=>
    `<button type="button" aria-pressed="${i===0}" onclick="oeiSelectFrame(this,${i})">${position}</button>`).join('')}</div>`:'';
   const credit=anatomy?'<a href="anatomy/ATTRIBUTION.txt" target="_blank" rel="noopener">Everkinetic · CC BY-SA 4.0</a>'
    :'Open Exercise Illustrations · CC0';
   return `<div class="oei-group">${label}<div class="oei-frames">${images.join('')}</div>${controls}<small class="oei-credit">${credit}</small></div>`;
  }).join('')+(found.note?`<small class="oei-credit">${esc(found.note)}</small>`:'');
 }catch(e){if(current())el.innerHTML='<p class="muted illustration-message">Не удалось показать иллюстрацию.</p>'}
}
