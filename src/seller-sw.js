/* Lets the orders page show a notification on Android, and opens the page when it is tapped. */
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window'}).then(w=>{const p=w.find(c=>c.url.includes('seller.html'));return p?p.focus():clients.openWindow('seller.html')}))});
