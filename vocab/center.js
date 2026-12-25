const path=location.pathname,admin=/\/manage\/center\/?$/.test(path),family=/\/family\/?$/.test(path),$=id=>document.getElementById(id),root=$('root')
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const when=t=>new Date(t).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}),note=m=>$('notice').textContent=m
let d,tab=0,seen='',busy=false
async function api(op='',args={}){
 const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,...args})})
 if((r.status===401||!r.ok)&&family)login()
 if(r.redirected){location.href='/vocab/';throw Error('로그인이 필요합니다.')}
 let v
 try{v=await r.json()}catch{throw Error('알림장 서버에 연결할 수 없습니다. 잠시 후 다시 시도하거나 원장님께 문의해 주세요.')}
 if(!r.ok)throw Error(v.error||'잠시 후 다시 시도하세요.')
 return v
}
window.onunhandledrejection=e=>note(e.reason.message||'연결을 확인하세요.')
function login(){
 d=null
 root.innerHTML='<section><h2>학부모 로그인</h2><p>원장님이 개별 발급한 자녀별 16자리 코드를 입력하세요. 학생 비밀번호와 다릅니다.</p><form><input id=code placeholder="학부모 전용 코드" required autocomplete=off> <button class=primary>알림장 열기</button></form></section>'
 root.querySelector('form').onsubmit=async e=>{e.preventDefault();await api('login',{code:$('code').value});note('');load()}
}
async function load(){
 const old=d?.items?.[0]?.id
 d=await api();admin?panel(tab):inbox();if(!admin){
 inspectPush()
 if(old!==undefined&&d.items[0]&&!d.items[0].seen&&old!==d.items[0].id)note('새 알림이 도착했습니다. 아래 알림을 확인하세요.')
 }
}
$('title').textContent=admin?'무료 발송센터':family?'학부모 알림장':'내 알림함'
function inbox(){
 const unread=d.items.filter(m=>!m.seen).length
 root.innerHTML=`<section><h2>${esc(d.person.name)} · ${esc(d.person.grp)}</h2><div class=row><button onclick="load()">새로고침</button><button id=activate class=primary onclick="push(true)">이 기기 푸시 켜기</button><button id=trial onclick="push(2)">이 기기로 테스트</button><button id=disable onclick="push(false)">푸시 끄기</button>${family?'<button onclick="logout()">로그아웃</button>':'<a href="/vocab/learn">학습하기</a>'}</div><p id=health role=status>등록 상태 확인 중…</p><p>휴대폰 브라우저 메뉴에서 홈 화면에 추가하세요. 아이폰은 홈 화면에서 실행한 뒤 알림을 허용하세요. 한 브라우저에는 마지막으로 등록한 계정의 푸시가 연결됩니다.</p><details><summary>현재 과제 · ${d.tasks.length}개</summary>${d.tasks.map(t=>'<div class=line>'+esc(t.title)+' · '+esc(t.due)+'<br>'+ (t.best<0?'미응시':t.best+'점 '+(t.best>=t.goal?'통과':'재시험'))+' / 목표 '+t.goal+'점</div>').join('')}</details></section><h2>받은 알림 · 미확인 ${unread}건</h2>`+d.items.map(m=>`<article><small>${when(m.at)} · ${m.seen?'확인함':'새 알림'}</small>\n${esc(m.body)}${m.seen?'':'<br><button class=primary onclick="readMail('+m.id+')">확인했어요</button>'}</article>`).join('')+(d.items.length?'':'<section>아직 받은 알림이 없습니다.</section>')
}
async function readMail(mid){await api('read',{mid});load()}
async function logout(){await api('logout');location.href='/vocab/'}
let changing=false
const blocked='알림이 차단되어 있습니다. 주소창의 사이트 설정에서 알림을 허용하고 휴대폰 설정 → 앱 → 브라우저 → 알림도 확인하세요.'
const unsupported='카카오톡 등 앱 안에서 열었다면 외부 브라우저로 여세요. 갤럭시는 Chrome, 아이폰은 Safari에서 홈 화면 추가 후 아이콘으로 실행하세요.'
const limit=p=>Promise.race([p,new Promise((_,fail)=>setTimeout(()=>fail(Error('응답이 지연됩니다. 연결을 확인하고 다시 시도하세요.')),15000))])
async function inspectPush(){
 const h=$('health')
 if(!h)return
 $('trial').disabled=$('disable').disabled=true
 try{
 if(!window.PushManager||!navigator.serviceWorker||!window.Notification){h.textContent=unsupported;return}
 if(Notification.permission==='denied'){h.textContent=blocked;return}
 const reg=await limit(navigator.serviceWorker.getRegistration('/vocab/'))
 const sub=reg&&await limit(reg.pushManager.getSubscription())
 const state=sub?await limit(api('probe',{endpoint:sub.endpoint})):{}
 const ready=state.registered&&Notification.permission==='granted'
 h.textContent=ready?'✅ 이 계정에 등록됨 · 테스트 버튼으로 실제 수신을 확인하세요.':state.other?'다른 계정에 연결된 브라우저입니다. 이 계정으로 전환하려면 푸시 켜기를 누르세요.':'이 계정에 미등록 · 이 기기 푸시 켜기를 눌러 주세요.'
 $('trial').disabled=!ready;$('disable').disabled=!state.registered
 $('activate').textContent=ready?'푸시 등록 새로고침':'이 기기 푸시 켜기'
 }catch(e){h.textContent='상태 확인 실패 · '+e.message}
}
async function push(on){
 if(changing)return
 changing=true
 let step='기기 권한'
 try{
 if(!window.PushManager||!navigator.serviceWorker||!window.Notification)return note(unsupported)
 if(on&&Notification.permission!=='granted'&&await Notification.requestPermission()!=='granted')return note(Notification.permission==='denied'?blocked:'권한 요청에서 허용을 선택하세요.')
 step='브라우저 알림 준비';note(step+' 중…')
 await limit(navigator.serviceWorker.register('/vocab/remind-sw.js'))
 const reg=await limit(navigator.serviceWorker.ready)
 let sub=await limit(reg.pushManager.getSubscription())
 if(on===2){
 if(!sub)return note('푸시를 다시 켜 주세요.')
 step='테스트 발송'
 const r=await limit(api('test',{endpoint:sub.endpoint,keys:sub.toJSON().keys}))
 if(!r.accepted){
 try{await reg.showNotification('김성준영어학원',{body:'기기 자체 테스트입니다. 서버 푸시는 실패했습니다.',data:path})}catch{}
 return note('서버 푸시 실패 ('+r.code+') · '+([404,410].includes(r.code)?'등록이 만료됐습니다. 푸시 켜기를 다시 누르세요.':'기기 설정은 유지하세요. 오류 코드를 원장님께 알려 주세요.'))
 }
 return note('푸시 서비스가 테스트 요청을 접수했습니다. 휴대폰 알림창에 새 알림이 표시되는지 확인하세요.')
 }
 if(on){
 step='푸시 구독'
 const {key}=await limit(api('vapid'))
 const bytes=Uint8Array.from(atob(key.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
 if(sub&&sub.options?.applicationServerKey&&bytes.some((v,i)=>new Uint8Array(sub.options.applicationServerKey)[i]!==v)){await sub.unsubscribe();sub=null}
 if(!sub)sub=await limit(reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes}))
 step='계정 연결'
 const endpoint=sub.endpoint,info=await limit(api('probe',{endpoint}))
 if(info.other&&!confirm('이 브라우저에서 이전 계정의 알림 수신이 중단됩니다. 현재 계정으로 전환할까요?'))return note('기존 연결을 유지했습니다.')
 await limit(api('on',{endpoint,keys:sub.toJSON().keys,switchAccount:info.other}))
 try{await (await caches.open('role')).put('/role',new Response(path))}catch{}
 }else if(sub){await limit(api('off',{endpoint:sub.endpoint}));await sub.unsubscribe()}
 note(on?'등록을 저장했습니다. 이 기기로 테스트를 눌러 주세요.':'기기 푸시를 껐습니다.')
 }catch(e){note(step+' 실패 · '+e.message+' '+unsupported)}
 finally{changing=false;await inspectPush()}
}
const fields={branch:'지점',school:'학교',grade:'학년',grp:'반'}
function panel(i){
 tab=i
 root.innerHTML='<nav class=row>'+['알림 작성','학부모 연결','자동 안내','발송 내역'].map((x,j)=>'<button class="'+(i===j?'on':'')+'" onclick="tab='+j+';load()">'+x+'</button>').join('')+'</nav><div id=work></div><p>사이트 알림함 전용 · 발송료 0원 · 카카오톡과 문자 발송 없음<br>예약 글은 지정 시각부터 열립니다. 자동 안내는 이 창 또는 수신자 알림함이 열릴 때 생성됩니다. 예약·자동 푸시는 이 창을 열어 두세요. <span id=beat></span></p>'
 ;[compose,accounts,settings,historyList][i]()
}
function filters(){
 return '<div class=row id=filters>'+Object.entries(fields).map(([k,v])=>'<select aria-label="'+v+'" id="'+k+'"><option value="">전체 '+v+'</option>'+[...new Set(d.people.map(p=>p[k]).filter(Boolean))].sort().map(x=>'<option>'+esc(x)+'</option>').join('')+'</select>').join('')+'<input id=q placeholder="학생 이름 검색" aria-label="학생 이름"></div>'
}
function group(){return d.people.filter(p=>Object.keys(fields).every(k=>!$(k).value||p[k]===$(k).value)&&p.name.includes($('q').value.trim()))}
function label(p){return esc([p.name,p.grp,p.branch,p.school,p.grade].filter(Boolean).join(' · '))+' · 학생 푸시 '+(p.registered?p.registered+'대':'미등록')}
function accounts(){
 $('work').innerHTML='<section><h2>자녀별 학부모 코드</h2><p>학생별로 발급한 코드를 보호자에게만 전달하세요. 재발급하거나 해제하면 기존 코드와 보호자 로그인이 만료됩니다. 지점·학교·학년은 분류에서 입력하세요.</p>'+filters()+'<div id=people></div></section>'
 function draw(){$('people').innerHTML=group().map(p=>`<div class=line>${label(p)} <b>${p.linked?'발급됨':'미연결'}</b><div class=row><button onclick="profile(${p.id})">분류</button><button onclick="issue(${p.id},true)">${p.linked?'코드 재발급':'코드 발급'}</button>${p.linked?'<button onclick="issue('+p.id+',false)">해제</button>':''}</div></div>`).join('')||'해당 학생 없음'}
 $('filters').oninput=draw;draw()
}
function modal(html){
 const el=document.createElement('dialog');el.innerHTML=html+' <button id=closeModal>닫기</button>';document.body.append(el);el.onclose=()=>el.remove();$('closeModal').onclick=()=>el.close();el.showModal();return el
}
async function issue(id,on){
 const p=d.people.find(x=>x.id===id)
 if(!confirm(p.name+' 학생의 학부모 연결을 '+(on?'새로 발급':'해제')+'할까요? 기존 코드는 만료됩니다.'))return
 const {code}=await api(on?'code':'off',{id})
 if(on){
 const s='김성준영어학원 학부모 알림장\n'+location.origin+'/vocab/family/\n전용 코드 '+code.match(/.{4}/g).join('-')+'\n타인에게 공유하지 마세요.'
 modal('<h2>'+esc(p.name)+' · 한 번만 표시됩니다</h2><textarea readonly rows=6>'+esc(s)+'</textarea><button id=copy>안내문 복사</button>')
 $('copy').onclick=async()=>{await navigator.clipboard.writeText(s);$('copy').textContent='복사 완료'}
 }
 load()
}
function profile(id){
 const p=d.people.find(x=>x.id===id),keys=['branch','school','grade']
 const el=modal('<h2>'+esc(p.name)+'</h2>'+keys.map(k=>'<label>'+fields[k]+'<input maxlength=40 id=f'+k+' value="'+esc(p[k])+'"></label>').join('')+'<button id=save>저장</button>')
 $('save').onclick=async()=>{await api('profile',{id,...Object.fromEntries(keys.map(k=>[k,$('f'+k).value]))});el.close();load()}
}
function compose(){
 $('work').innerHTML=`<section><h2>1. 받을 사람</h2>${filters()}<div class=row><select id=to><option value=student>학생</option><option value=parent>학부모</option><option value=both>학생과 학부모</option></select><select id=type><option>전체</option><option>미완료</option><option>미응시</option><option>재시험</option><option>기한 지남</option></select><button onclick="checkAll(true)">전체 선택</button><button onclick="checkAll(false)">선택 해제</button></div><div id=people class=list></div><b id=sum></b></section><section><h2>2. 안내 내용</h2><label><input type=checkbox id=letters> 오늘 저장한 학부모 알림장 개별 발송</label><p id=hint>학생 관리에서 저장한 오늘의 수업 내용과 개별 코멘트를 자녀별로 전송합니다. 저장된 글이 없는 학생은 제외됩니다.</p><div id=custom><div class=row><button onclick="fill(0)">과제 독려</button><button onclick="fill(1)">시험 결과</button><button onclick="fill(2)">휴강 공지</button></div><textarea id=body maxlength=3000 rows=6 placeholder="공지 내용을 입력하세요. {이름}은 학생별로 바뀝니다."></textarea><small>{이름} · {미완료} · {시험결과} 사용 가능. 예약 시 현재 결과가 고정됩니다.</small></div><label>예약 시각 (한국 시간 · 비우면 즉시) <input type=datetime-local id=at></label><button class=primary id=send>대상 확인 후 발송</button></section>`
 $('filters').oninput=$('to').onchange=$('type').onchange=draw
 $('letters').onchange=()=>{$('to').disabled=$('letters').checked;if($('letters').checked)$('to').value='parent';$('hint').hidden=!$('letters').checked;$('custom').hidden=$('letters').checked;draw()}
 $('hint').hidden=true;$('send').onclick=send;$('people').onchange=count;draw()
}
function fill(i){$('body').value=['{이름} 학생, 남은 과제를 확인해 주세요.\n{미완료}','{이름} 학생의 단어시험 결과입니다.\n{시험결과}','[김성준영어학원] 휴강 안내\n휴강일 및 보강 일정을 확인해 주세요.\n'][i]}
function draw(){
 const n=$('type').selectedIndex
 $('people').innerHTML=group().filter(p=>{
 const a=d.tasks.filter(t=>t.pupil===p.id)
 return !n||(a.some(t=>t.days.includes(d.wd)&&t.best<t.goal&&t.due<=d.day&&[true,true,!t.tries,t.tries>0,t.due<d.day][n]))
 }).map(p=>'<label><input type=checkbox value="'+p.id+'" '+(!p.linked&&$('to').value==='parent'?'disabled':'checked')+'> '+label(p)+(p.linked?'':' · 학부모 미연결')+'</label>').join('')||'해당 학생 없음';count()
}
function checkAll(v){document.querySelectorAll('#people input:enabled').forEach(x=>x.checked=v);count()}
function selected(){return [...document.querySelectorAll('#people input:checked')].map(x=>+x.value)}
function count(){const ids=selected(),n=($('to').value==='parent'?0:ids.length)+($('to').value==='student'?0:d.people.filter(p=>p.linked&&ids.includes(p.id)).length);return $('sum').textContent='학생 기준 '+ids.length+'명 · 최대 '+n+'건 · 0원'}
async function send(){
 const at=$('at').value?Date.parse($('at').value+':00+09:00'):0,ids=selected(),letters=$('letters').checked,body=$('body').value.trim()
 if(!ids.length||(!letters&&!body))return note('대상과 내용을 확인하세요.')
 if(at&&at<Date.now())return note('미래 시각을 선택하세요.')
 if(!confirm($('to').selectedOptions[0].text+' · '+count()+'\n'+(at?when(at):'지금')+' 발송할까요?\n'+(letters?'학생별 저장된 알림장':body)))return
 $('send').disabled=true
 try{const r=await api('send',{ids,letters,body,at,to:$('to').value});note(r.count+'건 '+(at?'예약':'등록')+' 완료 · 중복 및 미저장 알림장은 제외');tab=3;await load()}finally{if($('send'))$('send').disabled=false}
}
function settings(){
 $('work').innerHTML='<section><h2>자동 안내 · 한국 시간</h2>'+Object.entries({student:'학생 · 오후 4시 및 과제 알림 설정 시각에 미완료 과제 안내',parent:'학부모 · 오전 10시 이후 기한 지난 과제 안내',week:'학부모 · 토요일 오후 4시 이후 최근 7일 시험 평균 안내'}).map(([k,v])=>'<label><input type=checkbox id="'+k+'" '+(d.settings[k]?'checked':'')+'> '+v+'</label>').join('')+'<p>창을 다시 열면 당일 가장 최근 시간대만 처리합니다. 미완료 안내는 휴식일과 통과한 과제를 제외합니다. 주간 보고는 응시 기록이 있는 경우만 보냅니다.</p><button class=primary id=save>설정 저장</button></section>'
 $('save').onclick=async()=>{if(!confirm('저장 후 지금 해당하는 안내부터 발송합니다. 계속할까요?'))return;await api('settings',{student:$('student').checked,parent:$('parent').checked,week:$('week').checked});note('저장했습니다.');tick()}
}
function historyList(){
 $('work').innerHTML='<section><h2>최근 300건</h2><p>푸시 접수는 기기 수신이나 열람을 보장하지 않습니다. 확인 시각은 수신자가 확인 버튼을 누른 때입니다.</p><button onclick="load()">새로고침</button></section>'+d.log.map(m=>`<article><b>${esc(m.name)} · ${m.role==='parent'?'학부모':'학생'}</b> ${when(m.at)}\n${m.at>Date.now()?'예약 <button onclick="act('+m.id+',true)">예약 취소</button>':m.seen?'확인 '+when(m.seen):'미확인 · '+esc(m.status)+(m.status.startsWith('푸시 접수 0/')?'<button onclick="act('+m.id+',false)">푸시 재시도</button>':'')}<details><summary>내용 보기</summary>${esc(m.body)}</details></article>`).join('')||''
}
async function act(id,c){await api(c?'cancel':'retry',{id});await tick();load()}
async function tick(){
 if(busy)return
 busy=true
 try{const r=await api('tick');if($('beat'))$('beat').textContent='최근 처리 '+when(Date.now());if(r.processed===20)setTimeout(tick,1000)}finally{busy=false}
}
load().then(()=>{if(admin)tick()})
setInterval(()=>{if(admin)tick();else if(d&&!document.hidden&&!changing)load()},60000)
