'use strict';
// Only allow the fields used by the packing app. Never import scripts or product URLs.
function readBackup(text){
 const obj=JSON.parse(text);
 const b=obj.fieldBook;
 const requireOk=ok=>{if(!ok)throw Error('invalid')};
 requireOk(obj.format==='naebaenang-v1'&&Array.isArray(b.gear)&&Array.isArray(b.trips)&&!empty(b));
 function str(s){requireOk(typeof s==='string');return s}
 function id(s){requireOk(/^[a-zA-Z0-9_-]+$/.test(str(s)));return s}
 function count(n){requireOk(Number.isSafeInteger(n)&&n>=1);return n}
 function product(p){
  requireOk(p.w==null||Number.isFinite(p.w)&&p.w>=0);
  return {name:str(p.name),cat:str(p.cat||'기타'),w:p.w??null,c:[1,2].includes(p.c)?p.c:0};
 }
 function unique(rows){
  requireOk(new Set(rows.map(r=>r.id)).size===rows.length);
  return rows;
 }
 const gear=unique(b.gear.map(g=>({...product(g),id:id(g.id),owned:count(g.owned)})));
 const trips=unique(b.trips.map(t=>({id:id(t.id),place:str(t.place),date:str(t.date),items:unique(t.items.map(i=>({
  ...product(i),id:id(i.id),gearId:id(i.gearId),done:i.done===true,qty:count(i.qty)
 })))})));
 const mine=(obj.mine||[]).map(p=>({...product(p),mine:true,...(p.gearId?{gearId:id(p.gearId)}:{})}));
 const sortBy={};
 for(const k of ['gear','pack'])if(['name','type','heavy','light','original'].includes(b.sortBy?.[k]))sortBy[k]=b.sortBy[k];
 return {mine,fieldBook:{gear,trips,sortBy,active:trips.some(t=>t.id===b.active)?b.active:null,initialized:true,quantityVersion:1,searchIndexed:true}};
}
function restore(){
 const section=document.createElement('section');
 section.innerHTML='<h2>새 기기에 불러오기</h2><p>본인이 저장한 내배낭 JSON 파일만 선택하세요. 기존 장비나 여행이 있으면 덮어쓰지 않습니다.</p><input type="file" id="file" aria-label="백업 JSON 선택" accept=".json,application/json"><p id="preview"></p><p id="error" role="alert"></p><button hidden id="apply">이 기기에 불러오기</button>';
 $('restore').append(section);
 const file=$('file'),apply=$('apply');
 file.onchange=async()=>{
  apply.hidden=true;
  $('error').textContent=$('preview').textContent='';
  const f=file.files[0];if(!f)return;
  try{
   const result=readBackup(await f.text());
   if(file.files[0]!==f)return;
   const b=result.fieldBook;
   $('preview').textContent=describe(b)+' — '+b.trips.map(t=>t.place).join(', ');
   apply.hidden=false;
   apply.onclick=()=>{
    try{
     const old=JSON.parse(localStorage.getItem(key)||'{}');
     if((old.fieldBook&&!empty(old.fieldBook))||old.mine?.length||old.rows?.length||old.other?.length||old.trips?.length){
      $('error').textContent='기존 기록이 있어 불러오지 않았어요. 비어 있는 새 사이트에서 시도하세요.';return;
     }
     localStorage.setItem(key,JSON.stringify({en:false,oz:false,dream:true,rows:[],other:[],trips:[],...old,...result}));
     location.replace('./');
    }catch{$('error').textContent='저장 공간과 브라우저 설정을 확인해 주세요.'}
   };
  }catch{$('error').textContent='올바른 내배낭 백업 파일인지 확인해 주세요.'}
 };
}
restore();
