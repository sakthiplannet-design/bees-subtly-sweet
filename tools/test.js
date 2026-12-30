// npm test   places orders as a customer and runs them as the seller, against local copies of the database and login.
// SETUP_CODE=... also tests the seller's one-time setup link.
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'../dist'),T={html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml',webp:'image/webp',woff2:'font/woff2',webmanifest:'application/json'};
const srv=http.createServer((q,r)=>{const f=path.join(root,q.url.split('?')[0].replace(/\/$/,'/index.html'));fs.readFile(f,(e,b)=>{r.writeHead(e?404:200,{'content-type':T[f.split('.').pop()]||'text/plain'});r.end(b)})}).listen(8124);
const OUT=process.env.OUT,EMU={firestore:'127.0.0.1:8080',auth:'127.0.0.1:9099'},URL0='http://127.0.0.1:8124/',P='projects/bees-subtly-sweet/databases/(default)/documents',FS=`http://${EMU.firestore}/v1/`;
const day=n=>{const d=new Date(Date.now()+n*864e5);return d.toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'})};
const v=x=>typeof x==='number'?{integerValue:String(x)}:typeof x==='boolean'?{booleanValue:x}:{stringValue:x},F=o=>Object.fromEntries(Object.entries(o).map(([k,x])=>[k,v(x)]));
const call=async(url,o={},auth)=>(await fetch(url,{...o,headers:{'content-type':'application/json',...(auth?{authorization:'Bearer '+auth}:{})}})).status;
const commit=(writes,auth)=>call(`${FS}${P}:commit`,{method:'POST',body:JSON.stringify({writes})},auth);
const add=(p,o)=>({update:{name:`${P}/${p}`,fields:F(o)},currentDocument:{exists:false},updateTransforms:[{fieldPath:'created',setToServerValue:'REQUEST_TIME'}]}),set=(p,o)=>({update:{name:`${P}/${p}`,fields:F(o)},updateMask:{fieldPaths:Object.keys(o)}});
async function rules(id){ // what a stranger can and can't do
 const n='ZZZZZZZZZZZZZZZZZZZ2',b={items:'[{"k":"cake:dark:bento"}]',total:300,date:day(3),slot:'any',mode:'delivery'},w={name:'A',phone:'9876543210',address:'x',area:'y',note:''};
 const pair=(x={},y={},t={})=>commit([add('orders/'+n,{...b,...w,...x}),add('track/'+n,{...b,status:'new',...y,...t})]);
 assert.equal(await pair(),200,'a correct order is accepted');await commit([{delete:`${P}/orders/${n}`},{delete:`${P}/track/${n}`}],'owner');
 const no=async(what,p)=>assert.equal(await p,403,what);
 await no('bad phone',pair({phone:'12345'}));await no('extra field',pair({admin:'1'}));await no('starts as paid',pair({},{status:'paid'}));await no('totals differ',pair({},{total:1}));
 await no('order alone',commit([add('orders/'+n,{...b,...w})]));await no('track alone',commit([add('track/'+n,{...b,status:'new'})]));
 await no('read order',call(`${FS}${P}/orders/${id}`));await no('list orders',call(`${FS}${P}/orders`));await no('list track',call(`${FS}${P}/track`));await no('read payment',call(`${FS}${P}/private/payment`));await no('read owner',call(`${FS}${P}/private/owner`));
 await no('mark paid',commit([set('track/'+id,{status:'paid'})]));await no('lower total',commit([set('track/'+id,{total:1})]));await no('paid before accepted',commit([set('track/'+id,{paidClaim:true})]));await no('change shop',commit([set('shop/settings',{open:false})]));await no('delete',call(`${FS}${P}/track/${id}`,{method:'DELETE'}));
 await no('become owner',commit([set('private/owner',{uid:'me',code:'guess'})]))}
(async()=>{const br=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}),errs=[];
const page=async o=>{const c=await br.newContext({locale:'en-IN',timezoneId:'Asia/Kolkata',...o});await c.addInitScript(e=>{window.BEES_EMU=e},EMU);const p=await c.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>errs.push(e.message));return p};
const phone={viewport:{width:390,height:760},isMobile:true,hasTouch:true,reducedMotion:'reduce'},shot=(p,n,full)=>OUT&&p.screenshot({path:`${OUT}-${n}.png`,fullPage:!!full});
const has=(p,sel,re)=>p.waitForFunction(([s,r])=>new RegExp(r).test(document.querySelector(s)?.textContent||''),[sel,re.source]),said=(p,re)=>has(p,'#said',re),wide=async p=>assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0,'no sideways scroll');
// seller logs in
const s=await page({...phone,reducedMotion:'reduce'}),code=process.env.SETUP_CODE;
await s.goto(URL0+'seller.html'+(code?'#setup='+code:''));
if(code){await s.fill('#email','seller@example.com');await s.fill('#pass','test-pass-1');await s.click('form .add')}
else{const r=await(await fetch(`http://${EMU.auth}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'seller@example.com',password:'test-pass-1',returnSecureToken:true})})).json();assert.equal(await commit([set('private/owner',{uid:r.localId,code:'x'})],'owner'),200);await s.fill('#email','seller@example.com');await s.fill('#pass','test-pass-1');await s.click('form .add')}
await has(s,'.view',/No new orders/);console.log('seller login ok');
// another login sees nothing, even with the used setup link
const x=await page(phone);await x.goto(URL0+'seller.html#setup='+(code||'nope'));await x.fill('#email','other@example.com');await x.fill('#pass','test-pass-2');await x.click('form .add');await has(x,'h1',/can’t see orders/);await x.context().close();
await s.click('[data-tab=shop]');await s.fill('#noticeDays','2');await s.fill('#upi','bees@okbank');await s.fill('#upiName','Bees');await s.fill('#areas','Adyar and Guindy');await s.click('[data-do=save]');await said(s,/Saved/);
await s.fill('#shutday',day(4));await s.click('[data-do=shut]');await said(s,/closed/);await s.check('#sold-cookie-redvelvet',{force:true});await said(s,/Saved/);await shot(s,'shop',1);await wide(s);await s.click('[data-tab=orders]');console.log('shop settings ok');
// an order from the first version can be deleted, and nothing else
assert.equal(await commit([set('orders/BS-TEST22',{items:'TEST ORDER',total:185,date:day(5),area:'Test',name:'Old',note:''})],'owner'),200);await has(s,'.view',/first test version/);assert.equal(await s.locator('[data-do=accept]').count(),0);await shot(s,'old',1);await s.click('#o-BS-TEST22 [data-do=erase]');await said(s,/deleted/);assert.equal(await s.locator('.card').count(),0);
// customer
async function customer(name,o){const p=await page(o);await p.goto(URL0);await p.waitForFunction(()=>document.querySelector('#base-redvelvet').disabled);
 assert.equal(await p.isChecked('#base-blueberry'),true,'sold out choice moves on');
 await p.evaluate(()=>document.querySelector('#send').scrollIntoView());await p.click('#send');await said(p,/Add something/);
 await p.click('label:has(#flavour-nutella)');await p.click('label:has(#size-pastry)');await p.click('#cadd');await p.waitForFunction(()=>document.querySelector('#count').textContent==='1');
 await p.click('label:has(#base-brookie)');for(const a of['cheese','white','darkc','nuts'])await p.click(`label:has(#addon-${a})`);await p.click('#kadd');await p.click('#more');await p.click('#padd');await p.waitForFunction(()=>document.querySelector('#count').textContent==='3');
 await p.click('#items li:first-child button[data-d="1"]');assert.equal(await p.textContent('#total'),'₹870');
 await p.click('#send');await said(p,/name/);await p.fill('#who',name);await p.click('#send');await said(p,/10-digit/);await p.fill('#phone','12345');await p.click('#send');await said(p,/10-digit/);await p.fill('#phone','+91 98765 43210');
 await p.fill('#when',day(1));await p.click('#send');await said(p,/more time/);await p.fill('#when',day(4));await p.click('#send');await said(p,/another date/);await p.fill('#when',day(5));
 await p.click('#send');await said(p,/address/);await p.fill('#address','12 Test Street, <b>2nd</b> floor');await p.click('#send');await said(p,/pincode/);await p.fill('#area','Adyar 600020');await p.fill('#note','No nuts please');
 await p.click('label:has(#slot-evening)');await shot(p,name+'-form',0);await wide(p);
 return p}
const p=await customer('Priya',phone);
await p.reload();await p.waitForFunction(()=>document.querySelector('#count').textContent==='4');assert.equal(await p.inputValue('#phone'),'+91 98765 43210');
await p.fill('#when',day(5));await p.fill('#note','No nuts please');await p.click('label:has(#slot-evening)');
await p.route('**/*:commit**',r=>r.abort());await p.click('#send');await said(p,/wasn’t placed/);const d=new URL(await p.getAttribute('#direct','href'));assert(d.searchParams.get('text').includes('Phone: 9876543210'));await p.unroute('**/*:commit**');
await p.click('#send');await p.waitForURL(/order\.html#/);await has(p,'h1',/Order received/);const id=p.url().split('#')[1];
const w=new URL(await p.getAttribute('.add.wa','href'));assert.equal(w.pathname,'/919962263336');assert(w.searchParams.get('text').includes('2 x Nutella cheesecake (Pastry): ₹370')&&w.searchParams.get('text').includes('order.html#'+id));await shot(p,'track-new',1);await wide(p);console.log('customer order ok');
await rules(id);console.log('strangers are kept out');
// it reaches the seller without a reload
await has(s,'.card',/Priya/);await has(s,'title',/\(1\)/);await s.click('[data-do=accept]');await said(s,/delivery charge/);await s.fill(`#fee-${id}`,'80');await shot(s,'orders-new',1);await wide(s);
assert((await s.innerHTML('.card')).includes('&lt;b&gt;')||(await s.textContent('.card')).includes('<b>2nd</b>'),'address is shown as text');
await s.click('[data-do=accept]');await said(s,/Accepted/);const tell=new URL(await s.getAttribute('.pill.hot','href'));assert.equal(tell.pathname,'/919876543210');assert(tell.searchParams.get('text').includes('Total ₹950')&&tell.searchParams.get('text').includes('bees@okbank'));
await p.reload();await has(p,'h1',/Please pay/);await has(p,'.amount',/₹950/);await shot(p,'track-pay',1);await p.click('[data-do=paid]');await has(p,'h1',/checking your payment/);
await has(s,'.state',/Says they’ve paid/);await shot(s,'orders-paid',1);await s.click('[data-to=paid]');await said(s,/Updated/);
await s.click('[data-tab=bake]');await has(s,'.view',/Nutella cheesecake/);await has(s,'.view',/200g/);await shot(s,'bake',1);await s.click('[data-tab=orders]');
await s.click('[data-part=edit]');await s.fill(`#day-${id}`,day(6));await s.click('[data-do=redate]');await said(s,/Date changed/);
await s.click('[data-to=ready]');await has(s,'.state',/Out for delivery/);await p.reload();await has(p,'h1',/On its way/);await s.click('[data-to=done]');await has(s,'summary',/Finished \(1\)/);await p.reload();await has(p,'h1',/Enjoy/);console.log('accept, pay, bake, deliver ok');
// second order on a laptop: cancel, decline, close the date, delete
const q=await customer('Arun',{viewport:{width:1366,height:768}});await q.reload();await q.waitForFunction(()=>document.querySelector('#count').textContent==='4');await q.fill('#when',day(7));await q.click('#send');await q.waitForURL(/order\.html#/);await q.click('[data-do=ask]');await q.click('[data-do=cancel]');await has(q,'.notice',/asked to cancel/);await shot(q,'track-laptop',1);
await has(s,'.notice:has([data-to=cancelled])',/Arun asked to cancel/);await s.click('[data-part=no]');await s.check(`[id^=shut-]`);await s.click('[data-do=decline]');await said(s,/Declined/);await q.reload();await has(q,'h1',/can’t take/);
const id2=q.url().split('#')[1];await s.click(`#o-${id2} [data-part=edit]`);await s.click(`#o-${id2} [data-do=sure]`);await s.click(`#o-${id2} [data-do=erase]`);await said(s,/deleted/);await q.reload();await has(q,'h1',/can’t find/);
// paused shop
await s.click('[data-tab=shop]');await has(s,'.view',/open again/);await s.fill('#pausedNote','Back on Monday');await s.click('[data-do=pause]');await said(s,/Paused/);await q.goto(URL0);await has(q,'#paused',/Back on Monday/);assert(await q.isDisabled('#send'));
await s.setViewportSize({width:320,height:640});await wide(s);await s.click('[data-tab=orders]');await wide(s);console.log('cancel, decline, delete, pause ok');
assert.deepEqual(errs,[]);await br.close();srv.close();console.log('all ok')})().catch(e=>{console.error(e.message.slice(0,900),e.stack.split('\n').filter(l=>l.includes('test.js')).slice(0,2).join());process.exit(1)});
