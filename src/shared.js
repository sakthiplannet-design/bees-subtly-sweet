/* Used by the shop, the customer's order page and the seller's page. */
(()=>{
const M=window.BEES,EMU=window.BEES_EMU,by=(a,i)=>a.find(x=>x.id===i),rs=n=>'₹'+Number(n).toLocaleString('en-IN');
const root=`projects/${M.db.project}/databases/(default)/documents`,base=EMU?`http://${EMU.firestore}/v1/`:'https://firestore.googleapis.com/v1/';
const enc=v=>typeof v==='boolean'?{booleanValue:v}:typeof v==='number'?{integerValue:String(v)}:v&&v.time?{timestampValue:v.time}:{stringValue:v};
const dec=v=>'arrayValue'in v?(v.arrayValue.values||[]).map(dec):'integerValue'in v?Number(v.integerValue):Object.values(v)[0];
const fields=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,enc(v)]));
const flat=d=>Object.fromEntries(Object.entries(d.fields||{}).map(([k,v])=>[k,dec(v)]));
// K.token is set once a customer is logged in, so the database knows whose request it is
const head=async(h={})=>{const t=KIT.token?await KIT.token():'';return t?{...h,Authorization:'Bearer '+t}:h};
const wait=()=>AbortSignal.timeout?AbortSignal.timeout(15000):undefined;
const slots=[{id:'any',name:'Any time'},{id:'morning',name:'Morning'},{id:'afternoon',name:'Afternoon'},{id:'evening',name:'Evening'}];
const modes=[{id:'delivery',name:'Deliver it'},{id:'pickup',name:'I’ll pick it up'}];
/* An item is a key such as cake:dark:pastry, cookie:redvelvet:white.nuts or pop:milk:2 (2 x 100g), so its name and price always come from settings.js. */
function item(key){const[t,a,b='']=String(key).split(':');
 if(t==='cake'){const f=by(M.cheesecakes.flavours,a),s=by(M.cheesecakes.sizes,b);return f&&s&&{n:f.name+' cheesecake',d:s.name,p:s.price}}
 if(t==='cookie'){const c=by(M.cookies,a),x=b?b.split('.').map(i=>by(M.addons,i)):[];return c&&x.every(Boolean)&&{n:c.name.replace(/s$/,'')+' millet cookie',d:x.map(i=>i.name.toLowerCase()).join(', '),p:x.reduce((s,i)=>s+i.price,c.price)}}
 if(t==='pop'){const c=by(M.popcorn.coats,a),g=+b;return c&&g>=1&&g<=10&&g%1===0&&{n:'Popcorn cookies',d:`${g*100}g, ${c.name.toLowerCase()} chocolate`,p:g*M.popcorn.pricePer100g}}}
const add=(d,n)=>{const x=new Date(d+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const KIT={rs,item,slots,modes,add,
 needs:key=>{const[t,a,b='']=key.split(':');return[t+':'+a,...(t==='cookie'&&b?b.split('.').map(i=>'add:'+i):[])]},
 defaults:()=>({open:true,pausedNote:'',noticeDays:M.noticeDays,closed:[],soldOut:[],areas:M.areas,pickup:M.pickup}),
 today:(n=0)=>add(new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'}),n),
 day:d=>/^\d{4}-\d\d-\d\d$/.test(d)?new Date(d+'T00:00:00Z').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}):'',
 slot:s=>s&&s!=='any'?by(slots,s)?.name.toLowerCase()||'':'',
 phone:v=>{let d=String(v).replace(/\D/g,'');if(d.length===12&&d.startsWith('91'))d=d.slice(2);if(d.length===11&&d[0]==='0')d=d.slice(1);return/^[6-9]\d{9}$/.test(d)?d:''},
 newId:()=>Array.from(crypto.getRandomValues(new Uint8Array(20)),b=>'23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[b%32]).join(''),
 code:id=>'BS-'+id.slice(0,5),
 lines:s=>{try{return JSON.parse(s).map(i=>{const m=item(i.k)||{n:'Unknown item',d:'',p:0};return{k:String(i.k),q:Number(i.q)||0,p:Number(i.p)||0,n:m.n,d:m.d,odd:m.p!==i.p}})}catch{return[]}},
 wa:(to,text)=>`https://wa.me/${to}?text=${encodeURIComponent(text)}`,
 link:id=>new URL('order.html#'+id,location.href).href,
 orderText:(o,id)=>[`Hi Bee’s! ${id?`I placed order ${KIT.code(id)}`:'I’d like to order'}:`,...KIT.lines(o.items).map(i=>`${i.q} x ${i.n}${i.d?` (${i.d})`:''}: ${rs(i.q*i.p)}`),`Total before delivery: ${rs(o.total)}`,`For: ${KIT.day(o.date)}${KIT.slot(o.slot)?', '+KIT.slot(o.slot):''}${o.mode==='pickup'?' (pick up)':''}`,
  ...(o.name?[`Name: ${o.name}`,`Phone: ${o.phone}`]:[]),...(o.address&&o.mode==='delivery'?[`Address: ${o.address}, ${o.area}`]:[]),...(o.note?[`Note: ${o.note}`]:[]),...(id?[KIT.link(id)]:[])].join('\n'),
 async get(path){const r=await fetch(`${base}${root}/${path}?key=${M.db.key}`,{cache:'no-store',signal:wait(),headers:await head()});if(r.status===404)return null;if(!r.ok)throw r.status;return flat(await r.json())},
 async myOrders(uid){const r=await fetch(`${base}${root}:runQuery?key=${M.db.key}`,{method:'POST',signal:wait(),headers:await head({'Content-Type':'application/json'}),body:JSON.stringify({structuredQuery:{from:[{collectionId:'orders'}],where:{fieldFilter:{field:{fieldPath:'uid'},op:'EQUAL',value:{stringValue:uid}}},limit:200}})});if(!r.ok)throw r.status;
  return(await r.json()).filter(x=>x.document).map(x=>({id:x.document.name.split('/').pop(),...flat(x.document)}))},
 put:(path,o,times=[],bump='')=>({update:{name:`${root}/${path}`,fields:fields(o)},updateTransforms:[...times.map(t=>({fieldPath:t,setToServerValue:'REQUEST_TIME'})),...(bump?[{fieldPath:bump,increment:{integerValue:'1'}}]:[])]}),
 drop:path=>({delete:`${root}/${path}`}),
 create:(path,o)=>({update:{name:`${root}/${path}`,fields:fields(o)},currentDocument:{exists:false},updateTransforms:[{fieldPath:'created',setToServerValue:'REQUEST_TIME'}]}),
 change:(path,o)=>({update:{name:`${root}/${path}`,fields:fields(o)},updateMask:{fieldPaths:Object.keys(o)},currentDocument:{exists:true}}),
 commit:async writes=>(await fetch(`${base}${root}:commit?key=${M.db.key}`,{method:'POST',signal:wait(),headers:await head({'Content-Type':'application/json'}),body:JSON.stringify({writes})})).status,
 mine:()=>{try{return JSON.parse(localStorage.getItem('bees-orders')).filter(i=>/^[2-9A-Z]{20}$/.test(i))}catch{return[]}},
 remember:id=>{try{localStorage.setItem('bees-orders',JSON.stringify([id,...KIT.mine().filter(i=>i!==id)].slice(0,10)))}catch{}},
 // puts the items of an earlier order back in the box, at today's prices
 again:s=>{let b={};try{b=JSON.parse(localStorage.getItem('bees-box'))||{}}catch{}const box=Array.isArray(b.box)?b.box:[];for(const i of KIT.lines(s))if(item(i.k)&&i.q>0){const h=box.find(x=>x.k===i.k);h?h.q=Math.min(50,h.q+i.q):box.push({k:i.k,q:Math.min(50,i.q)})}try{localStorage.setItem('bees-box',JSON.stringify({...b,box}))}catch{}},
 wasIn:()=>{try{return localStorage.getItem('bees-in')==='1'}catch{return false}}};
window.KIT=KIT;
})();
