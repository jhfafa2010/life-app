/* 쉬운 민화투 — 캐주얼 버전
   정식 족보 대신 "같은 달 맞추기"만 사용합니다.
   점수: 광 30, 동물 20, 띠 10, 피 5 (쉬운 점수)
   출처: 화투 48장·12개월 구성은 공개 규칙 정리 참고
   https://www.therulebook.com/card-games/go-stop/ , https://gostop.yeeqia.com/en/rules/
*/
const APP_ID = 'minhwatu';
const KEY = (n) => APP_ID + ':' + n;
const MONTHS = [
  {n:1,name:'소나무',emoji:'🌲',color:'#166534'},
  {n:2,name:'매화',emoji:'🌸',color:'#9d174d'},
  {n:3,name:'벚꽃',emoji:'🌸',color:'#be185d'},
  {n:4,name:'등나무',emoji:'💜',color:'#6d28d9'},
  {n:5,name:'창포',emoji:'🌿',color:'#15803d'},
  {n:6,name:'모란',emoji:'🌺',color:'#c2410c'},
  {n:7,name:'싸리',emoji:'🌾',color:'#854d0e'},
  {n:8,name:'억새 · 달',emoji:'🌕',color:'#92400e'},
  {n:9,name:'국화',emoji:'🌼',color:'#a16207'},
  {n:10,name:'단풍',emoji:'🍁',color:'#b91c1c'},
  {n:11,name:'오동',emoji:'🌳',color:'#365314'},
  {n:12,name:'비',emoji:'🌧️',color:'#1d4ed8'},
];
// 각 달 4장: [광/동물, 띠, 피, 피] — 11·12월은 쌍피 포함, 8월은 광·동물·피·피
const TYPES = {
  1:['gwang','tti','pi','pi'], 2:['yeol','tti','pi','pi'], 3:['gwang','tti','pi','pi'],
  4:['yeol','tti','pi','pi'], 5:['yeol','tti','pi','pi'], 6:['yeol','tti','pi','pi'],
  7:['yeol','tti','pi','pi'], 8:['gwang','yeol','pi','pi'], 9:['yeol','tti','pi','pi'],
  10:['yeol','tti','pi','pi'], 11:['gwang','pi','pi','pi'], 12:['gwang','yeol','tti','pi'],
};
const TYPE_KO = {gwang:'광', yeol:'동물', tti:'띠', pi:'피'};
const TYPE_EMOJI = {gwang:'🌞', yeol:'🐦', tti:'🎀', pi:'🍂'};
const POINTS = {gwang:30, yeol:20, tti:10, pi:5};

const $ = (id) => document.getElementById(id);
const els = {status:$('status'), hint:$('hint'), myHand:$('myHand'), comHand:$('comHand'),
  floor:$('floor'), myScore:$('myScore'), comScore:$('comScore'), myCount:$('myCount'),
  comCount:$('comCount'), drawCount:$('drawCount'), roundInfo:$('roundInfo'),
  floorCount:$('floorCount'), drawn:$('drawnCard'), drawBtn:$('drawPileBtn'),
  placeBtn:$('placeBtn'), myTaken:$('myTaken'), myTakenSummary:$('myTakenSummary'),
  records:$('recordsText')};

let state = null;
let settings = load('settings', {size:0, contrast:false, sound:false});
let records = load('records', {played:0, won:0, best:0});

function save(name, value){ try{ localStorage.setItem(KEY(name), JSON.stringify(value)); return true; }catch(e){ alert('저장 공간이 부족하거나 저장이 차단되었습니다. 백업을 내려받아 주세요.'); return false; } }
function load(name, fallback){ try{ const v = localStorage.getItem(KEY(name)); return v ? JSON.parse(v) : fallback; }catch(e){ return fallback; } }
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();

function speak(text){
  if(!settings.sound || !('speechSynthesis' in window)) return;
  try{ speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang='ko-KR'; u.rate=0.9; speechSynthesis.speak(u); }catch(e){}
}
function setStatus(text, hintText){
  els.status.textContent = text;
  els.hint.textContent = hintText || '';
  speak(text);
}
function buildDeck(){
  const d=[];
  for(let m=1;m<=12;m++) TYPES[m].forEach((t,i)=> d.push({id:m+'-'+t+'-'+i, month:m, type:t}));
  for(let i=d.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [d[i],d[j]]=[d[j],d[i]]; }
  return d;
}
function scoreOf(cards){ return cards.reduce((s,c)=> s + POINTS[c.type], 0); }
function countBy(cards){ const c={gwang:0,yeol:0,tti:0,pi:0}; cards.forEach(x=>c[x.type]++); return c; }

function newGame(){
  const deck = buildDeck();
  state = { deck, myHand: deck.splice(0,7), comHand: deck.splice(0,7), floor: deck.splice(0,6),
    myTaken:[], comTaken:[], phase:'play', selected:null, drawn:null, busy:false };
  els.drawn.innerHTML=''; els.placeBtn.hidden=true; els.drawBtn.disabled=true;
  render(); updateRecordsText();
  setStatus('당신 차례입니다.', '내 패에서 카드 한 장을 누르세요. 바닥에 같은 달이 있으면 빛납니다.');
}

function cardEl(card, opts){
  const m = MONTHS[card.month-1];
  const b = document.createElement('button');
  b.className = 'card type-' + card.type;
  b.type='button';
  b.dataset.id = card.id;
  b.setAttribute('aria-label', m.n+'월 '+m.name+' '+TYPE_KO[card.type]+' '+POINTS[card.type]+'점');
  const num=document.createElement('span'); num.className='month-num'; num.textContent=m.n+'월'; num.style.color=m.color;
  const fl=document.createElement('span'); fl.className='flower'; fl.textContent=m.emoji;
  const nm=document.createElement('span'); nm.className='flower-name'; nm.textContent=m.name;
  const tp=document.createElement('span'); tp.className='type'; tp.textContent=TYPE_EMOJI[card.type]+' '+TYPE_KO[card.type]+' '+POINTS[card.type]+'점';
  b.append(num, fl, nm, tp);
  if(opts && opts.onClick) b.addEventListener('click', ()=>opts.onClick(card, b));
  if(opts && opts.disabled) b.disabled=true;
  return b;
}
function backEl(){
  const b=document.createElement('div'); b.className='card back';
  const s=document.createElement('span'); s.className='flower'; s.textContent='🌸';
  const t=document.createElement('span'); t.textContent='화투'; t.style.fontWeight='900'; t.style.fontSize='1.1rem';
  b.append(s,t); return b;
}
function render(){
  if(!state) return;
  // 내 패
  els.myHand.innerHTML='';
  state.myHand.forEach(c=>{
    const el=cardEl(c,{onClick:()=>onMyCard(c)});
    if(state.selected && state.selected.id===c.id) el.classList.add('selected');
    els.myHand.appendChild(el);
  });
  // 컴퓨터 패 (뒷면)
  els.comHand.innerHTML='';
  state.comHand.forEach(()=> els.comHand.appendChild(backEl()));
  // 바닥
  els.floor.innerHTML='';
  state.floor.forEach(c=>{
    const isMatch = state.selected && c.month===state.selected.month && state.phase==='play';
    const isDrawMatch = state.drawn && c.month===state.drawn.month && state.phase==='draw';
    const el=cardEl(c,{onClick:()=>onFloorCard(c)});
    if(isMatch || isDrawMatch) el.classList.add('match');
    els.floor.appendChild(el);
  });
  els.floorCount.textContent = '(바닥 '+state.floor.length+'장)';
  els.myScore.textContent = scoreOf(state.myTaken)+'점';
  els.comScore.textContent = scoreOf(state.comTaken)+'점';
  els.myCount.textContent = '딴 카드 '+state.myTaken.length+'장';
  els.comCount.textContent = '딴 카드 '+state.comTaken.length+'장';
  els.drawCount.textContent = state.deck.length+'장';
  els.roundInfo.textContent = '내 패 '+state.myHand.length+'장 · 컴퓨터 패 '+state.comHand.length+'장';
  // 딴 카드 요약
  const c=countBy(state.myTaken);
  els.myTaken.innerHTML='';
  [['gwang','광'],['yeol','동물'],['tti','띠'],['pi','피']].forEach(([k,label])=>{
    if(c[k]){ const s=document.createElement('span'); s.className='mini'; s.textContent=TYPE_EMOJI[k]+' '+label+' '+c[k]+'장'; els.myTaken.appendChild(s); }
  });
  els.myTakenSummary.textContent = state.myTaken.length ? '지금까지 딴 카드: '+state.myTaken.length+'장, '+scoreOf(state.myTaken)+'점' : '아직 딴 카드가 없습니다. 같은 달을 맞추면 여기에 쌓입니다.';
}

function onMyCard(card){
  if(!state || state.busy || state.phase!=='play') return;
  state.selected = (state.selected && state.selected.id===card.id) ? null : card;
  const matches = state.floor.filter(f=>f.month===card.month);
  render();
  if(!state.selected){ setStatus('당신 차례입니다.', '내 패에서 카드 한 장을 누르세요.'); return; }
  if(matches.length){
    setStatus(MONTHS[card.month-1].n+'월 카드를 골랐습니다.', '바닥에서 빛나는 '+MONTHS[card.month-1].n+'월 카드를 누르면 두 장을 가져옵니다.');
    els.placeBtn.hidden=true;
  } else {
    setStatus(MONTHS[card.month-1].n+'월 카드를 골랐습니다.', '바닥에 같은 달이 없습니다. “바닥에 놓기”를 누르세요.');
    els.placeBtn.hidden=false;
  }
}
function onFloorCard(card){
  if(!state || state.busy) return;
  if(state.phase==='play' && state.selected && card.month===state.selected.month){
    takeCards(state, 'my', state.selected, card);
    state.selected=null; els.placeBtn.hidden=true;
    state.phase='draw'; els.drawBtn.disabled=false;
    render();
    setStatus('잘했어요! 두 장을 가져왔습니다.', '이제 “패 뒤집기”를 누르세요.');
    return;
  }
  if(state.phase==='draw' && state.drawn && card.month===state.drawn.month){
    takeCards(state, 'my', state.drawn, card);
    state.drawn=null; els.drawn.innerHTML=''; els.drawBtn.disabled=true;
    render(); endOrComputer();
  }
}
function takeCards(st, who, a, b){
  st.floor = st.floor.filter(x=> x.id!==a.id && x.id!==b.id);
  if(who==='my'){ st.myHand = st.myHand.filter(x=>x.id!==a.id); st.myTaken.push(a,b); }
  else { st.comHand = st.comHand.filter(x=>x.id!==a.id); st.comTaken.push(a,b); }
  // 손패에 없던 뒤집은 카드(a가 drawn인 경우)도 처리: myHand 필터는 해당 없음
}
function placeSelected(){
  if(!state || state.phase!=='play' || !state.selected) return;
  const c=state.selected;
  state.myHand = state.myHand.filter(x=>x.id!==c.id);
  state.floor.push(c); state.selected=null; els.placeBtn.hidden=true;
  state.phase='draw'; els.drawBtn.disabled=false;
  render(); setStatus('바닥에 놓았습니다.', '이제 “패 뒤집기”를 누르세요.');
}
function drawCard(){
  if(!state || state.phase!=='draw' || state.busy) return;
  if(!state.deck.length){ setStatus('뒤집을 패가 없습니다.', ''); endOrComputer(); return; }
  const d = state.deck.shift();
  state.drawn=d;
  els.drawn.innerHTML=''; els.drawn.appendChild(cardEl(d,{disabled:true}));
  els.drawBtn.disabled=true;
  const matches = state.floor.filter(f=>f.month===d.month);
  render();
  // render()가 drawn 표시를 지우지 않으므로 유지됨 (drawn은 별도 영역)
  if(matches.length){
    setStatus(MONTHS[d.month-1].n+'월 카드가 나왔습니다!', '바닥에서 빛나는 '+MONTHS[d.month-1].n+'월 카드를 누르면 가져옵니다.');
  } else {
    setStatus(MONTHS[d.month-1].n+'월 카드가 나왔습니다.', '같은 달이 없습니다. “바닥에 놓기”를 눌러 이 카드를 바닥에 놓으세요.');
    els.placeBtn.hidden=false;
    // placeBtn은 뒤집은 카드용으로 재사용: 클릭 시 placeDrawn 동작
    els.placeBtn.onclick = placeDrawn;
  }
}
function placeDrawn(){
  if(!state || !state.drawn) return;
  state.floor.push(state.drawn); state.drawn=null;
  els.drawn.innerHTML=''; els.placeBtn.hidden=true; els.placeBtn.onclick=placeSelected;
  render(); endOrComputer();
}
function endOrComputer(){
  if(!state) return;
  if(!state.myHand.length && !state.comHand.length){ endGame(); return; }
  if(!state.comHand.length){ endGame(); return; }
  state.phase='com'; state.busy=true;
  render();
  setStatus('컴퓨터 차례입니다.', '잠시만 기다려 주세요.');
  setTimeout(computerTurn, 1100);
}
function computerTurn(){
  if(!state) return;
  // 1) 손패에서 바닥과 맞는 카드 중 점수가 가장 큰 것
  let best=null, bestFloor=null, bestScore=-1;
  state.comHand.forEach(h=>{
    state.floor.forEach(f=>{
      if(f.month===h.month){ const s=POINTS[h.type]+POINTS[f.type]; if(s>bestScore){bestScore=s;best=h;bestFloor=f;} }
    });
  });
  if(best){
    takeCards(state,'com',best,bestFloor);
    setStatus('컴퓨터가 '+MONTHS[best.month-1].n+'월 카드를 가져갔습니다.', '다음은 당신 차례입니다.');
  } else {
    // 맞는 게 없으면 점수가 가장 낮은 카드(광은 아끼기)를 바닥에
    const sorted=[...state.comHand].sort((a,b)=>POINTS[a.type]-POINTS[b.type]);
    const c=sorted[0];
    state.comHand=state.comHand.filter(x=>x.id!==c.id); state.floor.push(c);
    setStatus('컴퓨터가 카드를 바닥에 놓았습니다.', '다음은 당신 차례입니다.');
  }
  // 2) 뒤집기
  if(state.deck.length){
    const d=state.deck.shift();
    const m=state.floor.find(f=>f.month===d.month);
    if(m){ state.floor=state.floor.filter(x=>x.id!==m.id); state.comTaken.push(d,m); }
    else state.floor.push(d);
  }
  state.busy=false; state.phase='play'; state.selected=null;
  render();
  if(!state.myHand.length && !state.comHand.length){ endGame(); return; }
  if(!state.myHand.length){ endGame(); return; }
  setStatus('당신 차례입니다.', '내 패에서 카드 한 장을 누르세요.');
}
function endGame(){
  if(!state) return;
  state.phase='over';
  const my=scoreOf(state.myTaken), com=scoreOf(state.comTaken);
  records.played++; if(my>com) records.won++; if(my>records.best) records.best=my;
  save('records', records); updateRecordsText();
  const title = my>com ? '🎉 이겼습니다!' : my<com ? '컴퓨터가 이겼습니다' : '🤝 비겼습니다!';
  const text = '나 '+my+'점 · 컴퓨터 '+com+'점 — 딴 카드 나 '+state.myTaken.length+'장, 컴퓨터 '+state.comTaken.length+'장';
  $('endTitle').textContent=title; $('endText').textContent=text;
  $('endDialog').showModal();
  setStatus(title, text);
}
function updateRecordsText(){
  els.records.textContent = records.played
    ? '지금까지 '+records.played+'판 · 이긴 판 '+records.won+'판 · 최고 점수 '+records.best+'점'
    : '아직 기록이 없습니다.';
}
function applySettings(){
  document.body.classList.toggle('font-huge', settings.size===1);
  document.body.classList.toggle('font-largest', settings.size===2);
  document.body.classList.toggle('high-contrast', settings.contrast);
  $('sizeBtn').textContent = '🔎 글자: ' + ['보통','크게','아주 크게'][settings.size];
  $('contrastBtn').setAttribute('aria-pressed', String(settings.contrast));
  $('soundBtn').textContent = '🔊 소리 안내: ' + (settings.sound ? '켬' : '끔');
  $('soundBtn').setAttribute('aria-pressed', String(settings.sound));
  save('settings', settings);
}
function exportBackup(){
  const data={};
  for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if(k && k.startsWith(APP_ID+':')) data[k]=localStorage.getItem(k); }
  const blob=new Blob([JSON.stringify({app:APP_ID, savedAt:new Date().toISOString(), data})],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob);
  a.download=APP_ID+'-backup-'+new Date().toISOString().slice(0,10)+'.json'; a.click(); URL.revokeObjectURL(a.href);
}
function importBackup(file){
  const r=new FileReader();
  r.onload=()=>{ try{
    const obj=JSON.parse(r.result);
    if(obj.app!==APP_ID) return alert('다른 앱의 백업 파일입니다.');
    Object.entries(obj.data).forEach(([k,v])=>{ if(k.startsWith(APP_ID+':')) localStorage.setItem(k,v); });
    location.reload();
  }catch(e){ alert('백업 파일을 읽을 수 없습니다.'); } };
  r.readAsText(file);
}

// 설치 버튼 (PWA)
let deferredInstallPrompt=null;
const installBtn=$('installBtn');
window.addEventListener('beforeinstallprompt',(e)=>{ e.preventDefault(); deferredInstallPrompt=e; installBtn.hidden=false; });
installBtn.addEventListener('click', async ()=>{
  if(!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt=null; installBtn.hidden=true;
});
window.addEventListener('appinstalled', ()=>{ installBtn.hidden=true; });
if(window.matchMedia('(display-mode: standalone)').matches) installBtn.hidden=true;

// 이벤트 연결
$('newGameBtn').addEventListener('click', newGame);
$('howBtn').addEventListener('click', ()=>$('howDialog').showModal());
$('closeHowBtn').addEventListener('click', ()=>$('howDialog').close());
$('againBtn').addEventListener('click', ()=>{ $('endDialog').close(); newGame(); });
$('closeEndBtn').addEventListener('click', ()=>$('endDialog').close());
$('drawPileBtn').addEventListener('click', drawCard);
$('placeBtn').addEventListener('click', ()=>{ if(state && state.phase==='play') placeSelected(); });
$('sizeBtn').addEventListener('click', ()=>{ settings.size=(settings.size+1)%3; applySettings(); });
$('contrastBtn').addEventListener('click', ()=>{ settings.contrast=!settings.contrast; applySettings(); });
$('soundBtn').addEventListener('click', ()=>{ settings.sound=!settings.sound; applySettings(); if(settings.sound) speak('소리 안내를 켰습니다.'); });
$('exportBtn').addEventListener('click', exportBackup);
$('importFile').addEventListener('change', (e)=>{ if(e.target.files[0]) importBackup(e.target.files[0]); });

applySettings(); updateRecordsText(); newGame();
