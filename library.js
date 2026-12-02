/* Exercise search and user-supplied illustrations. */
const DATA_SOURCE='https://raw.githubusercontent.com/therustyblade/exercises-dataset/main/data/exercises.json';
let mediaManageOpen=false,mediaTarget='',mediaTargetQuery='';
let catalog=[],showImportedCatalog=false,libQuery='',libCategory='',libEquipment='',libLimit=30,libSelected='',mediaUrls=[],mediaEpoch=0,dbPromise;
function libDB(){return dbPromise??=new Promise((resolve,reject)=>{const r=indexedDB.open('gymtracker-library',1);r.onupgradeneeded=()=>r.result.createObjectStore('items');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function dbGet(key){const db=await libDB();return new Promise((resolve,reject)=>{const r=db.transaction('items').objectStore('items').get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function dbPut(key,val){const db=await libDB();return new Promise((resolve,reject)=>{const t=db.transaction('items','readwrite');t.objectStore('items').put(val,key);t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}
function cleanCatalog(raw){if(!Array.isArray(raw)||!raw.length||raw.length>10000)throw Error('Неверный формат каталога');const ids=new Set();return raw.map(r=>{if(!r||typeof r.name!=='string'||!/^\d+$/.test(String(r.id))||ids.has(String(r.id)))throw Error('Неверная запись каталога');ids.add(String(r.id));const str=x=>typeof x==='string'?x:'';const equipment=str(r.equipment);return {id:'D'+r.id,name:r.name,category:str(r.category||r.body_part),equipment,muscles:[r.target,r.muscle_group,...(Array.isArray(r.secondary_muscles)?r.secondary_muscles:[])].filter(x=>typeof x==='string').filter((x,i,a)=>a.indexOf(x)===i).join(' · '),tip:str(r.instructions?.ru)||str(r.instructions?.en)||(Array.isArray(r.instruction_steps?.ru)?r.instruction_steps.ru.join('\n'):''),unit:'повт.',weight:!['body weight','band','assisted','resistance band'].includes(equipment.toLowerCase()),gifName:str(r.gif_url).split('/').pop(),imageName:str(r.image).split('/').pop(),attribution:str(r.attribution)}})}
function activateCatalog(c){catalog=c;syncIllustrationLibrary()}
async function importCatalog(raw){const c=cleanCatalog(raw);await dbPut('catalog',c);activateCatalog(c);showImportedCatalog=true;libLimit=30;libSelected='';render();alert('Загружено упражнений: '+c.length)}
async function downloadCatalog(){const b=document.getElementById('loadCatalog');if(b){b.disabled=true;b.textContent='Загрузка…'}try{const r=await fetch(DATA_SOURCE,{cache:'no-store'});if(!r.ok)throw Error();await importCatalog(await r.json())}catch(e){alert('Не удалось загрузить каталог. Скачай data/exercises.json из репозитория и выбери «Импорт JSON».')}finally{if(b){b.disabled=false;b.textContent='Загрузить каталог (интернет)'}}}
async function localCatalog(input){try{if(input.files[0])await importCatalog(JSON.parse(await input.files[0].text()))}catch(e){alert('Ошибка импорта: '+e.message)}finally{input.value=''}}
const BUILTIN_NAMES={A8:'Разноимённое опускание руки и ноги лёжа',B4:'Подъём таза со штангой и опорой на скамью',
 B9:'Жим Палоффа',C7:'Разноимённое вытяжение руки и ноги на четвереньках',X3:'Подъём носков у стены'};
const RUSSIAN_ALIASES={
 'bench-press':['жим лежа','жим от груди','bench press'],
 'dead-bug':['мёртвый жук','мертвый жук'],
 'bird-dog':['птица собака','берд дог'],
 'hip-thrusts':['хип траст','хип трастс'],
 'lateral-raises':['махи гантелями в стороны','разведения гантелей в стороны'],
 'squat':['присед со штангой'],
 'pull-up':['подтягивания на турнике'],
 'dips':['брусья']
};
function catalogReference(e){
 const key=e.visualId||e.id;
 const mapped=OEI_MAP[key];
 if(typeof mapped==='string')return oeiIndex.get('O:'+mapped.split(':')[0]);
 return oeiIndex.get(key)||oeiNameIndex.get(oeiNorm(e.name));
}
function exerciseName(e){
 if(!e)return '';
 const key=e.visualId||e.id;
 return e.nameRu||BUILTIN_NAMES[key]||(key.startsWith('O:')||/^D\d+$/.test(key)?catalogReference(e)?.nameRu:null)||e.name;
}
function exerciseEquipment(e){return e.equipmentRu||catalogReference(e)?.equipmentRu||(e.equipment?[e.equipment]:[])}
function exerciseSearchRank(e,query){
 if(!query)return 0;
 const source=catalogReference(e);
 const names=[exerciseName(e),e.name,source?.name,...(e.aliases||[]),...(source?.aliases||[]),
  ...(RUSSIAN_ALIASES[source?.id.slice(2)]||[])].filter(Boolean).map(oeiNorm);
 if(names.includes(query))return 0;
 if(names.some(name=>name.startsWith(query)))return 1;
 const terms=query.split(' ');
 if(names.some(name=>terms.every(term=>name.includes(term))))return 2;
 const details=oeiNorm([...names,muscleGroup(e),e.category,e.muscles,source?.musclesRu,e.equipment,
  ...exerciseEquipment(e)].join(' '));
 return terms.every(term=>details.includes(term))?3:Infinity;
}
function searchExercises(items,query){
 const normalized=oeiNorm(query);
 return items.map(e=>({e,rank:exerciseSearchRank(e,normalized)}))
  .filter(result=>Number.isFinite(result.rank))
  .sort((a,b)=>a.rank-b.rank
   ||(normalized&&a.rank===0?Number(!!a.e.nameRu)-Number(!!b.e.nameRu):0)
   ||exerciseName(a.e).localeCompare(exerciseName(b.e),'ru'))
  .map(result=>result.e);
}
function exerciseChoices(selected=''){
 const included=new Set([...BASE,...EXTRA].map(e=>oeiNorm(exerciseName(e))));
 return LIB.filter(e=>e.id===selected||(!/^D\d+$/.test(e.id)||showImportedCatalog)
  &&(!e.nameRu||!included.has(oeiNorm(e.nameRu))));
}
function libItems(){
 const items=exerciseChoices().filter(e=>(!libCategory||muscleGroup(e)===libCategory)
  &&(!libEquipment||exerciseEquipment(e).includes(libEquipment)));
 return searchExercises(items,libQuery);
}
function libOptions(values,selected){
 return values.map(value=>`<option value="${esc(value)}" ${value===selected?'selected':''}>${esc(value)}</option>`).join('');
}
function updateCatalogVisibility(visible){
 showImportedCatalog=visible;
 libEquipment='';libLimit=30;libSelected='';
 render();
}
function library(){
 if(mediaManageOpen)return mediaManager();
 const equipment=[...new Set(exerciseChoices().flatMap(exerciseEquipment))].sort((a,b)=>a.localeCompare(b,'ru'));
 return `<h2>Библиотека упражнений</h2>
 <div class="card stack">
 <input id="libQuery" type="search" aria-label="Поиск упражнения" value="${esc(libQuery)}" placeholder="Например, жим лёжа или bench press" oninput="libQuery=this.value;libLimit=30;libSelected='';renderLibraryResults()">
 <select aria-label="Группа мышц" onchange="libCategory=this.value;libLimit=30;libSelected='';renderLibraryResults()"><option value="">Все группы мышц</option>${libOptions(MUSCLE_GROUPS,libCategory)}</select>
 <select aria-label="Оборудование" onchange="libEquipment=this.value;libLimit=30;libSelected='';renderLibraryResults()"><option value="">Всё оборудование</option>${libOptions(equipment,libEquipment)}</select>
 </div>
 <div id="libResults">${libraryResults()}</div>
 <details class="card"><summary>Каталоги и иллюстрации</summary>
 ${illustrationControls()}
 <button class="wide row between" onclick="openMediaManager()"><span>Управление иллюстрациями</span><span aria-hidden="true">›</span></button>
 <details class="card stack" ${showImportedCatalog?'open':''}><summary>Внешний каталог с исходными названиями</summary>
 ${catalog.length?`<label class="checkline"><input type="checkbox" ${showImportedCatalog?'checked':''} onchange="updateCatalogVisibility(this.checked)"><span>Включить в поиск и выбор упражнений (${catalog.length})</span></label>`:''}
 <button id="loadCatalog" class="wide" onclick="downloadCatalog()">Загрузить внешний каталог</button>
 <button class="wide" onclick="document.getElementById('catalogFile').click()">Импорт JSON каталога</button>
 <input id="catalogFile" type="file" accept=".json,application/json" hidden onchange="localCatalog(this)">
 <small><a class="muted" href="DATASET-LICENSE.txt">Лицензия внешнего каталога</a></small>
 </details></details>`;
}
function libraryResults(){const items=libItems();return `<p class="muted">Найдено: ${items.length}</p>${items.slice(0,libLimit).map(e=>{const info=infoFor(e),muscles=e.musclesRu||info.muscles||muscleGroup(e);return `<div class="card"><button class="stretch-link wide" data-id="${esc(e.id)}" onclick="libSelected=libSelected===this.dataset.id?'':this.dataset.id;renderLibraryResults()"><span>${esc(exerciseName(e))}<small>${esc([muscles,...exerciseEquipment(e)].join(' · '))}</small></span><b>${libSelected===e.id?'−':'›'}</b></button>${libSelected===e.id?`<div class="stack">${localVisual(e.id)}<p style="white-space:pre-line">${esc(info.tip)}</p><small>${esc(muscles)}</small></div>`:''}</div>`}).join('')}${items.length>libLimit?`<button class="wide" onclick="libLimit+=30;renderLibraryResults()">Показать ещё</button>`:''}`}
function renderLibraryResults(){const el=document.getElementById('libResults');if(el){el.innerHTML=libraryResults();hydrateMedia()}}
function localVisual(key,fallback=''){return `<div class="local-visual" data-media-key="${esc(key)}">${fallback||'<p class="muted" style="padding:10px;text-align:center">Иллюстрация загружается при открытии</p>'}</div>`}
/* Illustration editing is available only in this dedicated Library view. */
function mediaTargets(){
 const targets=new Map();
 for(const e of LIB)targets.set(e.id,{key:e.id,name:exerciseName(e),exercise:e,group:BASE.some(x=>x.id===e.id)||EXTRA.some(x=>x.id===e.id)?'Встроенные упражнения':'Каталог'});
 for(const e of allProgramExercises()){const key=e.visualId||e.id;if(!targets.has(key))targets.set(key,{key,name:exerciseName(e),exercise:e,group:'Встроенные упражнения'})}
 for(const x of [...allProgramCool(),...Object.values(MOB).flat()]){
  const key='stretch:'+x[0];targets.set(key,{key,name:x[0],group:'Мобильность и заминка'});
 }
 return [...targets.values()];
}
function mediaTargetOptions(){
 const q=oeiNorm(mediaTargetQuery),targets=mediaTargets().filter(t=>t.key===mediaTarget||(t.exercise?Number.isFinite(exerciseSearchRank(t.exercise,q)):oeiNorm(t.name).includes(q)));
 return ['Встроенные упражнения','Мобильность и заминка','Каталог'].map(g=>{
  const options=targets.filter(t=>t.group===g).map(t=>`<option value="${esc(t.key)}" ${mediaTarget===t.key?'selected':''}>${esc(t.name)}</option>`).join('');
  return options?`<optgroup label="${g}">${options}</optgroup>`:'';
 }).join('');
}
function openMediaManager(){mediaManageOpen=true;mediaTargetQuery='';if(!mediaTargets().some(t=>t.key===mediaTarget))mediaTarget=mediaTargets()[0]?.key||'';render();window.scrollTo(0,0)}
function closeMediaManager(){mediaManageOpen=false;render();window.scrollTo(0,0)}
function mediaManager(){
 const t=mediaTargets().find(t=>t.key===mediaTarget);
 return `<button class="linklike" onclick="closeMediaManager()">‹ Библиотека</button><h2>Управление иллюстрациями</h2><p class="muted">Здесь можно изменить изображение для упражнения, мобильности или заминки.</p><div class="card stack"><label class="field"><small>Поиск упражнения</small><input type="search" value="${esc(mediaTargetQuery)}" placeholder="Название упражнения" oninput="mediaTargetQuery=this.value;document.getElementById('mediaTargetSelect').innerHTML=mediaTargetOptions()"></label><label class="field"><small>Упражнение</small><select id="mediaTargetSelect" onchange="mediaTarget=this.value;render()">${mediaTargetOptions()}</select></label></div>${t?`<div class="card stack"><h3>${esc(t.name)}</h3><div class="visual">${localVisual(t.key)}</div>${mediaControls(t.key)}</div>`:''}<div class="card stack"><h3>Импорт файлов из каталога</h3><button onclick="document.getElementById('bulkMedia').click()">Импорт изображений по именам файлов</button><input id="bulkMedia" type="file" accept=".jpg,.jpeg,.png,.webp" multiple hidden onchange="importBulkMedia(this)"><small>Только правомерно полученные изображения. Личные файлы сохраняются на устройстве.</small></div>`;
}
function mediaControls(key,allowLink=true){return `<div class="stack"><label class="muted">Добавить локальную иллюстрацию<input type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" data-key="${esc(key)}" onchange="importOneMedia(this)"></label>${allowLink&&(catalog.length||oeiCatalog.length)?`<details><summary>Связать с упражнением из библиотеки</summary><input placeholder="Поиск по названию" oninput="filterMediaOptions(this)"><select class="media-select"><option value="">Выбери упражнение</option>${[...catalog,...oeiCatalog].filter(e=>e.id!==key).map(e=>`<option value="${esc(e.id)}">${esc(exerciseName(e))}</option>`).join('')}</select><button data-key="${esc(key)}" onclick="linkMedia(this)">Связать</button></details>`:''}<button class="linklike" data-key="${esc(key)}" onclick="removeLocalMedia(this)">Удалить локальную привязку / файл</button></div>`}
function filterMediaOptions(input){const q=oeiNorm(input.value),sel=input.parentElement.querySelector('select');sel.innerHTML='<option value="">Выбери упражнение</option>'+[...catalog,...oeiCatalog].filter(e=>e.id!==input.parentElement.querySelector('button').dataset.key&&Number.isFinite(exerciseSearchRank(e,q))).map(e=>`<option value="${esc(e.id)}">${esc(exerciseName(e))}</option>`).join('')}
async function linkMedia(btn){const id=btn.parentElement.querySelector('select').value;if(!id)return;state.mediaLinks??={};state.mediaLinks[btn.dataset.key]=id;save();render()}
async function removeLocalMedia(btn){if(!confirm('Удалить локальную иллюстрацию или привязку?'))return;try{await dbPut('media:'+btn.dataset.key,null);if(state.mediaLinks)delete state.mediaLinks[btn.dataset.key];save();render()}catch(e){alert('Не удалось удалить файл')}}
async function validImage(file){if(!file||file.size>15*1024*1024)return false;const h=new Uint8Array(await file.slice(0,12).arrayBuffer());return (h[0]===137&&h[1]===80&&h[2]===78&&h[3]===71)||(h[0]===255&&h[1]===216)||(String.fromCharCode(...h.slice(0,4))==='RIFF'&&String.fromCharCode(...h.slice(8,12))==='WEBP')}
async function importOneMedia(input){const file=input.files[0],key=input.dataset.key;if(!file)return;try{if(!await validImage(file))throw Error('Нужен PNG, JPEG или WebP до 15 МБ');await dbPut('media:'+key,{blob:file,name:file.name});render()}catch(e){alert('Не удалось сохранить: '+e.message)}finally{input.value=''}}
async function importBulkMedia(input){const files=Array.from(input.files||[]);if(!catalog.length){alert('Сначала загрузи каталог');return}const byName=new Map();for(const e of catalog){if(e.gifName)byName.set(e.gifName.toLowerCase(),e.id);if(e.imageName)byName.set(e.imageName.toLowerCase(),e.id)}let n=0,skip=0;try{for(const f of files){const id=byName.get(f.name.toLowerCase());if(!id||!await validImage(f)){skip++;continue}await dbPut('media:'+id,{blob:f,name:f.name});n++}alert(`Импортировано файлов: ${n}; пропущено: ${skip}`)}catch(e){alert(`Сохранено: ${n}. Ошибка хранилища: ${e.message}`)}finally{input.value='';render()}}
async function hydrateMedia(){const epoch=++mediaEpoch;for(const url of mediaUrls)URL.revokeObjectURL(url);mediaUrls=[];for(const el of document.querySelectorAll('[data-media-key]')){try{const key=el.dataset.mediaKey,linked=state.mediaLinks?.[key],record=await dbGet('media:'+key)|| (linked?await dbGet('media:'+linked):null);if(epoch!==mediaEpoch)return;if(!el.isConnected)continue;if(!record?.blob||record.blob.type==='image/gif'||/\.gif$/i.test(record.name||'')){await hydrateIllustration(el,key,linked,epoch);continue;}const url=URL.createObjectURL(record.blob);mediaUrls.push(url);el.innerHTML=`<img src="${url}" alt="Локальная иллюстрация" style="width:100%;max-width:280px;height:auto;display:block;margin:auto;object-fit:contain"><small style="display:block;text-align:center">${esc(catalog.find(e=>e.id===(linked||key))?.attribution||'Локальный файл · авторские права принадлежат правообладателю')}</small>`}catch(e){if(epoch===mediaEpoch&&el.isConnected)await hydrateIllustration(el,el.dataset.mediaKey,state.mediaLinks?.[el.dataset.mediaKey],epoch)}}}
function filterReplacement(input){filterMusclePicker('replacement',input.value)}
async function initLibrary(){try{const c=await dbGet('catalog');if(Array.isArray(c))catalog=c}catch(e){/* Built-in catalogue remains available. */}syncIllustrationLibrary();render()}
