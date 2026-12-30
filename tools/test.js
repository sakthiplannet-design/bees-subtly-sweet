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
const has=(p,sel,re)=>p.waitForFunction(([s,r])=>new RegExp(r,'s').test(document.querySelector(s)?.textContent||''),[sel,re.source]),said=(p,re)=>has(p,'#said',re),wide=async p=>assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0,'no sideways scroll');
// seller logs in
const s=await page({...phone,reducedMotion:'reduce'}),code=process.env.SETUP_CODE;
await s.goto(URL0+'seller.html'+(code?'#setup='+code:''));
if(code){await s.fill('#email','seller@example.com');await s.fill('#pass','test-pass-1');await s.click('form .add')}
else{const r=await(await fetch(`http://${EMU.auth}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'seller@example.com',password:'test-pass-1',returnSecureToken:true})})).json();assert.equal(await commit([set('private/owner',{uid:r.localId,code:'x'})],'owner'),200);await s.fill('#email','seller@example.com');await s.fill('#pass','test-pass-1');await s.click('form .add')}
await has(s,'.view',/No new orders/);await shot(s,'home-empty',1);console.log('seller login ok');
// another login sees nothing, even with the used setup link
const x=await page(phone);await x.goto(URL0+'seller.html#setup='+(code||'nope'));await x.fill('#email','other@example.com');await x.fill('#pass','test-pass-2');await x.click('form .add');await has(x,'h1',/can’t see orders/);await x.context().close();
await s.click('[data-tab=shop]');await s.fill('#noticeDays','2');await s.fill('#upi','bees@okbank');await s.fill('#upiName','Bees');await s.fill('#areas','Adyar and Guindy');await s.click('[data-do=save]');await said(s,/Saved/);
await s.fill('#shutday',day(4));await s.click('[data-do=shut]');await said(s,/closed/);await s.check('#sold-cookie-redvelvet',{force:true});await said(s,/Saved/);await shot(s,'shop',1);await wide(s);await s.click('[data-tab=orders]');console.log('shop settings ok');
// an order from the first version can be deleted, and nothing else
assert.equal(await commit([set('orders/BS-TEST22',{items:'TEST ORDER',total:185,date:day(5),area:'Test',name:'Old',note:''})],'owner'),200);await has(s,'.view',/first test version/);assert.equal(await s.locator('[data-do=accept]').count(),0);await shot(s,'old',1);await s.click('#o-BS-TEST22 [data-do=erase]');await said(s,/deleted/);assert.equal(await s.locator('.card').count(),0);
// ingredients and recipes, entered once
await s.click('[data-tab=stock]');await s.click('[data-k=items]');await s.click('[data-do=starter]');await said(s,/Added/);await s.fill('#newname','Butter');await s.fill('#newhave','100');await s.click('[data-do=additem]');await said(s,/Butter added/);await s.fill('#newname','butter');await s.click('[data-do=additem]');await said(s,/already/);
await s.click('.slim button:has-text("Cream cheese")');await s.fill('[id^=ih-]','500');await s.fill('[id^=il-]','200');await s.click('[data-do=saveitem]');await said(s,/Cream cheese saved/);await shot(s,'stock-items',1);await wide(s);
const recipe=async(key,makes,uses)=>{await s.click('[data-do=recipes],[data-k=recipes]');await s.click(`[data-key="${key}"]`);await s.fill('#makes',String(makes));for(const[n,q]of uses){await s.selectOption('#pick',{label:n});await s.fill(`li:has(label:text("${n} (")) input`,String(q))}await shot(s,'stock-recipe',1);await wide(s);await s.click('[data-do=saverec]');await said(s,/recipe saved/)};
await s.click('[data-k=recipes]');await s.click('[data-key="cake:nutella:pastry"]');await s.click('[data-do=saverec]');await said(s,/at least one/);await s.click('[data-do=closerec]');
await recipe('cake:nutella:pastry',4,[['Cream cheese',1200],['Nutella',400]]);await recipe('cookie:brookie',10,[['Butter',200]]);await recipe('pop:milk',2,[['Milk chocolate',90]]);await shot(s,'stock-recipes',1);console.log('ingredients and recipes ok');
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
await p.click('#send');await p.waitForSelector('#sent[open]');assert(/^BS-/.test(await p.textContent('#sentid')));{const u=new URL(await p.getAttribute('#sentwa','href'));assert.equal(u.pathname,'/919962263336');assert(u.searchParams.get('text').includes('Priya')&&u.searchParams.get('text').includes('order.html#'))}await shot(p,'popup');await wide(p);
await p.click('#sentgo');await p.waitForURL(/order\.html#/);await has(p,'h1',/Order received/);const id=p.url().split('#')[1];
const w=new URL(await p.getAttribute('.add.wa','href'));assert.equal(w.pathname,'/919962263336');assert(w.searchParams.get('text').includes('2 x Nutella cheesecake (Pastry): ₹370')&&w.searchParams.get('text').includes('order.html#'+id));await shot(p,'track-new',1);await wide(p);console.log('customer order ok');
await rules(id);console.log('strangers are kept out');
// it reaches the seller without a reload, and shows what to buy: 2 pastries need 600g cream cheese, 500g is in stock
await s.click('[data-tab=home]');await has(s,'.view',/Priya/);await has(s,'.view',/Ingredients to buy/);await shot(s,'home',1);await wide(s);
await s.click('[data-tab=stock]');await s.click('[data-k=buy]');await has(s,'.view',/Nothing needed/);await s.click('[data-k="7"]');await has(s,'.buy',/Cream cheese.*Need 600 g, have 500 g.*100 g/);await has(s,'.notice',/Cream cheese filling/);await shot(s,'stock-buy',1);await wide(s);
await s.click('li:has-text("Nutella") [data-do=bought]');await said(s,/Nutella added/);await s.click('[data-tab=home]');await s.click('.slim [data-do=show]');await has(s,'.stuff',/Buy for this order: Cream cheese 100 g/);
await has(s,'.card',/Priya/);await has(s,'title',/\(1\)/);await s.click('[data-do=accept]');await said(s,/delivery charge/);await s.fill(`#fee-${id}`,'80');await shot(s,'orders-new',1);await wide(s);
assert((await s.innerHTML('.card')).includes('&lt;b&gt;')||(await s.textContent('.card')).includes('<b>2nd</b>'),'address is shown as text');
await s.click('[data-do=accept]');await said(s,/Accepted/);const tell=new URL(await s.getAttribute('.pill.hot','href'));assert.equal(tell.pathname,'/919876543210');assert(tell.searchParams.get('text').includes('Total ₹950')&&tell.searchParams.get('text').includes('bees@okbank'));
await p.reload();await has(p,'h1',/Please pay/);await has(p,'.amount',/₹950/);await shot(p,'track-pay',1);await p.click('[data-do=paid]');await has(p,'h1',/checking your payment/);
await has(s,'.state',/Says they’ve paid/);await shot(s,'orders-paid',1);await s.click('[data-to=paid]');await said(s,/Updated/);
await s.click('[data-tab=bake]');await has(s,'.view',/Nutella cheesecake/);await has(s,'.view',/200g/);await shot(s,'bake',1);await s.click('[data-tab=orders]');
await s.click('[data-part=edit]');await s.fill(`#day-${id}`,day(6));await s.click('[data-do=redate]');await said(s,/Date changed/);
await s.click('[data-to=ready]');await has(s,'.state',/Out for delivery/);
const stockOf=async n=>{await s.click('[data-tab=stock]');await s.click('[data-k=items]');const t=await s.textContent(`.slim>li:has-text("${n}") .end`);await s.click('[data-tab=orders]');return t};
assert.equal(await stockOf('Nutella'),'0 g');assert.equal(await stockOf('Butter'),'80 g');await s.click('[data-part=edit]');await s.click('[data-do=back]');await said(s,/Moved back/);assert.equal(await stockOf('Nutella'),'200 g');assert.equal(await stockOf('Cream cheese'),'500 g');await s.click('[data-to=ready]');await has(s,'.state',/Out for delivery/);assert.equal(await stockOf('Cream cheese'),'0 g');console.log('stock goes down and comes back ok');
await p.reload();await has(p,'h1',/On its way/);await s.click('[data-to=done]');await has(s,'summary',/Finished \(1\)/);await p.reload();await has(p,'h1',/Enjoy/);console.log('accept, pay, bake, deliver ok');
await s.click('[data-tab=sales]');await has(s,'.tiles',/₹870from bakes1paid order.*₹80delivery/);await has(s,'.view',/Nutella cheesecake, pastry2 sold/);await shot(s,'sales',1);await wide(s);const dl=s.waitForEvent('download');await s.click('[data-do=csv]');const csv=fs.readFileSync(await(await dl).path(),'utf8');assert(csv.includes('"Priya"')&&csv.includes('"870","80","Finished"'));
await s.click('[data-tab=people]');await s.click('.slim>li>button');await s.fill('[id^=note-]','Likes extra nuts');await s.click('[data-do=note]');await said(s,/Note saved/);await shot(s,'people',1);await wide(s);await s.click('[data-tab=orders]');await has(s,'.view',/Your note: Likes extra nuts/);console.log('sales, customers ok');
// the customer makes a login on the same phone: the earlier order joins the account
const A=URL0+'account.html';await p.goto(A+'#new');await p.fill('#name','Pri');await p.fill('#pass','short');await p.click('form .add');await said(p,/8 characters/);assert.equal(await p.inputValue('#name'),'Pri');await p.fill('#pass','plum cake 9');await p.click('form .add');await said(p,/secret question/);await p.selectOption('#q',{index:1});await p.fill('#answer','Mr. Whiskers');await shot(p,'login-new',1);await wide(p);await p.click('form .add');
await has(p,'.sub',/Add your details/);await p.fill('#who','Priya');await p.fill('#phone','98765 43210');await shot(p,'login-details',1);await p.click('form .add');await said(p,/added the order/);await has(p,'.card',/Delivered/);await shot(p,'account',1);await wide(p);console.log('login made, old order joined');
// order again while logged in
await p.click('[data-do=again]');await p.waitForURL(/#order/);await p.waitForFunction(()=>document.querySelector('#count').textContent==='4');await has(p,'#me',/My orders/);await p.fill('#when',day(6));await p.click('#send');await p.waitForSelector('#sent[open]');assert.equal(await p.isVisible('#sentme'),false);await p.click('#sentgo');await p.waitForURL(/order\.html#/);const id3=p.url().split('#')[1];await p.goto(A);await has(p,'#page',/Current orders.*Received.*Previous orders.*Delivered/);await shot(p,'account-orders',1);await has(s,'.view',/2 orders so far/);
await s.fill('#find','zzz');assert.equal(await s.locator('.card:visible').count(),0);await s.fill('#find','priya');assert(await s.locator('.card:visible').count()>=1);await s.fill('#find','');
await p.click('[data-do=out]');await has(p,'h1',/Log in/);
// forgotten password, from another device
const g=await page({viewport:{width:1366,height:768}});await g.goto(A);await g.fill('#name','pri');await g.fill('#pass','wrong pass');await g.click('form .add');await said(g,/isn’t right/);await shot(g,'login-laptop');await g.click('[data-view=lost]');await g.fill('#name','nobody');await g.click('form .add');await said(g,/can’t find/);await g.fill('#name','PRI');await g.click('form .add');await has(g,'.sub',/first pet/);
await g.fill('#answer','Rex');await g.fill('#next','new plum 10');await g.click('form .add');await said(g,/doesn’t match/);await g.fill('#answer','mr whiskers');await g.click('form .add');await has(g,'h1',/Hi Priya/);await has(g,'#page',/new password is saved/);await has(g,'#page',/Previous orders/);await shot(g,'account-laptop',1);await g.click('[data-do=out]');await has(g,'h1',/Log in/);
await g.fill('#name','pri');await g.fill('#pass','plum cake 9');await g.click('form .add');await said(g,/isn’t right/);await g.fill('#pass','new plum 10');await g.click('form .add');await has(g,'h1',/Hi Priya/);console.log('password reset ok');
// what other people can't do with accounts
{const no=async(what,q)=>assert.equal(await q,403,what),N='pri',signup=async m=>(await(await fetch(`http://${EMU.auth}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:m,password:'test-pass-3',returnSecureToken:true})})).json()),X=await signup('thief@example.com'),T=X.idToken,get=(q,t)=>call(`${FS}${P}/${q}`,{},t);
 const at=(p,o,ts)=>({update:{name:`${P}/${p}`,fields:F(o)},updateTransforms:ts.map(t=>({fieldPath:t,setToServerValue:'REQUEST_TIME'}))});
 for(const c of['orders','customers','crm','usage','recover','recoverkey','guesses'])await no('list '+c,get(c,T));for(const c of['kitchen/main','crm/9876543210','orders/'+id3,'recoverkey/'+N,'guesses/'+N])await no('read '+c,get(c,T));
 await no('change question',commit([at('recover/'+N,{question:'x',salt:'y'},[])],T));await no('change key',commit([at('recoverkey/'+N,{id:'x',box:'y'},[])],T));await no('stock',commit([set('kitchen/main',{a:1})],T));await no('take an order',commit([set('orders/'+id3,{uid:X.localId})],T));
 await no('order for someone else',commit([add('orders/ZZZZZZZZZZZZZZZZZZZ4',{items:'[1,2]',total:5,date:day(3),slot:'any',mode:'pickup',name:'A',phone:'9876543210',address:'',area:'',note:'',uid:'other'}),add('track/ZZZZZZZZZZZZZZZZZZZ4',{items:'[1,2]',total:5,date:day(3),slot:'any',mode:'pickup',status:'new'})],T));
 const guess=n=>{const w=n===1?at('tries/'+N,{n:1},['first','at']):null;return w};const first=async()=>(await(await fetch(`${FS}${P}/tries/${N}`)).json()).fields?.first.timestampValue,G=at('guesses/'+N,{guess:'0'.repeat(64)},['at']);
 await no('guess without a try',commit([G]));assert.equal(await commit([guess(1),G]),200);const f=await first(),next=n=>({update:{name:`${P}/tries/${N}`,fields:{n:v(n),first:{timestampValue:f}}},updateTransforms:[{fieldPath:'at',setToServerValue:'REQUEST_TIME'}]});
 await no('start the count again',commit([guess(1),G]));await no('skip',commit([next(1),G]));for(const n of[2,3,4,5])assert.equal(await commit([next(n),G]),200,'try '+n);await no('sixth try',commit([next(6),G]));await no('read after wrong guesses',get('recoverkey/'+N));}
const h=await page(phone);await h.goto(A);await h.click('[data-view=lost]');await h.fill('#name','pri');await h.click('form .add');await h.fill('#answer','mr whiskers');await h.fill('#next','new plum 11');await h.click('form .add');await said(h,/Too many tries/);console.log('accounts are protected');
await g.click('[data-view=pass]');await g.fill('#pass','new plum 10');await g.selectOption('#q','own');await g.fill('#own','Favourite bus number?');await g.fill('#answer','23C');await g.click('[data-form=pass] .add');await said(g,/Saved/);
await g.click('[data-view=gone]');await g.fill('#bye','new plum 10');await g.click('[data-form=gone] .add');await said(g,/deleted/);await h.reload();await h.click('[data-view=lost]');await h.fill('#name','pri');await h.click('form .add');await said(h,/can’t find/);console.log('change and delete login ok');
await s.click(`#o-${id3} [data-part=no]`);await s.click(`#o-${id3} [data-do=decline]`);await said(s,/Declined/);
// second order on a laptop: cancel, decline, close the date, delete
const q=await customer('Arun',{viewport:{width:1366,height:768}});await q.reload();await q.waitForFunction(()=>document.querySelector('#count').textContent==='4');await q.fill('#when',day(7));await q.click('#send');await q.waitForSelector('#sent[open]');await shot(q,'popup-laptop');await q.click('#sentgo');await q.waitForURL(/order\.html#/);await q.click('[data-do=ask]');await q.click('[data-do=cancel]');await has(q,'.notice',/asked to cancel/);await shot(q,'track-laptop',1);
await has(s,'.notice:has([data-to=cancelled])',/Arun asked to cancel/);await s.click('[data-part=no]');await s.check(`[id^=shut-]`);await s.click('[data-do=decline]');await said(s,/Declined/);await q.reload();await has(q,'h1',/can’t take/);
const id2=q.url().split('#')[1];await s.click(`#o-${id2} [data-part=edit]`);await s.click(`#o-${id2} [data-do=sure]`);await s.click(`#o-${id2} [data-do=erase]`);await said(s,/deleted/);await q.reload();await has(q,'h1',/can’t find/);
// paused shop
await s.click('[data-tab=shop]');await has(s,'.view',/open again/);await s.fill('#pausedNote','Back on Monday');await s.click('[data-do=pause]');await said(s,/Paused/);await q.goto(URL0);await has(q,'#paused',/Back on Monday/);assert(await q.isDisabled('#send'));
await s.setViewportSize({width:320,height:640});await wide(s);for(const t of['orders','home','stock','people','sales'])await s.click(`[data-tab=${t}]`),await wide(s);await s.setViewportSize({width:1366,height:800});await s.click('[data-tab=home]');await shot(s,'home-laptop',1);await wide(s);console.log('cancel, decline, delete, pause ok');
assert.deepEqual(errs,[]);await br.close();srv.close();console.log('all ok')})().catch(e=>{console.error(e.message.slice(0,900),e.stack.split('\n').filter(l=>l.includes('test.js')).slice(0,4).join());process.exit(1)});
