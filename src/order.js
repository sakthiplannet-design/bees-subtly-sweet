(()=>{
const K=window.KIT,M=window.BEES,page=document.querySelector('#page');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const BEE='<svg class="b" viewBox="0 0 64 48" aria-hidden="true"><path d="M31 21C20 14 17 3 25 2s11 9 9 19zM34 21C35 9 42 1 48 6s-3 14-12 16z" fill="#fff" stroke="#33231A" stroke-width="1.6"/><path d="M10 31c0-8 9-12 21-12s22 5 22 13-10 12-22 12S10 39 10 31z" fill="#F2B632"/><path d="M22 20.500c-3 6-3 17 1 22.500l6 1c-4-7-4-17-1-24.800zM36 19.400c3 7 3 17 0 24.400l6-1.400c3-6 3-15 0-21.500z" fill="#33231A"/><circle cx="48" cy="29" r="2" fill="#33231A"/></svg>';
let id='',o=null,last='',sure=false,timer=0,note='';
const due=()=>o.total+(o.delivery||0);
function words(){const d=K.day(o.date),up=o.mode==='pickup';return{
 new:['Order received','We’re checking the date. We’ll confirm on WhatsApp and here.'],
 confirmed:o.paidClaim?['Thank you, we’re checking your payment','This page changes as soon as we see it.']:['Confirmed. Please pay to book it','We start baking once we receive your payment.'],
 paid:['Paid and booked',`We’ll bake it fresh for ${d}.`],
 ready:up?['Ready to pick up','Message us when you’re on your way.']:['On its way','Please keep your phone close.'],
 done:['Enjoy your bakes','Tag us in your photos @bees.subtly.sweet.'],
 declined:['Sorry, we can’t take this order',o.reason||'Message us and we’ll try to find another date.'],
 cancelled:['Order cancelled',o.reason||'Nothing more to do.']}[o.status]||['Your order','']}
function draw(){
 const up=o.mode==='pickup',steps=[['new','Received'],['confirmed','Confirmed'],['paid','Paid'],['ready',up?'Ready':'On its way'],['done',up?'Collected':'Delivered']],at=steps.findIndex(s=>s[0]===o.status),[h,p]=words(),L=K.lines(o.items);
 const wa=K.wa(M.whatsapp,o.status==='new'?K.orderText(o,id):`Hi Bee’s! About my order ${K.code(id)}: `);
 page.innerHTML=`<p class="code">Order ${K.code(id)}</p><h1>${esc(h)}</h1><p class="sub">${esc(p)}</p>
${o.message?`<p class="notice">${esc(o.message)}</p>`:''}
${at>=0?`<ol class="steps">${steps.map((s,i)=>`<li class="${i<at?'past':i===at?'now':''}"${i===at?' aria-current="step"':''}>${i===at?BEE:'<i></i>'}<span>${s[1]}</span></li>`).join('')}</ol>`:''}
${o.status==='new'&&!o.cancelAsked?`<a class="add wa" href="${esc(wa)}" target="_blank" rel="noopener">Send it on WhatsApp too</a><p class="help">This makes sure we see your order quickly. It’s already typed, just press send.</p>`:''}
${o.status==='confirmed'&&!o.paidClaim?`<section class="pay"><p class="amount">${K.rs(due())}</p>${o.upi?`<p>UPI ID <b>${esc(o.upi)}</b></p><button class="line" data-do="copy">Copy UPI ID</button><a class="add wa phoneonly" href="${esc(`upi://pay?pa=${encodeURIComponent(o.upi)}&pn=${encodeURIComponent(o.upiName||'Bees Subtly Sweet')}&am=${due()}&cu=INR&tn=${K.code(id)}`)}">Open my UPI app</a><p class="help">If your app doesn’t open or stops the payment, copy the UPI ID and pay from the app yourself.</p><button class="add dark" data-do="paid">I’ve paid</button>`:'<p>We’ll send you the payment details on WhatsApp.</p>'}</section>`:''}
<ul class="list">${L.map(i=>`<li><span>${i.q} x ${esc(i.n)}<small>${esc(i.d)}</small></span><b>${K.rs(i.q*i.p)}</b></li>`).join('')}
<li><span>Delivery</span><b>${up?'Pick up':o.delivery===undefined?'We’ll tell you':o.delivery?K.rs(o.delivery):'Free'}</b></li>
<li class="sum"><span>${o.delivery===undefined&&!up?'Total before delivery':'Total'}</span><b>${K.rs(due())}</b></li></ul>
<p>${up?'Pick up':'Delivery'}: ${K.day(o.date)}${K.slot(o.slot)?', '+K.slot(o.slot):''}</p>
<p class="help" role="status">${esc(note)}</p>
${o.status!=='new'||o.cancelAsked?`<a class="line" href="${esc(wa)}" target="_blank" rel="noopener">Message us on WhatsApp</a>`:''}
${['new','confirmed'].includes(o.status)?o.cancelAsked?'<p class="notice">You asked to cancel this order. We’ll confirm soon.</p>':sure?'<div class="ask"><p>Cancel this order?</p><button class="add dark" data-do="cancel">Yes, cancel it</button><button class="line" data-do="keep">Keep my order</button></div>':'<button class="line" data-do="ask">Cancel this order</button>':''}
${['done','declined','cancelled'].includes(o.status)?'<button class="add wa" data-do="again">Order this again</button>':''}
<p class="help"><a href="account.html${K.wasIn()?'':'#new'}">${K.wasIn()?'See all my orders':'Create a login to keep all your orders in one place'}</a></p>`}
async function load(){clearTimeout(timer);const me=id;
 try{const n=await K.get('track/'+me);if(me!==id)return;if(!n){page.innerHTML='<h1>We can’t find this order</h1><p class="sub">Check that you opened the whole link, or message us on WhatsApp.</p><a class="add dark wa" target="_blank" rel="noopener" href="'+esc(K.wa(M.whatsapp,'Hi Bee’s! I can’t open the link to my order.'))+'">Message us on WhatsApp</a><a class="line" href="./">See the menu</a>';return}
  const now=JSON.stringify(n);if(now!==last){last=now;o=n;draw()}}
 catch{if(!o)page.innerHTML='<h1>Your order didn’t load</h1><p class="sub">Check your internet. We’ll keep trying.</p>'}
 if(!document.hidden&&!(o&&['done','declined','cancelled'].includes(o.status)))timer=setTimeout(load,12000)}
async function change(f){try{if(await K.commit([K.change('track/'+id,f)])!==200)throw 0;note=''}catch{note='That didn’t go through. Check your internet and try again.'}last='';await load()}
page.addEventListener('click',async e=>{const b=e.target.closest('[data-do]');if(!b)return;const a=b.dataset.do;
 if(a==='again'){K.again(o.items);location.href='./#order';return}
 if(a==='copy'){try{await navigator.clipboard.writeText(o.upi);b.textContent='Copied'}catch{b.textContent='Press and hold the UPI ID to copy it'}return}
 if(a==='ask'||a==='keep'){sure=a==='ask';draw();return}
 b.disabled=true;sure=false;await change(a==='paid'?{paidClaim:true}:{cancelAsked:true})});
function open(){id=location.hash.slice(1);o=null;last='';if(!/^[2-9A-Z]{20}$/.test(id)){const m=K.mine()[0];if(m&&!id){location.replace('order.html#'+m);return}id='x'}load()}
addEventListener('hashchange',open);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&o)load()});open();
})();
