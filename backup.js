'use strict';
const $=id=>document.getElementById(id);
const key='ridgelist.v1';
const describe=b=>'장비창고 '+b.gear.length+'종 · 여행 '+b.trips.length+'건';
const empty=b=>!b.gear.length&&!b.trips.length;
const missing='기록을 찾지 못했어요. 장비를 등록한 브라우저나 홈 화면 앱에서 내배낭을 열고, 히스토리 아래 ‘장비·여행 기록 백업’을 눌러 주세요.';
function show(){
 const raw=localStorage.getItem(key);
 const saved=raw?JSON.parse(raw):null;
 const book=saved?.fieldBook;
 if(!book||empty(book)){
  $('counts').textContent='저장된 장비나 여행이 없어요';
  $('notice').textContent=missing;
  return;
 }
 $('counts').textContent=describe(book);
 $('trips').hidden=!book.trips.length;
 for(const t of [...book.trips].reverse()){
  const li=document.createElement('li');
  li.textContent=[t.place,t.date,t.items.length+'종'].filter(Boolean).join(' · ');
  $('trips').append(li);
 }
 $('download').hidden=false;
 $('download').onclick=()=>{
  if(localStorage.getItem(key)!==raw){location.reload();return}
  const url=URL.createObjectURL(new Blob([JSON.stringify({format:'naebaenang-v1',exportedAt:new Date().toISOString(),fieldBook:book,mine:saved.mine||[]},null,2)],{type:'application/json'}));
  const link=document.createElement('a');
  link.href=url;
  link.download='naebaenang-'+book.gear.length+'gear-'+book.trips.length+'trips.json';
  document.body.append(link);
  link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
 };
}
try{show()}catch{
 $('download').hidden=true;
 $('notice').textContent='저장 기록을 읽을 수 없어요. 원본을 지우지 말고 앱의 저장 공간 접근 상태를 확인해 주세요.';
}
