(() => {
const el=id=>document.getElementById(id), root=el('fieldView'), tabs=el('fieldTabs');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const catalog=()=>[...state.mine,...presets,...db];
const grams=w=>w===''||w==null?null:Number(w);
const weightText=w=>w==null?'무게 미입력':w.toLocaleString('ko-KR')+' g';
const kg=w=>(w/1000).toLocaleString('ko-KR',{maximumFractionDigits:2})+' kg';
const asGear=p=>({name:p.name,cat:p.cat||categoryFor({ko:p.name,simple:p.id,c:p.c}),w:grams(p.w),c:p.c??0});
const data=state.fieldBook??={gear:[],trips:[],active:null};
function stock(g){let item=data.gear.find(x=>x.name===g.name&&x.cat===g.cat);if(!item){item={...g,id:uid(),owned:1};data.gear.push(item)}return item}
function save(){try{const payload=JSON.stringify(state);if(bridge||android)nativeSend('save',payload);else localStorage.setItem(key,payload);el('fieldStatus').textContent='';return true}catch{el('fieldStatus').textContent='저장하지 못했어요. 저장 공간을 확인해 주세요.';return false}}
if(!data.initialized){
 function importTrip(label,rows){if(!rows?.length)return;const items=rows.filter(r=>!r.extra&&r.q>0).map(r=>{const g={name:r.ko||r.en,cat:categoryFor(r),w:grams(r.w),c:r.c??0};const stored=stock(g);return {...g,gearId:stored.id,id:uid(),qty:r.q,done:false}});if(!items.length)return;const trip={id:uid(),place:label,date:'',items};data.trips.push(trip);data.active??=trip.id}
 importTrip('기존 배낭',state.rows);importTrip('기존 두 번째 배낭',state.other);
 for(const s of state.trips){importTrip(s.name,s.rows);importTrip(s.name+' · 두 번째 배낭',s.other)}
 state.mine.forEach(p=>stock(asGear(p)));data.initialized=true;save()
}
let page=data.active?'pack':'gear',category='',query='',choices=[],editing=false,onlyMissing=false,formMode='',copyFrom=null;
const current=()=>data.trips.find(t=>t.id===data.active);
const totalQty=rows=>rows.reduce((sum,item)=>sum+item.qty,0);
function packedById(trip){
 const counts=new Map();
 for(const i of trip?.items||[])counts.set(i.gearId,(counts.get(i.gearId)||0)+i.qty);
 return counts;
}
const packedCount=id=>packedById(current()).get(id)||0;
const gearFor=item=>data.gear.find(g=>g.id===item.gearId);
// Reuse the same physical units across trips. Never add multiple trips together.
if(!data.quantityVersion){
 const peaks=new Map();
 for(const trip of data.trips){
  for(const i of trip.items)i.qty=Number.isSafeInteger(+i.qty)&&+i.qty>0?+i.qty:1;
  for(const [id,count] of packedById(trip))peaks.set(id,Math.max(count,peaks.get(id)||0));
 }
 for(const g of data.gear)g.owned=Math.max(1,g.owned||0,peaks.get(g.id)||0);
 data.quantityVersion=1;
 save();
}
function updateCurrent(gear){
 for(const item of current()?.items||[]){
  if(item.gearId===gear.id){
   Object.assign(item,{name:gear.name,cat:gear.cat,w:gear.w,c:gear.c});
  }
 }
}
function indexProduct(gear){
 const record=state.mine.find(p=>p.gearId===gear.id);
 if(record){
  for(const pick of state.picks){
   if(pick.name===record.name&&!pick.simple)pick.name=gear.name;
  }
 }else{
  state.mine.unshift({mine:true,gearId:gear.id});
 }
 Object.assign(record||state.mine[0],{name:gear.name,cat:gear.cat,w:gear.w,c:gear.c});
}
function knownModel(gear){
 return [...presets,...db].some(p=>p.name===gear.name&&asGear(p).cat===gear.cat);
}
// Older warehouse entries had no personal search record.
if(!data.searchIndexed){
 for(const gear of data.gear){
  const saved=state.mine.find(p=>p.name===gear.name&&!p.gearId);
  if(saved){
   saved.gearId=gear.id;
   saved.cat=gear.cat;
  }else if(!knownModel(gear))indexProduct(gear);
 }
 data.searchIndexed=true;
 save();
}
window.addEventListener('saveProduct',event=>{
 const {item,old}=event.detail;
 const gear=data.gear.find(g=>g.id===old?.gearId)||stock(asGear(item));
 Object.assign(gear,{name:item.name,w:item.w,c:item.c});
 Object.assign(item,{gearId:gear.id,cat:gear.cat});
 updateCurrent(gear);
});
function deleteProduct(gear){
 data.gear=data.gear.filter(g=>g.id!==gear.id);
 state.mine=state.mine.filter(p=>p.gearId!==gear.id);
 state.picks=state.picks.filter(p=>p.name!==gear.name||p.simple);
 if(!data.gear.some(g=>g.cat===category))category='';
 managing=managing&&data.gear.length>0;
 save();
 feedback(gear.name+' 삭제했어요');
}

const button=(action,label,cls='',attrs='')=>'<button type="button" class="'+cls+'" data-act="'+action+'" '+attrs+'>'+label+'</button>';
const tag=(key,value)=>'data-'+key+'="'+esc(value)+'"';
const paths={
 back:'M15 5l-7 7 7 7',
 plus:'M12 5v14M5 12h14', edit:'m15 5 4 4M4 20l4-1L21 6l-4-4L4 15Z',
 store:'M3 21V8l9-5 9 5v13H3ZM7 21V11h10v10M7 16h10',
 clock:'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l4 2',
 weight:'M10 7a2.5 2.5 0 1 1 4 0M6 7h12l3 14H3ZM9 12v5m3-5-3 3 3 2m4-5h-2v5h2v-2',
 search:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Zm-2 6 5 5',
 calendar:'M3 5h18v16H3ZM3 10h18M8 3v4m8-4v4',close:'M6 6l12 12M18 6 6 18',
 undo:'M3 10h11a6 6 0 0 1 0 12h-3M9 4l-6 6 6 6',
 베개:'M3 5q9 2 18 0-2 7 0 14-9-2-18 0Q5 12 3 5ZM7 9l1 1m8 4 1 1',
 취사:'M4 9h16v7q0 4-4 4H8q-4 0-4-4ZM2 9h20M9 6h6M1 13h3m16 0h3',
 물통:'M9 3h6v4l3 4v8q0 2-2 2H8q-2 0-2-2v-8l3-4ZM9 7h6M6 14q3-2 6 0t6 0',
 가구:'M4 3h16l-2 10H6ZM4 13h16M5 21l13-8m1 8L6 13',
 의류:'M8 3q4 6 8 0l6 4-3 5-2-1v10H7V11l-2 1-3-5Z',
 조명:'M8 7V6a4 4 0 0 1 8 0v1M5 7h14l-2 3v8l2 3H5l2-3v-8ZM7 10h10M7 18h10M12 13v2',
 스틱:'M5 3h4l-2 5H4ZM6 8l9 13M19 3h-4l2 5h3Zm-1 5L9 21',
 수납:'M3 6h18v13H3ZM3 11h18m-6 0v3',
 식기:'M3 2v6q0 3 3.5 3T10 8V2M6.5 2v19M18 11c-5 0-3-9 0-9s5 9 0 9v10',
 방한:'M5 16V11a7 7 0 1 1 14 0v5M3 16h18v5H3ZM12 5V2',
 위생:'M4 10h12v9q0 2-2 2H6q-2 0-2-2ZM8 10V6h4v4M10 6V3h7l2 2M10 13v5m-2.5-2.5h5',
 식음료:'M3 11h18a9 9 0 0 1-18 0ZM9 4v3m6-4v4',
 기타:'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z'
};
function icon(key){
 return gearIcon(key)||'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+(paths[key]||paths.기타)+'"/></svg>'
}
function gearMark(cat){
 const tone=({텐트:'orange',침낭:'blue',매트:'gold',베개:'lavender',의류:'lavender',방한:'blue',
  물통:'aqua',조명:'gold',식기:'sand',가구:'sand',취사:'orange',위생:'aqua',스틱:'slate',기타:'slate'})[cat]||'green';
 return '<span class="gearMark '+tone+'" aria-hidden="true">'+icon(cat)+'</span>'
}
function panel(title,body,action=''){
 return '<div class="box"><div class="heading"><h2>'+title+'</h2>'+action+'</div>'+body+'</div>'
}
function packStats(trip){
 const carried=trip.items.filter(i=>i.c!==2);
 return {count:totalQty(trip.items),done:totalQty(trip.items.filter(i=>i.done)),
  unknown:carried.filter(i=>i.w==null).length,weight:kg(carried.reduce((sum,i)=>sum+(i.w??0)*i.qty,0))}
}
function banner(trip){
 if(page==='history')return '<div class="scene"><h1>여행 히스토리</h1><p>지난 배낭을 복사해 새 여행을 준비해요.</p></div>';
 if(!trip)return '<div class="scene"><h1>내 낭만은 몇 킬로일까요?</h1><p>내 장비를 등록하고 여행마다 골라 담아요.</p>'+button('new',icon('plus')+'새 배낭 만들기','sun')+'</div>';
 const {count,done,weight,unknown}=packStats(trip);
 return '<div class="scene"><div class="date">'+icon('calendar')+esc(trip.date?.replaceAll('-','. ')||'날짜 미입력')+'</div>'+
  '<h1>'+esc(trip.place)+button('meta',icon('edit'),'pencil','aria-label="여행 정보 수정"')+'</h1>'+
  '<div class="stats"><span>챙김 <strong>'+done+' / '+count+'</strong></span><span>예상 무게 <strong>'+weight+'</strong></span></div>'+
  '<div class="progress"><div style="width:'+(count?done/count*100:0)+'%"></div></div>'+
  (unknown?'<small>무게 미입력 '+unknown+'종 제외</small>':'')+'</div>'
}
let registering=false;
function searchResults(limit=24){
 const box=el('fieldResults');if(!box)return;
 const list=el('stockList');
 if(list)list.hidden=!!query.trim();
 const q=query.trim(),words=q.split(/\s+/).map(norm).filter(Boolean);
 const matches=q?catalog().filter(p=>{
  const hay=norm([p.name,p.en,p.brand,p.alias,p.cat].filter(Boolean).join(' '));
  return words.every(word=>hay.includes(word))
  }):[];
 choices=matches.slice(0,limit);
 box.innerHTML=choices.map((p,i)=>{
  const g=asGear(p),saved=data.gear.find(x=>p.gearId?x.id===p.gearId:x.name===g.name&&x.cat===g.cat);
  if(saved)return stockLine(saved,packedCount(saved.id),p.gearId?'직접 등록':'등록됨');
  return button('register',gearMark(g.cat)+'<span class="grow">'+esc(g.name)+'<small>'+esc(g.cat)+' · '+weightText(g.w)+'</small></span><strong>등록</strong>','resultRow',tag('i',i))
 }).join('')+(matches.length>limit?button('more','검색 결과 더 보기','quiet'):'')+(q&&!choices.length?'<p>일치하는 제품이 없어요.</p>':'')+button('custom',icon('plus')+(q?'이 이름으로 직접 등록':'직접 등록'),'link');
}
function registration(){
 const suggestions=['배낭','텐트','침낭','매트','취사','의류','조명','가구'];
 return '<div class="searchBox">'+icon('search')+'<input id="fieldQuery" type="search" aria-label="제품 검색" autocomplete="off" placeholder="제품명 또는 브랜드로 검색" value="'+esc(query)+'"></div>'+
 '<p id="registeredNotice" role="status"></p><div id="fieldResults"></div>'+
 (!data.gear.length?'<div id="starter" '+(query?'hidden':'')+'><h3>종류별로 찾기</h3><div class="starterGrid">'+suggestions.map(c=>button('browse',gearMark(c)+esc(c),'tile',tag('cat',c))).join('')+'</div></div>':'')
}
function stockLine(g,packed,badge=''){
 const id=tag('id',g.id);
 const left=Math.max(0,g.owned-packed);
 const status='보유 '+g.owned+'개'+(packed?' · 남은 '+left+'개':'')+(managing&&packed?' · 배낭 '+packed+'개':'');
 const info=gearMark(g.cat)+'<span class="grow">'+esc(g.name)+'<span class="stockMeta"><small>'+(badge?badge+' · ':'')+esc(g.cat)+' · '+(g.owned>1&&g.w!=null?'개당 ':'')+weightText(g.w)+'</small><small class="owned">'+status+'</small></span></span>';
 const pick=!managing&&left>0;
 const main=pick?button('add',info+'<span class="put">'+icon('plus')+(g.owned>1?'1개 담기':'담기')+'</span>','pickGear',id):info;
 return '<div class="item stockLine" data-motion="gear:'+esc(g.id)+'" role="group" aria-label="'+esc(g.name)+'">'+main+
  button('editGear','수정','stockEdit',id+' aria-label="'+esc(g.name)+' 수정"')+
  button('deleteGear','삭제','stockDelete',id+' aria-label="'+esc(g.name)+' 삭제"')+'</div>';
}
const removeStock=el('removeStock');
removeStock.addEventListener('cancel',()=>{deletingGear=null});
let managing=false;
const sortOptions={original:'기본순',name:'이름순',type:'유형별',heavy:'무거운순',light:'가벼운순'};
const collator=new Intl.Collator('ko-KR',{numeric:true,sensitivity:'base'});
function sortMenu(scope){
 const mode=data.sortBy?.[scope]||'original';
 const label=scope==='gear'?'장비창고 정렬':'이번 배낭 정렬';
 return '<select class="gearSort" aria-label="'+label+'" data-sort="'+scope+'">'+Object.entries(sortOptions).map(([key,title])=>'<option value="'+key+'"'+(mode===key?' selected':'')+'>'+title+'</option>').join('')+'</select>';
}
function sortedRows(rows,scope){
 const mode=data.sortBy?.[scope];
 if(!mode||mode==='original')return rows;
 const weight=row=>row.w*(scope==='pack'?row.qty:1);
 return [...rows].sort((a,b)=>{
  const byName=collator.compare(a.name,b.name);
  if(mode==='type')return collator.compare(a.cat,b.cat)||byName;
  if(mode==='heavy'||mode==='light'){
   if(a.w==null||b.w==null)return Number(a.w==null)-Number(b.w==null)||byName;
   return (weight(a)-weight(b))*(mode==='heavy'?-1:1)||byName;
  }
  return byName;
 });
}
function inventory(){
 const counts=packedById(current());
 const remaining=managing?data.gear:data.gear.filter(g=>(counts.get(g.id)||0)<g.owned);
 const cats=[...new Set(remaining.map(g=>g.cat))];
 if(!cats.includes(category))category='';
 const controls=data.gear.length?'<div class="line">'+button('manage',managing?'관리 완료':'전체 관리','link')+
 button('registration',registering?icon('close')+'닫기':icon('plus')+'장비 등록','soft')+'</div>':'';
 const search=registering||!data.gear.length?registration():'';
 const chips=cats.length>1?['',...cats].map(c=>button('category',esc(c||'전체')+' '+(c?remaining.filter(g=>g.cat===c).length:remaining.length),category===c?'active':'',tag('cat',c)+' aria-pressed="'+(category===c)+'"')).join(''):'';
 const filters=remaining.length?'<div class="filters">'+chips+sortMenu('gear')+'</div>':'';
 const rows=sortedRows(remaining.filter(g=>!category||g.cat===category),'gear').map(g=>stockLine(g,counts.get(g.id)||0)).join('');
 const empty=data.gear.length&&!remaining.length?'<p class="empty">창고의 장비를 모두 담았어요.<br>담은 장비는 ‘전체 관리’에서 수정하거나 삭제할 수 있어요.</p>':'';
 return '<div class="stock">'+panel('장비창고'+(data.gear.length?'<span class="count">'+remaining.length+'종</span>':''),search+'<div id="stockList">'+filters+rows+empty+'</div>',controls)+'</div>'
}
function packRow(i){
 const gear=gearFor(i);
 const shortage=gear?Math.max(0,packedCount(gear.id)-gear.owned):0;
 const detail=esc(i.cat)+' · '+i.qty+'개 · '+(i.qty>1&&i.w!=null?'총 '+weightText(i.w*i.qty):weightText(i.w))+(i.c===2?' · 착용':'');
 const warning=shortage?'<small class="short">보유 수량보다 '+shortage+'개 많아요</small>':'';
 const qty=editing?'<input type="number" inputmode="numeric" min="1" max="'+packLimit(i)+'" aria-label="'+esc(i.name)+' 담은 수량" data-qty="'+esc(i.id)+'" value="'+i.qty+'">':'';
 return '<div class="item" data-motion="pack:'+esc(i.gearId)+'"><label class="check"><input type="checkbox" data-check="'+esc(i.id)+'" '+(i.done?'checked':'')+'>'+gearMark(i.cat)+'<span class="grow"><span class="'+(i.done?'packed':'')+'">'+esc(i.name)+'</span><small>'+detail+'</small>'+warning+'</span></label>'+
 qty+button('returnGear',icon('undo')+'<span>'+(i.qty>1?'1개 ':'')+'창고로</span>','sendBack',tag('id',i.id)+' aria-label="'+esc(i.name)+' 1개 창고로 보내기"')+'</div>'
}
function packLimit(item){
 const gear=gearFor(item);
 if(!gear)return item.qty;
 return Math.max(item.qty,gear.owned-packedCount(gear.id)+item.qty);
}
function pack(){
 const trip=current();
 if(!trip)return '';
 const {count,done}=packStats(trip);
 const controls=count?button('edit',editing?'편집 완료':'수량 편집','link'):'';
 const filters=count?'<div class="filters">'+button('all','전체 '+count,onlyMissing?'':'active')+button('missing','안 챙긴 것 '+(count-done),onlyMissing?'active':'')+sortMenu('pack')+'</div>':'';
 const rows=sortedRows(trip.items.filter(i=>!onlyMissing||!i.done),'pack').map(packRow).join('');
 const empty=count?'모두 챙겼어요.':'장비창고에서 이번에 가져갈 장비를 골라주세요.';
 return '<div class="checklist">'+panel('이번 배낭'+(count?'<span class="count">'+count+'개</span>':''),filters+(rows||'<p class="empty">'+empty+'</p>')+button('choose',icon('plus')+'창고에서 담기','primary mobileAdd'),controls)+'</div>'
}
const removeTrip=el('removeTrip');
let deletedTrip=null;
function changeTrips(trips,active){
 const previous={trips:data.trips,active:data.active};
 Object.assign(data,{trips,active});
 if(save())return true;
 Object.assign(data,previous);
 return false;
}
function history(){
 const rows=[...data.trips].reverse().sort((a,b)=>b.date.localeCompare(a.date)).map(t=>{
  const {count,done,weight,unknown}=packStats(t);
  const id=tag('id',t.id);
  const label=esc(t.place+' '+(t.date||'날짜 미입력'));
  return '<div class="record">'+gearMark('배낭')+'<div class="grow"><strong>'+esc(t.place)+'</strong>'+
   (t.id===data.active?'<span class="currentTrip">이번 배낭</span>':'')+
   '<small>'+esc(t.date||'날짜 미입력')+' · '+done+'/'+count+'개 챙김 · '+weight+(unknown?' (일부 미입력)':'')+'</small></div>'+
   '<div class="line">'+button('open','목록 보기','quiet',id)+button('copy','이 구성으로 새 여행','soft',id)+
   button('deleteTrip','삭제','danger',id+' aria-label="'+label+' 기록 삭제"')+'</div></div>';
 }).join('');
 const undo=deletedTrip?'<div class="tripUndo"><span role="status">'+esc(deletedTrip.trip.place)+' 기록을 삭제했어요.</span>'+button('undoTrip','실행 취소','soft')+'</div>':'';
 return panel('여행 기록',undo+(rows||'<p class="empty">여행을 만들면 배낭 구성이 여기에 저장돼요.</p>'),button('new',icon('plus')+'새 여행','primary'))
}
function drawField(){
 if(page==='pack'&&!current()&&!formMode)page='gear';
 if(page!=='history'||formMode)deletedTrip=null;
 el('goBack').hidden=!canGoBack();
 const t=current(),historyOpen=page==='history';
 const missing=t?totalQty(t.items.filter(i=>!i.done)):0;
 tabs.innerHTML=[['gear','장비창고','store'],['pack','이번 배낭','배낭'],['history','히스토리','clock']].map(([key,label,glyph])=>
  button('tab',icon(glyph)+label+(key==='pack'&&missing?'<span class="badge">'+missing+'</span>':''),key===page?'on':'',tag('page',key)+' aria-pressed="'+(key===page)+'"')).join('');
 el('desktopTabs').innerHTML=button('tab',icon('배낭')+'여행 준비',historyOpen?'':'on',tag('page',t?'pack':'gear'))+button('tab',icon('clock')+'히스토리',historyOpen?'on':'',tag('page','history'));
 el('startTrip').hidden=!t||historyOpen||!!formMode;
 if(formMode){root.innerHTML='<div class="sheet">'+(formMode==='custom'||formMode==='editGear'?customForm():tripForm())+'</div>';return}
 const split=t?'split':'single';
 root.innerHTML=banner(t)+(historyOpen?history():'<div class="workspace '+split+' show-'+(t?page:'gear')+'">'+inventory()+pack()+'</div>');
 searchResults()
}

function tripForm(){const old=formMode==='edit'?current():null;return panel(old?'여행 정보 수정':copyFrom?'이 구성으로 새 여행':'새 여행 배낭','<form id="tripForm" class="form"><label>백패킹 장소<input name="place" required maxlength="100" placeholder="예: 선자령" value="'+esc(old?.place||'')+'"></label><label>출발 날짜<input required type="date" name="date" value="'+esc(old?.date||today())+'"></label><div class="line"><button class="primary">'+(old?'저장':'배낭 만들기')+'</button>'+button('cancel','취소')+'</div></form>')}
let editingGear=null;
function customForm(){
 const gear=editingGear;
 const options=Object.keys(categoryNames).map(cat=>'<option'+(cat===gear?.cat?' selected':'')+'>'+esc(cat)+'</option>').join('');
 const remove=gear?button('deleteGear','삭제','danger',tag('id',gear.id)):'';
 return panel(gear?'장비 수정':'장비 직접 등록',
  '<form id="gearForm" class="form">'+
  '<label>물품 이름<input required name="name" maxlength="160" value="'+esc(gear?.name??query)+'"></label>'+
  '<label>종류<select name="cat">'+options+'</select></label>'+
  '<label>개당 무게 (g, 선택)<input type="number" inputmode="decimal" min="0" step="any" name="weight" value="'+esc(gear?.w)+'"></label>'+
  '<label for="ownedQty">보유 수량 (개)</label><div class="ownedStep">'+
  button('fewer','−','soft','aria-label="보유 수량 줄이기"')+
  '<input id="ownedQty" required type="number" name="owned" inputmode="numeric" min="1" max="'+Math.max(999,gear?.owned||1)+'" step="1" value="'+(gear?.owned||1)+'">'+
  button('moreOwned','+','soft','aria-label="보유 수량 늘리기"')+'</div>'+
  (gear&&packedCount(gear.id)?'<small>이번 배낭에 '+packedCount(gear.id)+'개 담았어요.</small>':'')+
  '<p id="gearError" role="alert"></p><div class="line"><button class="primary">'+(gear?'저장':'창고에 등록')+'</button>'+
  button('cancel','취소')+remove+'</div></form>');
}
function saveGear(form){
 const name=form.get('name').trim(),cat=form.get('cat'),w=grams(form.get('weight'));
 const error=el('gearError');
 if(!norm(name)||(w!==null&&(!Number.isFinite(w)||w<0))){
  error.textContent='물품 이름과 무게를 확인해 주세요.';
  return;
 }
 const owned=Number(form.get('owned'));
 if(!Number.isSafeInteger(owned)||owned<1||owned>Math.max(999,editingGear?.owned||1)){
  error.textContent='보유 수량을 1에서 999 사이의 정수로 입력해 주세요.';
  return;
 }
 if(editingGear&&owned<editingGear.owned&&owned<packedCount(editingGear.id)){
  error.textContent='이번 배낭에 '+packedCount(editingGear.id)+'개가 있어요. 먼저 배낭에서 수량을 줄여 주세요.';
  return;
 }
 const duplicate=data.gear.some(g=>g.id!==editingGear?.id&&norm(g.name)===norm(name)&&g.cat===cat);
 if(duplicate){
  error.textContent='이미 등록한 제품이에요. 같은 제품이 더 있다면 장비창고의 ‘수정’에서 보유 수량을 늘려 주세요.';
  return;
 }
 const gear=editingGear||stock({name,cat,w,c:0});
 const detailsChanged=!editingGear||gear.name!==name||gear.cat!==cat||gear.w!==w;
 Object.assign(gear,{name,cat,w,owned});
 if(detailsChanged){
  indexProduct(gear);
  updateCurrent(gear);
 }
 save();
 feedback(name+(editingGear?' · 수정했어요':' · 창고에 등록했어요'));
 const fromSimulator=simulatorEdit;
 const fromManagement=managing;
 clearForm();
 category=fromManagement?'':cat;
 query='';
 page='gear';
 registering=false;
 if(fromSimulator){mode(false);el('search').value=name;find();return}
 drawField();
 window.scrollTo(0,0);
}
let pending=null, deletingGear=null;
let timer;
function feedback(text){
 const notice=el('fieldFeedback');
 clearTimeout(timer);
 notice.textContent=text;
 timer=setTimeout(()=>notice.textContent='',1500)
}
let simulatorEdit=false;
function clearForm(){
 formMode='';
 copyFrom=null;
 pending=null;
 editingGear=null;
 simulatorEdit=false;
 deletingGear=null;
}
function editGear(id){
 const gear=data.gear.find(g=>g.id===id);
 if(!gear)return;
 editingGear=gear;
 formMode='editGear';
 deletingGear=null;
 drawField();
 window.scrollTo(0,0);
}
window.addEventListener('editProduct',event=>{
 simulatorEdit=true;
 mode(true);
 editGear(event.detail);
});
// Navigation stores view state only. Product and packing changes stay saved.
const navigation=window.history;
let depth=0;
const views=[];
function rememberView(){
 views[depth]={page,category,query,registering,managing,onlyMissing,editing,
  scroll:scrollY,offset:el('fieldResults')?.scrollTop||0,limit:choices.length};
 depth++;
 views.length=depth;
 navigation.pushState({packingDepth:depth},'');
}
function canGoBack(){
 return depth>0||!!formMode||!!query||registering||managing||!!category;
}
function goBack(){
 if(simulatorEdit){
  clearForm();
  mode(false);
  return;
 }
 if(depth>0){navigation.back();return}
 clearForm();
 query=category='';
 managing=registering=false;
 drawField();
 window.scrollTo(0,0);
}
window.addEventListener('popstate',event=>{
 const index=event.state?.packingDepth??0;
 const view=views[index];
 if(!view||index>=depth)return;
 depth=index;
 clearForm();
 ({page,category,query,registering,managing,onlyMissing,editing}=view);
 if(query)registering=true;
 mode(true);
 if(el('fieldResults')){
  searchResults(Math.max(view.limit,24));
  el('fieldResults').scrollTop=view.offset;
 }
 window.scrollTo(0,view.scroll);
});
// Keep transfers synchronous. Only a visual copy travels after the list redraw.
const motionOK=()=>typeof root.animate==='function'&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
const spring='cubic-bezier(.2,.82,.28,1.18)';
function transferFrame(button,direction){
 const source=button.closest('.item');
 if(!source||!motionOK())return;
 const rect=source.getBoundingClientRect();
 if(!rect.width)return;
 const positions=new Map();
 for(const row of root.querySelectorAll('.workspace .item[data-motion]')){
  const r=row.getBoundingClientRect();
  if(r.height&&r.bottom>-120&&r.top<innerHeight+120)positions.set(row.dataset.motion,r.top);
 }
 const ghost=source.cloneNode(true);
 const from=source.dataset.motion;
 const bounds=source.closest('.box').getBoundingClientRect();
 return function play(gearId){
  const lane=document.createElement('div');
  lane.className='motionLane';
  lane.setAttribute('aria-hidden','true');
  lane.inert=true;
  Object.assign(lane.style,{left:bounds.left+'px',top:rect.top-8+'px',width:bounds.width+'px',height:rect.height+16+'px'});
  Object.assign(ghost.style,{width:rect.width+'px',height:rect.height+'px',left:rect.left-bounds.left+'px'});
  lane.append(ghost);
  el('field').append(lane);
  const move=(x,sx,sy)=>'translate3d('+direction*x+'px,0,0) scale('+sx+','+sy+')';
  const exit=ghost.animate([
   {transform:move(0,1,1),easing:'ease-out'},
   {offset:.18,transform:move(-7,.965,1.035),backgroundColor:'#dbf2e6',easing:'cubic-bezier(.45,0,.68,.55)'},
   {offset:.49,transform:move(rect.width*.33,1.045,.94),opacity:1,easing:'cubic-bezier(.23,.58,.52,1)'},
   {transform:move(bounds.width,1,.92),opacity:.12}
  ],{duration:390,fill:'forwards'});
  exit.onfinish=exit.oncancel=()=>lane.remove();
  const empty=root.querySelector(direction>0?'.stock .empty':'.checklist .empty');
  empty?.animate([{opacity:0},{opacity:1}],{duration:165,delay:310,fill:'backwards'});
  const dest=(direction>0?'pack:':'gear:')+gearId;
  for(const row of root.querySelectorAll('.workspace .item[data-motion]')){
   const r=row.getBoundingClientRect();
   if(!r.height||r.bottom<0||r.top>innerHeight)continue;
   const key=row.dataset.motion;
   const delta=positions.get(key)-r.top;
   if(key===dest||key===from){
    const incoming=key===dest;
    row.animate([
     {opacity:incoming&&positions.has(key)?1:0,transform:move(incoming?-32:-10,.97,.97),backgroundColor:'#daf2e6'},
     {opacity:1,transform:move(0,1,1),backgroundColor:'transparent'}
    ],{duration:320,delay:incoming?205:165,fill:'backwards',easing:spring});
   }else if(Math.abs(delta)>1&&Math.abs(delta)<300){
    row.animate([{transform:'translateY('+delta+'px)'},{transform:'translateY(0)'}],
     {duration:315,delay:165,fill:'backwards',easing:spring});
   }
  }
  const tab=tabs.querySelector(direction>0?'[data-page="pack"]':'[data-page="gear"]');
  if(tab?.offsetWidth)tab.animate([
   {transform:'scale(1)'},{transform:'translateY(-3px) scale(1.1)',color:'#13835f',offset:.4},{transform:'scale(1)'}
  ],{delay:215,duration:280,easing:'ease-out'});
 };
}
function slidePanel(previous){
 if(!motionOK()||!tabs.offsetWidth||previous===page||!current()||formMode)return;
 if(!['gear','pack'].includes(previous)||!['gear','pack'].includes(page))return;
 const target=root.querySelector(page==='pack'?'.checklist':'.stock');
 target?.animate([{transform:'translateX('+(previous==='gear'?'-':'')+'36px)',opacity:.35},
   {transform:'translateX(0)',opacity:1}],{duration:330,easing:spring});
}
el('goBack').innerHTML=icon('back')+'뒤로';

el('field').addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,id=b.dataset.id,t=current();
 const previousPage=page;
 let playMove,transferId;
 if(a==='fewer'||a==='moreOwned'){
  const input=el('ownedQty');
  input.value=Math.min(Number(input.max),Math.max(1,Math.trunc(Number(input.value))+(a==='fewer'?-1:1)));
  el('gearError').textContent='';
  return;
 }
 if(a==='back'||a==='cancel'){goBack();return}
 if(a==='deleteTrip'){
  const trip=data.trips.find(row=>row.id===id);
  if(!trip)return;
  removeTrip.dataset.tripId=id;
  el('tripDeleteName').textContent=trip.place+' · '+(trip.date||'날짜 미입력')+' · '+packStats(trip).weight;
  el('tripDeleteNote').textContent=(trip.id===data.active?'현재 준비 중인 배낭이에요. ':'')+'이 여행의 장비 목록과 체크 기록만 삭제돼요. 장비창고와 다른 여행은 그대로 남아요.';
  removeTrip.showModal();
  return;
 }
 if(a==='cancelTripDelete'){removeTrip.close();return}
 if(a==='confirmTripDelete'){
  const index=data.trips.findIndex(row=>row.id===removeTrip.dataset.tripId);
  removeTrip.close();
  if(index<0)return;
  const trip=data.trips[index],active=data.active;
  if(!changeTrips(data.trips.filter(row=>row!==trip),trip.id===active?null:active))return;
  deletedTrip={trip,index,active};
  drawField();
  el('fieldView').querySelector('[data-act="undoTrip"]').focus();
  return;
 }
 if(a==='undoTrip'&&deletedTrip){
  const {trip,index,active}=deletedTrip;
  const trips=data.trips.slice();
  trips.splice(index,0,trip);
  if(!changeTrips(trips,active))return;
  deletedTrip=null;
  drawField();
  feedback(trip.place+' 기록을 복원했어요.');
  return;
 }
 if(a==='deleteGear'){
  const gear=data.gear.find(g=>g.id===id);
  if(!gear)return;
  deletingGear=id;
  el('removeName').textContent=gear.name;
  removeStock.showModal();
  return;
 }
 if(a==='cancelGear'){
  deletingGear=null;
  removeStock.close();
  return;
 }
 if(a==='confirmGear'){
  const gear=data.gear.find(g=>g.id===deletingGear);
  removeStock.close();
  if(!gear)return;
  deleteProduct(gear);
  const fromSimulator=simulatorEdit;
  clearForm();
  if(fromSimulator){mode(false);find();return}
  drawField();
  return;
 }
 if(!formMode&&(['register','browse','editGear','custom','new','meta','copy','open','choose'].includes(a)||
   (a==='tab'&&page!==b.dataset.page)||(a==='add'&&(!t||!!query||registering))||
   (a==='category'&&b.dataset.cat&&category!==b.dataset.cat)||
   (a==='registration'&&!registering)||(a==='manage'&&!managing))){
  rememberView();
 }
 if(a==='editGear'){editGear(id);return}
 if(a==='more'){searchResults(choices.length+24);return}
 if(a==='registration'){managing=false;registering=!registering;query='';drawField();if(registering)el('fieldQuery').focus();return}
 if(a==='manage'){managing=!managing;registering=false;query=category=''}
 if(a==='browse'){
  const input=el('fieldQuery');
  input.value=query=b.dataset.cat;
  el('starter').hidden=true;
  searchResults();
  input.focus();input.select();return
 }
 if(a==='tab'){feedback('');clearForm();managing=false;registering=false;query='';page=b.dataset.page;if(page==='pack'&&!t)formMode='new';editing=false;onlyMissing=false}
 deletingGear=null;
 if(a==='category')category=b.dataset.cat;
 if(a==='register'){const p=choices[Number(b.dataset.i)];if(!p)return;const g=stock(asGear(p));category=g.cat;query='';registering=true;save();drawField();el('registeredNotice').innerHTML=esc(g.name)+' · 1개 등록했어요. '+button('editGear','수량 변경','soft',tag('id',g.id));el('fieldQuery').focus();return}
 if(a==='custom'){editingGear=null;formMode='custom'}
 if(a==='add'){
  const g=data.gear.find(x=>x.id===id);
  if(!g||packedCount(id)>=g.owned)return;
  registering=false;query='';
  if(!t){pending=g;formMode='new';window.scrollTo(0,0)}
  else{
   playMove=transferFrame(b,1);
   transferId=id;
   const previous=t.items.find(i=>i.gearId===id);
   if(previous){previous.qty++;previous.done=false}
   else t.items.push({...g,id:uid(),gearId:id,qty:1,done:false});
   save();
   const left=g.owned-packedCount(id);
   feedback(g.name+' · 1개 담았어요'+(left?' · 남은 '+left+'개':''));
  }
 }
 if(a==='choose'){managing=false;page='gear';category='';query='';registering=false}
 if(a==='new'||a==='copy'){clearForm();copyFrom=a==='copy'?data.trips.find(t=>t.id===id):null;formMode='new'}
 if(a==='meta')formMode='edit';
 if(a==='open'){category='';registering=false;query='';data.active=id;page='pack';onlyMissing=false;editing=false;save()}
 if(a==='edit')editing=!editing;if(a==='all'||a==='missing')onlyMissing=a==='missing';
 if(a==='returnGear'){
  category='';
  const item=t?.items.find(i=>i.id===id);
  if(!item)return;
  let gear=gearFor(item);
  if(!gear){
   const {name,cat,w,c}=item;
   gear=data.gear.find(g=>g.name===name&&g.cat===cat);
   if(!gear){
    gear={id:item.gearId||uid(),name,cat,w,c,owned:Math.max(item.qty,packedCount(item.gearId))};
    data.gear.push(gear);
    if(!knownModel(gear))indexProduct(gear);
   }else{
    item.gearId=gear.id;
    gear.owned=Math.max(gear.owned,packedCount(gear.id));
   }
  }
  playMove=transferFrame(b,-1);
  transferId=gear.id;
  if(item.qty>1)item.qty--;
  else t.items=t.items.filter(i=>i.id!==id);
  feedback(item.name+' · 1개를 창고로 보냈어요');
  save()
 }
 drawField();
 playMove?.(transferId);
 if(a==='tab'||a==='choose')slidePanel(previousPage);
 if(['tab','choose','open','new','meta','copy','custom','cancel'].includes(a))window.scrollTo(0,0);

});
root.addEventListener('input',e=>{if(e.target.id==='fieldQuery'){if(query===e.target.value)return;query=e.target.value;el('goBack').hidden=!canGoBack();if(el('starter'))el('starter').hidden=!!query;el('registeredNotice').textContent='';searchResults()}});
root.addEventListener('mousedown',e=>{if(e.target.closest('#fieldResults button'))e.preventDefault()});
root.addEventListener('keydown',e=>{
 if(e.target.id!=='fieldQuery'||e.key!=='Enter'||e.isComposing||e.keyCode===229)return;
 e.preventDefault();const buttons=root.querySelectorAll('#fieldResults .resultRow,#fieldResults .stockEdit');
 if(buttons.length===1&&!buttons[0].disabled&&buttons[0].dataset.act==='register')buttons[0].click();
 else if(!buttons.length&&query.trim())root.querySelector('[data-act="custom"]').click();
 else if(buttons.length){el('registeredNotice').textContent='검색 결과에서 제품을 선택하세요.';buttons[0].focus()}
});
root.addEventListener('change',event=>{
 const input=event.target;
 const scope=input.dataset.sort;
 if(scope==='gear'||scope==='pack'){
  data.sortBy??={};
  data.sortBy[scope]=input.value;
  save();
  drawField();
  root.querySelector('[data-sort="'+scope+'"]')?.focus({preventScroll:true});
  return;
 }
 const {check,qty}=input.dataset;
 if(!check&&!qty)return;
 const item=current().items.find(row=>row.id===(check||qty));
 if(check)item.done=input.checked;
 else if(input.validity.valid&&Number.isInteger(input.valueAsNumber)&&input.valueAsNumber>0){
  if(input.valueAsNumber>item.qty)item.done=false;
  item.qty=input.valueAsNumber;
 }else{
  input.value=item.qty;
  feedback('담을 수 있는 수량은 1~'+packLimit(item)+'개예요. 보유 수량은 창고에서 수정해 주세요.');
  return;
 }
 save();
 drawField();
});
root.addEventListener('submit',event=>{
 event.preventDefault();
 const form=new FormData(event.target);
 if(event.target.id==='gearForm'){
  saveGear(form);
  return;
 }else{
  const place=form.get('place').trim(),date=form.get('date');
  if(!place||!date)return;
  if(formMode==='edit'){
   Object.assign(current(),{place,date});
  }else{
   const items=copyFrom?copyFrom.items.map(item=>({...item,id:uid(),done:false})):[];
   if(pending)items.push({...pending,gearId:pending.id,id:uid(),qty:1,done:false});
   const trip={id:uid(),place,date,items};
   data.trips.push(trip);
   data.active=trip.id;
   query='';
   category='';
   registering=false;
  }
  page='pack';
  editing=false;
  onlyMissing=false;
 }
 clearForm();
 save();
 drawField();
 window.scrollTo(0,0);
});
function mode(field){document.body.classList.toggle('fieldMode',field);el('field').hidden=!field;el('returnField').style.display=field?'none':'block';el('returnField').hidden=field;if(field)drawField();window.scrollTo(0,0)}
el('legacyOpen').innerHTML=icon('weight')+'<span>무게 시뮬레이터</span>';
el('startTrip').innerHTML=icon('plus')+'새 여행';
el('legacyOpen').onclick=()=>{clearForm();mode(false);find()};
el('returnField').onclick=()=>{el('backToSearch').hidden=true;mode(true)};
mode(true);
})();
