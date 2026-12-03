/* GYM V2.0: independent weekly planning, activity sessions and warm-up sets. */
const WEEK_LABELS=['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'];
const WEEK_SHORT=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const ACTIVITY_TYPES=['A','B','C','morning','evening','coolA','coolB','coolC'];
function weekdayIndex(date){return (new Date(date+'T12:00:00').getDay()+6)%7}
function initialWeek(g){return Array.from({length:7},(_,i)=>g.id===DEFAULT_GROUP?[{type:'morning'},...([0,2,4].includes(i)?[{type:['A','B','C'][i/2]}]:[]),{type:'evening'}]:[])}
function weekPlan(g=activeGroup()){return g.weekPlan??=initialWeek(g)}
function dailyPlan(g=activeGroup(),date=workoutDate){
 const override=g.datePlans?.[date];if(override)return override;
 const list=weekPlan(g)[weekdayIndex(date)];if(g.planMode!=='rotation')return list;
 const last=state.history.filter(x=>sessionGroup(x)===g.id&&x.date<date).sort((a,b)=>b.date.localeCompare(a.date)||b.savedAt-a.savedAt)[0];
 let index=last?(WORKOUT_DAYS.indexOf(last.day)+1)%3:0;
 return list.map(a=>WORKOUT_DAYS.includes(a.type)?{type:WORKOUT_DAYS[index++%3]}:a)
}
function activityName(a){return a.type==='custom'?a.title:a.type==='morning'?'Утренняя мобильность':a.type==='evening'?'Вечерняя мобильность':a.type.startsWith('cool')?'Заминка '+a.type.slice(4):'Тренировка '+a.type}
function activityKey(a){return a.type==='custom'?a.id:a.type}
function activityStatus(a,date=workoutDate,gid=groupId){
 if(WORKOUT_DAYS.includes(a.type))return state.history.some(s=>sessionGroup(s)===gid&&s.date===date&&s.day===a.type);
 if(a.type.startsWith('cool'))return !!state.activityLog?.[slotKey(gid,date,a.type)]?.finished||state.history.some(s=>sessionGroup(s)===gid&&s.date===date&&s.day===a.type.slice(4)&&s.cool.length>0&&s.cool.length===(s.coolSnapshot||ORIGINAL[s.day].cool).length);
 if(['morning','evening'].includes(a.type))return !!state.mobilityDone?.[date+'-'+a.type];
 return !!state.activityLog?.[slotKey(gid,date,activityKey(a))]?.finished
}
function activityDescription(a,g=activeGroup()){
 const p=programFor(g);
 if(WORKOUT_DAYS.includes(a.type))return p[a.type].ex.length+' упр. · заминка '+p[a.type].cool.length+' упр.';
 if(a.type.startsWith('cool'))return p[a.type.slice(4)].cool.length+' упр.';
 if(['morning','evening'].includes(a.type))return mobilityItems(a.type).length+' упр.';
 return 'Своя активность'
}
function weeklyPlanHTML(){
 const g=activeGroup();
 return '<div class="card stack"><div class="row between"><h3>Расписание недели</h3></div><div class="seg-plan"><button class="'+(g.planMode!=='rotation'?'active':'')+'" onclick="setPlanMode(\'week\')">По дням недели</button><button class="'+(g.planMode==='rotation'?'active':'')+'" onclick="setPlanMode(\'rotation\')">Ротация A/B/C</button></div><small>Нажми день, чтобы добавить, убрать или перенести активности. Расписание повторяется каждую неделю. В режиме ротации силовые слоты выполняются по очереди A/B/C.</small>'+weekPlan(g).map((a,i)=>'<button class="weekly-row" onclick="openPlanSheet('+i+')"><span class="weekday-label">'+WEEK_SHORT[i]+'</span><span class="week-detail"><strong>'+ (a.length?a.map(x=>esc(g.planMode==='rotation'&&WORKOUT_DAYS.includes(x.type)?'Силовая · по ротации':activityName(x))).join(' · '):'Свободный день')+'</strong><small>'+(a.length?a.length+' активн.':'Добавить активность')+'</small></span><b>›</b></button>').join('')+'</div>'+planSheetHTML();
}
function setPlanMode(value){activeGroup().planMode=value;save();render()}
let planSlot=0,planDateMode=false;
function planSheetHTML(){return '<dialog class="workout-menu plan-sheet" id="planSheet" aria-label="План дня"><div class="stack" id="planSheetContent"></div></dialog>'}
function openPlanSheet(i,dateMode=false){planSlot=i;planDateMode=dateMode;renderPlanSheet();showGroupDialog('planSheet')}
function editedPlan(){const g=activeGroup();if(!planDateMode)return weekPlan(g)[planSlot];return g.datePlans?.[workoutDate]??dailyPlan(g)}
function writeEditedPlan(list){const g=activeGroup();if(planDateMode){g.datePlans??={};g.datePlans[workoutDate]=list}else weekPlan(g)[planSlot]=list;save()}
function renderPlanSheet(){
 const el=document.getElementById('planSheetContent');if(!el)return;const list=editedPlan();
 el.innerHTML='<div class="row between sheet-drag-header"><h3>'+esc(planDateMode?fmt(workoutDate):WEEK_LABELS[planSlot])+'</h3><button class="menu-close" onclick="closePlanSheet()">×</button></div><small>'+(planDateMode?'Изменения только на выбранную дату.':'Изменения каждую неделю.')+'</small>'+list.map((a,i)=>'<div class="planned-edit"><div class="row between"><strong>'+esc(activityName(a))+'</strong><button class="danger" onclick="removePlanActivity('+i+')">−</button></div><div class="row"><button aria-label="Выше" '+(!i?'disabled':'')+' onclick="reorderPlan('+i+',-1)">↑</button><button aria-label="Ниже" '+(i===list.length-1?'disabled':'')+' onclick="reorderPlan('+i+',1)">↓</button>'+(!planDateMode?'<select aria-label="Перенести активность" onchange="movePlanActivity('+i+',this.value)"><option value="">Перенести на…</option>'+WEEK_LABELS.map((d,j)=>j===planSlot?'':'<option value="'+j+'">'+d+'</option>').join('')+'</select>':'')+'</div></div>').join('')+'<label class="field"><small>Добавить готовый комплекс</small><select id="planAddType"><option value="">Выбери активность</option>'+ACTIVITY_TYPES.filter(t=>!list.some(a=>a.type===t)).map(t=>'<option value="'+t+'">'+esc(activityName({type:t}))+'</option>').join('')+'</select></label><button onclick="addPlanActivity()">＋ Добавить</button><label class="field"><small>Своя активность</small><input id="planCustomTitle" maxlength="80" placeholder="Например, плавание"></label><button onclick="addCustomActivity()">＋ Добавить свою</button>'+(planDateMode?'<button onclick="resetDatePlan()">Вернуть недельный план</button>':'')+'<button class="primary wide" onclick="closePlanSheet()">Готово</button>';
}
function closePlanSheet(){if(document.getElementById('planCustomTitle')?.value.trim()&&!confirm('Закрыть без добавления введённой активности?'))return;document.getElementById('planSheet')?.close();render()}
function addPlanActivity(){const type=document.getElementById('planAddType').value;if(!ACTIVITY_TYPES.includes(type)||editedPlan().some(a=>a.type===type))return;writeEditedPlan([...editedPlan(),{type}]);renderPlanSheet()}
function addCustomActivity(){const title=document.getElementById('planCustomTitle').value.trim();if(!title)return;writeEditedPlan([...editedPlan(),{type:'custom',title,id:uniqueId('activity-')}]);renderPlanSheet()}
function removePlanActivity(i){writeEditedPlan(editedPlan().filter((_,j)=>i!==j));renderPlanSheet()}
function reorderPlan(i,delta){const list=[...editedPlan()],j=i+delta;if(j<0||j>=list.length)return;[list[i],list[j]]=[list[j],list[i]];writeEditedPlan(list);renderPlanSheet()}
function movePlanActivity(i,value){if(value==='')return;const j=Number(value),g=activeGroup(),list=editedPlan(),a=list[i];if(!a||j===planSlot||j<0||j>6)return;if(weekPlan(g)[j].some(x=>activityKey(x)===activityKey(a))){alert('Активность уже есть в этом дне.');renderPlanSheet();return}weekPlan(g)[j].push(a);writeEditedPlan(list.filter((_,idx)=>idx!==i));renderPlanSheet()}
function resetDatePlan(){delete activeGroup().datePlans?.[workoutDate];save();renderPlanSheet()}
function dayPlanHTML(){
 const g=activeGroup(),list=dailyPlan(g);
 return '<div class="card stack day-plan"><div class="row between"><h3>План на '+fmt(workoutDate).slice(0,5)+'</h3><button class="linklike" onclick="openPlanSheet('+weekdayIndex(workoutDate)+',true)">Изменить</button></div>'+ (list.length?list.map((a,i)=>'<button class="planned-row" onclick="startPlannedActivity('+i+')"><span class="planned-icon">'+(activityStatus(a)?'✓':a.type==='morning'?'☀':a.type==='evening'?'☾':a.type.startsWith('cool')?'↘':WORKOUT_DAYS.includes(a.type)?a.type:'＋')+'</span><span class="week-detail"><strong>'+esc(activityName(a))+'</strong><small>'+esc(activityDescription(a))+(activityStatus(a)?' · Выполнено':'')+'</small></span><b>›</b></button>').join(''):'<p class="muted">Свободный день · можно добавить любую активность.</p>')+'<button class="wide" onclick="editGroupProgram()">Расписание и комплексы</button></div>'+planSheetHTML()
}
let standaloneActivity=null,activityOpenedFromGroup=false;
function startPlannedActivity(i){const a=dailyPlan()[i];if(!a)return;if(WORKOUT_DAYS.includes(a.type)){chooseDay(a.type);begin();return}if(['morning','evening'].includes(a.type)){openMobility(a.type,workoutDate,true);return}openStandalone(a)}
function openMobility(kind,date=today(),fromGroup=false){mobKind=kind;mobDay=date;activityOpenedFromGroup=fromGroup;standaloneActivity=null;tab='mob';stretchOpen='';mobilityEnd=0;render();window.scrollTo(0,0)}
function mobilityItems(kind=mobKind){return state.mobilityTemplates?.[kind]||MOB[kind]}
function mobilityEditHTML(){
 return '<dialog id="mobEditDialog" class="workout-menu" aria-label="Редактировать мобильность"><div class="stack"><div class="row between"><h3>'+esc(activityName({type:mobKind}))+'</h3><button class="menu-close" onclick="this.closest(\'dialog\').close()">×</button></div><small>Изменения шаблона применятся к новым тренировкам. Существующие отметки сохраняются.</small>'+mobilityItems().map((x,i)=>'<div class="stack mob-edit-row"><input aria-label="Название упражнения" value="'+esc(x[0])+'"><input aria-label="Повторы или время" value="'+esc(x[1])+'"><button class="danger" onclick="this.parentElement.remove()">Убрать</button></div>').join('')+'<button onclick="appendMobEdit()">＋ Упражнение</button><button class="primary" onclick="saveMobEdit()">Сохранить</button></div></dialog>'
}
function appendMobEdit(){const btn=document.querySelector('#mobEditDialog button.primary').previousElementSibling;btn.insertAdjacentHTML('beforebegin','<div class="stack mob-edit-row"><input aria-label="Название упражнения" placeholder="Название"><input aria-label="Повторы или время" placeholder="Например, 30 с"><button class="danger" onclick="this.parentElement.remove()">Убрать</button></div>')}
function saveMobEdit(){const rows=[...document.querySelectorAll('#mobEditDialog .mob-edit-row')].map(r=>[...r.querySelectorAll('input')].map(x=>x.value.trim()));if(!rows.length||rows.some(x=>x.some(v=>!v))){alert('Заполни все упражнения.');return}state.mobilitySnapshots??={};for(const [key,checks] of Object.entries(state.mobility)){if(key.endsWith('-'+mobKind)&&checks.length)state.mobilitySnapshots[key]??=mobilityItems().map(x=>[...x])}state.mobilityTemplates??={};state.mobilityTemplates[mobKind]=rows;save();render()}
function mobItemsForSession(){const key=mobDay+'-'+mobKind;return state.mobilitySnapshots?.[key]||mobilityItems()}
function mobilityScreen(){
 const key=mobDay+'-'+mobKind,arr=state.mobility[key]||[],items=mobItemsForSession(),done=state.mobilityDone?.[key];
 return '<div class="row between">'+(activityOpenedFromGroup?'<button class="round" onclick="returnToPlan()">←</button>':'')+'<h2>Мобильность</h2><button class="linklike" onclick="showGroupDialog(\'mobEditDialog\')">Изменить</button></div><label class="field"><small>Дата</small><input type="date" value="'+mobDay+'" onchange="if(validDate(this.value))openMobility(mobKind,this.value,activityOpenedFromGroup)"></label><div class="days" style="grid-template-columns:1fr 1fr"><button class="'+(mobKind==='morning'?'active':'')+'" onclick="openMobility(\'morning\',mobDay,activityOpenedFromGroup)">Утро</button><button class="'+(mobKind==='evening'?'active':'')+'" onclick="openMobility(\'evening\',mobDay,activityOpenedFromGroup)">Вечер</button></div>'+mobTimerHTML()+'<div class="card"><h3>'+activityName({type:mobKind})+'</h3><div class="row between"><small>Выполнено</small><span id="mobCount">'+arr.length+'/'+items.length+'</span></div>'+checkList(items,arr,'toggleMob')+'</div><button class="primary wide" onclick="finishMobility()">'+(done?'Сохранено ✓':'Завершить и сохранить')+'</button>'+mobilityEditHTML();
}
function finishMobility(){const key=mobDay+'-'+mobKind,arr=state.mobility[key]||[];if(!arr.length){alert('Отметь хотя бы одно выполненное упражнение.');return}if(arr.length<mobItemsForSession().length&&!confirm('Сохранить неполный комплекс?'))return;state.mobilityDone??={};state.mobilityDone[key]=Date.now();save();if(activityOpenedFromGroup)returnToPlan();else render()}
function returnToPlan(){tab='train';groupOpen=true;mode='overview';standaloneActivity=null;activityOpenedFromGroup=false;stretchOpen='';render();window.scrollTo(0,0)}
function standaloneKey(a=standaloneActivity){return slotKey(groupId,workoutDate,activityKey(a))}
function openStandalone(a){standaloneActivity=a;mode='activity';stretchOpen='';mobilityEnd=0;render();window.scrollTo(0,0)}
function standaloneItems(a=standaloneActivity){return state.activityLog?.[standaloneKey(a)]?.items||(a.type.startsWith('cool')?programFor(activeGroup())[a.type.slice(4)].cool:[])}
function standaloneRecord(){state.activityLog??={};const k=standaloneKey();return state.activityLog[k]??={title:activityName(standaloneActivity),date:workoutDate,groupId,items:standaloneItems().map(x=>[...x]),checked:[],finished:0}}
function standaloneScreen(){
 const a=standaloneActivity,r=state.activityLog?.[standaloneKey()],items=standaloneItems();
 return '<div class="row between"><button class="round" onclick="returnToPlan()">←</button><h2>'+esc(activityName(a))+'</h2></div><p class="muted">'+fmt(workoutDate)+'</p>'+(items.length?mobTimerHTML()+'<div class="card">'+checkList(items,r?.checked||[],'toggleStandalone')+'</div>':'<div class="card"><p class="muted">Отметь активность после выполнения.</p></div>')+'<button class="primary wide" onclick="finishStandalone()">'+(r?.finished?'Сохранено ✓':'Завершить и сохранить')+'</button>'
}
function toggleStandalone(i,c){const r=standaloneRecord();setCheck(r.checked,i,c);r.finished=0;save()}
function finishStandalone(){const r=standaloneRecord();if(r.items.length&&!r.checked.length){alert('Отметь хотя бы одно упражнение.');return}if(r.checked.length<r.items.length&&!confirm('Сохранить неполную активность?'))return;r.finished=Date.now();save();returnToPlan()}
function extraHistoryHTML(){const entries=[...Object.entries(state.mobilityDone||{}).map(([key,time])=>({date:key.slice(0,10),title:activityName({type:key.slice(11)}),n:(state.mobility[key]||[]).length,time})),...Object.values(state.activityLog||{}).filter(x=>x.finished).map(x=>({date:x.date,title:x.title,n:x.checked.length,time:x.finished}))];return entries.length?'<h3>Другие активности</h3><div class="card">'+entries.sort((a,b)=>b.date.localeCompare(a.date)||b.time-a.time).map(a=>'<div class="history-item"><span><strong>'+esc(a.title)+'</strong><br><small>'+fmt(a.date)+(a.n?' · '+a.n+' упр.':'')+'</small></span><span>✓</span></div>').join('')+'</div>':''}
/* Warm-ups and work sets intentionally use separate ordinal positions. */
function isWarm(a){return a?.kind==='warmup'}
function workSets(a){return (a||[]).filter(x=>!isWarm(x))}
function warmSets(a){return (a||[]).filter(isWarm)}
function setOrdinal(a,i){return a.slice(0,i+1).filter(x=>isWarm(x)===isWarm(a[i])).length}
function setLabel(a,i){return (isWarm(a[i])?'W':'')+setOrdinal(a,i)}
function seedSet(e,old,kind,defaults={}){return {w:e.weight?(defaults.w!==undefined&&defaults.w!==''?defaults.w:old?.done?old.w:''):'',r:defaults.r!==undefined&&defaults.r!==''?defaults.r:old?.done?old.r:'',done:false,...(kind==='warmup'?{kind}: {})}}
function buildExerciseSets(e,prev){const warm=warmSets(previousTyped(e.id,e,true)?.entries[e.id]),work=workSets(previousTyped(e.id,e,false)?.entries[e.id]);return [...(e.warmups||[]).map((x,i)=>seedSet(e,warm[i],'warmup',x)),...Array.from({length:e.sets},(_,i)=>seedSet(e,work[i],'work'))]}
function addWarmSet(id){dismissSetPad();const a=draft().entries[id],i=warmSets(a).length,old=warmSets(previousTyped(id,workoutExercise(id),true)?.entries[id])[i];a.splice(i,0,seedSet(workoutExercise(id),old,'warmup'));save();refreshSetRows(id)}
function warmTemplateHTML(e,locked){
 const rows=e.warmups||[];
 return '<details class="warm-template"><summary>Разминочные подходы · '+rows.length+'</summary>'+rows.map((a,i)=>'<div class="warm-template-row"><span>W'+(i+1)+'</span>'+(e.weight?'<input aria-label="Вес разминки" inputmode="decimal" value="'+esc(a.w)+'" placeholder="кг" onchange="editWarmTemplate(\''+e.id+'\','+i+',\'w\',this.value)" '+(locked?'disabled':'')+'>':'')+'<input aria-label="Повторы разминки" inputmode="numeric" value="'+esc(a.r)+'" placeholder="'+esc(e.unit)+'" onchange="editWarmTemplate(\''+e.id+'\','+i+',\'r\',this.value)" '+(locked?'disabled':'')+'><button aria-label="Удалить разминочный" onclick="changeWarmTemplate(\''+e.id+'\','+i+')" '+(locked?'disabled':'')+'>−</button></div>').join('')+'<button class="wide" onclick="changeWarmTemplate(\''+e.id+'\',-1)" '+(locked?'disabled':'')+'>＋ Разминочный подход</button></details>'
}
function warmBase(id){if(hasDraftForDay()){alert('Сначала заверши начатую тренировку.');return null}return ensureGroupProgram()[day].ex.find(e=>e.id===id)}
function editWarmTemplate(id,i,k,v){const e=warmBase(id);if(!e?.warmups?.[i])return;v=v.trim();if(v&&(k==='w'?!Number.isFinite(weightNum(v)):!/^\d+$/.test(v)||+v<1)){alert('Проверь значение.');render();return}e.warmups[i][k]=v;clearEmptyDrafts();applyCustom();save()}
function changeWarmTemplate(id,i){const e=warmBase(id);if(!e)return;e.warmups??=[];if(i<0){if(e.warmups.length>=12)return;e.warmups.push({w:'',r:''})}else e.warmups.splice(i,1);clearEmptyDrafts();applyCustom();save();const n=PROGRAM[day].ex.findIndex(x=>x.id===id);render();document.querySelectorAll('.warm-template')[n]?.setAttribute('open','')}
function totalVolume(s){return sessionEx(s).reduce((n,e)=>n+(s.entries[e.id]||[]).filter(a=>a.done&&!a.bodyweight&&Number.isFinite(weightNum(a.w))&&Number.isFinite(Number(a.r))).reduce((sum,a)=>sum+weightNum(a.w)*Number(a.r),0),0)}
function volumeLabel(s){return Math.round(totalVolume(s)*100)/100+' кг'}
/* Swipe only starts on the handle or the non-interactive header. Native scrolling remains intact. */
function installSheets(){
 document.querySelectorAll('dialog.workout-menu').forEach(el=>{
  if(el.querySelector('.sheet-handle'))return;
  const handle=document.createElement('div');handle.className='sheet-handle';handle.setAttribute('aria-hidden','true');handle.innerHTML='<span></span>';el.prepend(handle);el.querySelector('.stack > .row')?.classList.add('sheet-drag-header');
  let start=null;
  el.addEventListener('pointerdown',e=>{const target=e.target;if(target.closest('button,input,textarea,select,label'))return;if(!target.closest('.sheet-handle,.sheet-drag-header'))return;start=e.clientY;el.setPointerCapture(e.pointerId)});
  el.addEventListener('pointermove',e=>{if(start!==null)el.style.transform='translateY('+Math.max(0,e.clientY-start)+'px)'});
  const end=e=>{if(start===null)return;const distance=e.clientY-start;start=null;el.style.transform='';if(distance>65){if(el.id==='planSheet')closePlanSheet();else if(!['newGroupDialog','groupSettingsDialog','mobEditDialog'].includes(el.id)||confirm('Закрыть окно без сохранения несохранённых изменений?'))el.close()}};
  el.addEventListener('pointerup',end);el.addEventListener('pointercancel',()=>{start=null;el.style.transform=''});
  el.addEventListener('cancel',e=>{if(el.id==='planSheet'){e.preventDefault();closePlanSheet()}});
 });
}
function validPlanList(list){return Array.isArray(list)&&list.every(a=>a&&typeof a.type==='string'&&(ACTIVITY_TYPES.includes(a.type)||a.type==='custom'&&typeof a.title==='string'&&typeof a.id==='string'&&/^activity-[a-z0-9]+$/.test(a.id)))}
function openCooldown(){if(existingDraft()&&workoutStarted(existingDraft()))goExercise(currentWorkout().ex.length);else openStandalone({type:'cool'+day})}

function validMobKey(key){return /^(\d{4}-\d{2}-\d{2})-(morning|evening)$/.test(key)&&validDate(key.slice(0,10))}
function validMobList(list){return Array.isArray(list)&&list.every(a=>Array.isArray(a)&&a.length>=2&&typeof a[0]==='string'&&typeof a[1]==='string')}
