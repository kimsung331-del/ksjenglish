self.addEventListener('push',e=>e.waitUntil((async()=>{
 const role=await caches.open('role').then(c=>c.match('/role')).catch(()=>null)
 const url=role?await role.text():'/'
 await self.registration.showNotification('김성준영어학원',{body:e.data?.text()==='test'?'서버 테스트 알림이 도착했습니다.':'새 알림이 도착했습니다. 알림함을 확인해 주세요.',data:url,tag:'ksj-inbox'})
})()))
self.addEventListener('notificationclick',e=>{
 e.notification.close()
 e.waitUntil(clients.openWindow(['/vocab/family/','/vocab/inbox','/vocab/'].includes(e.notification.data)?e.notification.data:'/vocab/learn'))
})
