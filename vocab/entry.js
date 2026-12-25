document.getElementById('legacy').onchange=e=>{
 const pin=document.getElementById('pin'),old=e.target.checked
 pin.value=''
 pin.inputMode=old?'text':'numeric'
 pin.minLength=old?8:4
 pin.maxLength=old?128:4
 pin.pattern=old?'.{8,128}':'[0-9]{4}'
 pin.placeholder=old?'기존 비밀번호 입력':'숫자 4자리'
 pin.focus()
}
document.querySelector('form').onsubmit=async e=>{
 e.preventDefault()
 let msg=document.querySelector('[role=alert]')
 const dest=e.submitter?.id==='videos'?'/vocab/videos/':'/vocab/learn'
 const buttons=e.target.querySelectorAll('button')
 buttons.forEach(b=>b.disabled=true);msg.textContent='로그인 확인 중…'
 try{
 let r=await fetch('/vocab/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(e.target)))})
 if(r.ok){
 if(typeof BroadcastChannel==='function'){const channel=new BroadcastChannel('ksj-session');channel.postMessage('refresh');channel.close()}
 location.replace(dest)
 }
 else msg.textContent=(await r.json()).error
 }catch{msg.textContent='연결을 확인해 주세요.'}finally{buttons.forEach(b=>b.disabled=false)}
}
if(new URLSearchParams(location.search).has('videos')){
 document.title='김성준영어학원 복습영상'
 document.querySelector('h1').textContent=document.title
 document.querySelector('header+p').textContent='단어시험 계정으로 로그인하면 우리 반 복습영상을 볼 수 있어요.'
 document.querySelector('.dest').prepend(document.getElementById('videos'))
}
