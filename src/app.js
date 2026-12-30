{
const $=s=>document.querySelector(s), calm=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)), ss=(a,b,v)=>{v=clamp((v-a)/(b-a));return v*v*(3-2*v)};
const rs=n=>'₹'+n.toLocaleString('en-IN');

/* ---------- melted chocolate: a small WebGL shader. p 0..1 is how far it has run down ---------- */
const FS=`precision highp float;uniform vec2 r;uniform float p,t,gl;uniform vec3 c;
float h1(float n){return fract(sin(n*91.7)*437.58);}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float map(vec2 q){ // q.x 0..aspect, q.y 0 top .. 1 bottom
 float w=r.x/r.y, base=p*1.75-.42;
 float d=q.y-base-.02*sin(q.x*7./w+t*.6)-.012*sin(q.x*17./w+2.);
 for(int i=0;i<9;i++){float f=float(i);
  float x=(f+.5+.55*(h1(f+3.)-.5))/9.*w, rad=(.026+.03*h1(f+11.))*mix(1.,1.35,smoothstep(.5,1.5,w));
  float len=(.10+.34*h1(f+7.))*smoothstep(0.,.35,p);
  float y=base+len; vec2 a=vec2(q.x-x-.004*sin(q.y*9.+f),q.y-clamp(q.y,base-.2,y));
  float nk=mix(1.,.72,smoothstep(base,y-.05,q.y))+.38*smoothstep(y-.07,y,q.y);
  d=smin(d,length(a)-rad*nk,.05);}
 return d;}
float hgt(vec2 q){float d=map(q);float e=clamp(-d/.05,0.,1.);
 float f=sqrt(1.-(1.-e)*(1.-e))*.05;
 return f+gl*.011*(sin(q.x*9.+sin(q.y*6.-t*.5)*1.6)+sin(q.y*8.-t*.7+sin(q.x*7.)*1.4));}
void main(){vec2 q=vec2(gl_FragCoord.x,r.y-gl_FragCoord.y)/r.y;float d=map(q);float px=1.5/r.y;
 float a=smoothstep(px,-px,d);if(a<=0.){gl_FragColor=vec4(0.);return;}
 vec2 e=vec2(.0025,0.);vec3 n=normalize(vec3(hgt(q-e.xy)-hgt(q+e.xy),hgt(q-e.yx)-hgt(q+e.yx),2.*e.x));
 vec3 l=normalize(vec3(-.45,-.7,.55));float df=clamp(dot(n,l),0.,1.);
 float fl=l.z;float sp=pow(clamp(dot(n,normalize(l+vec3(0.,0.,1.))),0.,1.),70.);
 float win=smoothstep(.36,.42,-n.y)*smoothstep(.62,.5,-n.y)*smoothstep(.5,.1,abs(n.x));
 vec3 cc=mix(c,c*1.25+vec3(.075,.03,.012),gl);vec3 o=cc*(1.+max(df-fl,-.42)*1.25)+vec3(1.,.93,.86)*(sp*.8+win*.42)*gl;
 gl_FragColor=vec4(o*a,a);}`;
function pour(cv){
 const g=cv.getContext('webgl',{premultipliedAlpha:true,antialias:false});if(!g)return null;
 const sh=(k,s)=>{const o=g.createShader(k);g.shaderSource(o,s);g.compileShader(o);return o};
 const P=g.createProgram();g.attachShader(P,sh(g.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));g.attachShader(P,sh(g.FRAGMENT_SHADER,FS));g.linkProgram(P);
 if(!g.getProgramParameter(P,g.LINK_STATUS)){console.log(g.getProgramInfoLog(P));return null}
 g.useProgram(P);g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);g.enableVertexAttribArray(0);g.bindAttribLocation(P,0,'a');g.vertexAttribPointer(g.getAttribLocation(P,'a'),2,g.FLOAT,false,0,0);
 const U=n=>g.getUniformLocation(P,n),u={r:U('r'),p:U('p'),t:U('t'),gl:U('gl'),c:U('c')};
 let q=Math.min(devicePixelRatio||1,1.5),last=0,slow=0;
 return(p,t,rgb,gl=1)=>{const dt=t-last;last=t;if(p>0&&dt<.2){slow=slow*.9+dt*.1;if(slow>.026&&q>.6){q*=.75;slow=0}}const k=q,w=Math.round(cv.clientWidth*k),h=Math.round(cv.clientHeight*k);
  if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
  g.viewport(0,0,w,h);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);if(p<=0)return;
  g.uniform2f(u.r,w,h);g.uniform1f(u.p,p);g.uniform1f(u.t,t);g.uniform1f(u.gl,gl);g.uniform3fv(u.c,rgb);g.drawArrays(g.TRIANGLES,0,3)}}
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);

/* ---------- film: each clip plays once when it comes into view and rests on its last frame ---------- */
const hero=$('#hero'),bits=[...document.querySelectorAll('.float img')],still=calm.matches||navigator.connection?.saveData;
function film(v,last){if(still){v.removeAttribute('preload');v.poster=last;v.preload='none';return}
 let went=false;new IntersectionObserver(([e])=>{if(e.isIntersecting&&!went){went=true;v.play().catch(()=>{went=false})}else if(!e.isIntersecting&&!v.ended&&!v.paused)v.pause(),went=false},{threshold:.35}).observe(v)}
film($('#pourclip'),'img/pour-last.webp');film($('#cookieclip'),'img/cookie-wide-last.webp');
const again=()=>{const v=$('#pourclip');v.currentTime=0;v.play().catch(()=>{})};$('#again').onclick=again;$('#again').hidden=still;$('#pourclip').addEventListener('click',()=>{if($('#pourclip').ended)again()});
let mx=0,my=0,ex=0,ey=0;if(matchMedia('(hover:hover) and (pointer:fine)').matches)addEventListener('pointermove',e=>{mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5},{passive:true});
function drift(now,y){ex+=(mx-ex)*.06;ey+=(my-ey)*.06;bits.forEach((b,i)=>{const d=1+(i*7%5)*.45,t=now/1000;b.style.transform=`translate3d(${ex*-38*d+Math.sin(t*.5+i*2)*7}px,${ey*-30*d-y*.09*d+Math.sin(t*.7+i)*10}px,0) rotate(${Math.sin(t*.3+i*1.7)*16+y*.05*(i%2?-1:1)}deg)`})}
/* on touch screens the food lifts when its card reaches the middle of the screen; with a mouse, on hover (style.css) */
if(!calm.matches){const o=new IntersectionObserver(l=>l.forEach(e=>e.target.classList.toggle('up',e.isIntersecting)),{rootMargin:'-22% 0px -30% 0px',threshold:.4});if(matchMedia('(hover:none)').matches)document.querySelectorAll('.item').forEach(i=>o.observe(i))}
for(const a of document.querySelectorAll('.item'))a.addEventListener('click',()=>{const i=document.getElementById(a.dataset.pick);if(i&&!i.disabled&&!i.checked){i.checked=true;i.dispatchEvent(new Event('change',{bubbles:true}))}});

/* ---------- cheesecakes ---------- */
const M=window.BEES,FL=M.cheesecakes.flavours,SZ=M.cheesecakes.sizes,BS=M.cookies,AD=M.addons,CO=M.popcorn.coats,PP=M.popcorn.pricePer100g;
let S={fl:'dark',sz:'bento',base:'redvelvet',adds:[],coat:'dark',g:1,box:[],who:'',phone:'',when:'',slot:'any',mode:'delivery',address:'',area:'',note:''};
const K=window.KIT;let shop=K.defaults();
const by=(a,i)=>a.find(x=>x.id===i);
const chips=(el,a,type,name,on,price)=>el.insertAdjacentHTML('beforeend',a.map(x=>`<label><input type="${type}" name="${name}" value="${x.id}" id="${name}-${x.id}" ${on(x)?'checked':''}>${x.name}${price?` <small>${price(x)}</small>`:''}</label>`).join(''));

const flav=$('.flav'),sp=pour($('#sauce'));let sT=0,sFrom='#2E140C',sOn=false;
function setFlav(first){const f=by(FL,S.fl);$('#fname').textContent=f.name+' cheesecake';flav.style.color=f.text;
 $('#cake').innerHTML=f.photo?`<img src="${f.photo}" width="800" height="548" alt="${f.name} cheesecake in a foil tray">`:`<svg viewBox="0 0 600 600" role="img" aria-label="Drawing of a ${f.name} cheesecake on a rose china plate">${plateArt('')}<image x="120" y="120" width="360" height="360" href="${f.drawing}"/></svg>`;
 $('#fcap').textContent=f.photo?'':'Drawing, photo coming soon';
 flav.style.setProperty('--sel',f.text);flav.style.setProperty('--selink',f.sauce);
 $('#cprice').textContent=rs(by(SZ,S.sz).price);
 if(first||!sp||calm.matches){flav.style.background=f.sauce;return}
 sT=performance.now();sOn=true;const pc=$('.pic');pc.classList.remove('swap');void pc.offsetWidth;pc.classList.add('swap')}
function sauce(now){if(!sOn)return;const f=by(FL,S.fl),k=(now-sT)/1500,p=1-Math.pow(1-clamp(k),2.2);
 sp(p,now/1000,hex(f.sauce),1-ss(.7,1,k));if(k>=1){flav.style.background=f.sauce;sp(0,now/1000);sOn=false}}

/* ---------- cookies: plate for drawings, after the rose china in the photos ---------- */
function plateArt(id){let o='';const pt=(r,a)=>[300+r*Math.cos(a),300+r*Math.sin(a)];
 const scal=(R,d)=>{let s='';for(let i=0;i<=180;i++){const a=i/180*6.28318,[x,y]=pt(R+d*Math.cos(a*8),a);s+=(i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)}return s+'Z'};
 o+=`<g id="${id}"><path d="${scal(289,7)}" fill="#C08A2E"/><path d="${scal(284,7)}" fill="#fff"/><circle cx="300" cy="300" r="246" fill="none" stroke="#1d1a18" stroke-width="17"/>`;
 for(let i=0;i<84;i++){const[x,y]=pt(246,i/84*6.28318);o+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5" fill="none" stroke="#fff" stroke-width="2"/>`}
 for(let i=0;i<8;i++){const a=i/8*6.28318,[x,y]=pt(246,a),d=a*57.3;
  o+=`<g transform="translate(${x} ${y}) rotate(${d})"><path d="M-20 0q-16 16-6 34M-20 0q-16-16-6-34" stroke="#7da04a" stroke-width="3" fill="none"/><ellipse cx="-24" cy="17" rx="4" ry="8" fill="#8fb558"/><ellipse cx="-24" cy="-17" rx="4" ry="8" fill="#8fb558"/><circle r="17" fill="#EE7F9D"/><circle r="11" cx="-1" cy="1" fill="#F7A9BD"/><path d="M-5 2a6 6 0 1 1 7 5" fill="none" stroke="#D65479" stroke-width="2.500"/><circle cx="-34" r="6" fill="#F7A9BD"/></g>`}
 o+=`<circle cx="300" cy="300" r="196" fill="#F6F1EC"/><circle cx="300" cy="300" r="190" fill="#fff"/></g><ellipse cx="312" cy="318" rx="176" ry="172" fill="#5a2a1a" opacity=".28"/>`;return o}
/* the photo of the chosen cookie; one without a photo yet gets a drawing on the plate */
function setCookie(kind){$('#kprice').textContent=rs(cookieP());if(kind==='adds')return;
 const b=by(BS,S.base),c=$('#ck');
 c.innerHTML=b.photo?`<img src="${b.photo}" alt="${b.name} millet cookie">`:`<svg viewBox="0 0 600 600" role="img" aria-label="Drawing of a ${b.name} cookie on a rose china plate">${plateArt('')}<image x="120" y="120" width="360" height="360" href="img/${b.id}.webp"/></svg>`;
 c.classList.toggle('cut',!!b.cut);$('#kcap').textContent=b.photo?`Shown with ${b.shown}`:'Drawing, photo coming soon';
 if(kind){c.classList.remove('spin');void c.offsetWidth;c.classList.add('spin')}}
const cookieP=()=>by(BS,S.base).price+S.adds.reduce((s,i)=>s+by(AD,i).price,0);

/* ---------- popcorn cookies: circle physics you can poke ---------- */
const bc=$('#balls'),bx=bc.getContext('2d'),pops=$('.pop'),spr={};
for(const c of CO){spr[c.id]=new Image();spr[c.id].src=`img/ball-${c.id}.webp`}
let B=[],bw=0,bh=0,R=30,seen=false,near=false,held=null,rest=0;
const want=()=>Math.min(56,(innerWidth<860?14:22)+(S.g-1)*(innerWidth<860?7:9));
function size(){const k=Math.min(devicePixelRatio||1,2);bw=bc.clientWidth;bh=bc.clientHeight;bc.width=bw*k;bc.height=bh*k;bx.setTransform(k,0,0,k,0,0);R=bw<860?31:44;rest=0}
function fill(){const n=want();while(B.length<n){const i=B.length;B.push({x:bw*(.15+.7*Math.random()),y:-R-Math.random()*bh*.5-(i%14)*R,vx:(Math.random()-.5)*3,vy:2,a:Math.random()*6.28,r:R*(.86+.22*Math.random()),f:0})}if(B.length>n)B.length=n;rest=0}
function balls(){if(!seen||!near||rest>90)return;
 const st=calm.matches?200:1;let mv=0;
 for(let q=0;q<st;q++){for(const b of B){if(b===held)continue;b.vy+=.55;b.vx*=.992;b.x+=b.vx;b.y+=b.vy}
 for(let it=0;it<5;it++){for(let i=0;i<B.length;i++){const a=B[i];
  for(let j=i+1;j<B.length;j++){const b=B[j],dx=b.x-a.x,dy=b.y-a.y,m=a.r+b.r,d2=dx*dx+dy*dy;if(d2>=m*m||!d2)continue;
   const d=Math.sqrt(d2),nx=dx/d,ny=dy/d,o=(m-d)*.5;
   if(a!==held){a.x-=nx*o;a.y-=ny*o}if(b!==held){b.x+=nx*o;b.y+=ny*o}
   const v=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;if(v<0){const I=v*.56;if(a!==held){a.vx+=nx*I;a.vy+=ny*I}if(b!==held){b.vx-=nx*I;b.vy-=ny*I}}}
  if(a.x<a.r){a.x=a.r;a.vx=Math.abs(a.vx)*.4}if(a.x>bw-a.r){a.x=bw-a.r;a.vx=-Math.abs(a.vx)*.4}
  if(a.y>bh-a.r){a.y=bh-a.r;a.vy=-Math.abs(a.vy)*.28;a.vx*=.96}}}}
 bx.clearRect(0,0,bw,bh);
 for(const b of B){const s=Math.hypot(b.vx,b.vy);mv=Math.max(mv,s);if(s>.5)b.a+=b.vx/b.r*.9;bx.save();bx.translate(b.x,b.y);bx.rotate(b.a);bx.drawImage(spr[S.coat],-b.r*1.04,-b.r*1.04,b.r*2.08,b.r*2.08);bx.restore()}
 rest=mv<1.1&&!held?rest+1:0}
const at=e=>{const r=bc.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
bc.addEventListener('pointerdown',e=>{const[x,y]=at(e);const h=B.find(b=>Math.hypot(b.x-x,b.y-y)<b.r*1.2);if(!h)return;
 for(const b of B){const d=Math.hypot(b.x-x,b.y-y);if(d<R*4.2){const k=1-d/(R*4.2);b.vy-=22*k+3;b.vx+=(b.x-x)*.09+(Math.random()-.5)*4}}
 if(e.pointerType==='mouse'){held=h;bc.setPointerCapture(e.pointerId)}rest=0});
bc.addEventListener('pointermove',e=>{if(!held)return;const[x,y]=at(e);held.vx=(x-held.x)*.6;held.vy=(y-held.y)*.6;held.x=x;held.y=y;rest=0});
for(const n of['pointerup','pointercancel'])bc.addEventListener(n,()=>{held=null});
new IntersectionObserver(([e])=>{near=e.isIntersecting;if(e.intersectionRatio>.35&&!seen){seen=true;size();fill()}},{threshold:[0,.36]}).observe(pops);
function setPop(){$('#grams').textContent=S.g*100+'g';$('#pprice').textContent=rs(PP*S.g);if(seen)fill()}

/* ---------- box and order ---------- */
const FIELDS=['who','phone','when','address','area','note'],sum=()=>S.box.reduce((s,i)=>s+i.q*K.item(i.k).p,0),out=i=>K.needs(i.k).some(x=>shop.soldOut.includes(x));
function drawBox(){S.box=S.box.filter(i=>i&&i.q>0&&K.item(i.k));$('#count').textContent=S.box.reduce((s,i)=>s+i.q,0);$('#total').textContent=rs(sum());
 $('#items').innerHTML=S.box.length?S.box.map((i,k)=>{const{n,d,p}=K.item(i.k);return`<li><span>${n}<small>${d}</small>${out(i)?'<small class="bad">Sold out. Please remove it.</small>':''}</span><span class="step"><button data-k="${k}" data-d="-1" aria-label="One less ${n}">−</button><output>${i.q}</output><button data-k="${k}" data-d="1" aria-label="One more ${n}">+</button></span><b>${rs(i.q*p)}</b></li>`}).join(''):'';
 const e=!S.box.length;$('#empty').hidden=$('#emptypic').hidden=!e;$('#items').hidden=$('#sumline').hidden=$('#form').hidden=e;$('#order .two').classList.toggle('none',e);
 keep()}
function keep(){try{localStorage.setItem('bees-box',JSON.stringify({box:S.box,who:S.who,phone:S.phone,address:S.address,area:S.area}))}catch{}}
const firstDay=()=>{let d=K.today(shop.noticeDays);while(shop.closed.includes(d))d=K.add(d,1);return d};
function dayProblem(){const lo=K.today(shop.noticeDays);if(!S.when)return'Pick the date you need it.';if(S.when<lo)return`We need more time. The earliest date is ${K.day(firstDay())}.`;
 if(shop.closed.includes(S.when))return`We can’t take more orders for ${K.day(S.when)}. Please pick another date.`;if(S.when>K.today(180))return'Pick a date within the next 6 months.'}
function missing(){if(!shop.open)return['#paused','We’re not taking orders right now.'];if(!S.box.length)return['#order','Add something to your box first.'];if(S.box.some(out))return['#order','Something in your box is sold out. Remove it to go on.'];
 if(!S.who.trim())return['#who','Tell us your name.'];if(!K.phone(S.phone))return['#phone','Enter a 10-digit Indian mobile number.'];
 const d=dayProblem();if(d)return['#when',d];
 if(S.mode==='delivery'){if(S.address.trim().length<6)return['#address','Enter your full address.'];if(!/[1-9]\d{2}\s?\d{3}\b/.test(S.area))return['#area','Enter your area and 6-digit pincode.']}}
function applyShop(s){shop={...K.defaults(),...s};
 for(const[box,pre]of[['#flavs','cake'],['#bases','cookie'],['#adds','add'],['#coats','pop']])for(const i of document.querySelectorAll(box+' input')){const o=shop.soldOut.includes(pre+':'+i.value);i.disabled=o;i.parentNode.classList.toggle('out',o);if(o&&i.type==='checkbox')i.checked=false}
 for(const a of document.querySelectorAll('.item')){const o=document.getElementById(a.dataset.pick).disabled;a.classList.toggle('gone',o)}
 for(const b of document.querySelectorAll('.quick')){const k=b.dataset.k,o=out({k}),{n,d,p}=K.item(k),w=k.startsWith('cake')?'pastry':k.startsWith('pop')?'100g':'one';b.disabled=o;b.textContent=o?'Sold out':`Add ${w}, ${rs(p)}`;b.setAttribute('aria-label',o?`${n}, sold out`:`Add ${w}, ${n}, ${rs(p)}`)}
 for(const[box,btn]of[['#flavs','#cadd'],['#bases','#kadd'],['#coats','#padd']]){const now=$(box+' :checked');if(now&&now.disabled){const n=$(box+' input:not(:disabled)');if(n){n.checked=true;n.dispatchEvent(new Event('change',{bubbles:true}))}}
  const none=!$(box+' input:not(:disabled)');$(btn).disabled=none;$(btn).textContent=none?'Sold out':'Add to box'}
 const a=[...document.querySelectorAll('#adds :checked')].map(i=>i.value);if(a.join()!==S.adds.join()){S.adds=a;setCookie('adds')}
 if(six.at.some(g=>g&&sixOut(g))){const own=six.own;sixClear();if(!own&&six.seen)sixShow()}drawSix();
 $('#when').min=K.today(shop.noticeDays);$('#when').max=K.today(180);$('#whenhelp').textContent='Earliest date: '+K.day(firstDay());
 $('#paused').hidden=shop.open;$('#paused').textContent=shop.pausedNote||'We’re not taking orders right now. Please check again soon.';$('#send').disabled=!shop.open;
 $('#modes').hidden=!shop.pickup;if(!shop.pickup)S.mode='delivery';$('#addr').hidden=S.mode!=='delivery';
 $('#areas').hidden=!shop.areas;$('#areas').textContent='We deliver to '+shop.areas+'.';drawBox()}
const loadShop=()=>K.get('shop/settings').then(s=>applyShop(s||{})).catch(()=>{});
let tryId='',tryBody='';
function fail(q,text){$('#said').textContent=text;const f=$(q);if(f.matches('input,textarea')){f.setAttribute('aria-invalid','true');f.focus()}else f.scrollIntoView()}
/* the order is already saved when this opens; WhatsApp is only an extra nudge */
function sent(id,wa){const d=$('#sent'),go='order.html#'+id;$('#sentid').textContent=K.code(id);$('#sentwa').href=wa;$('#sentgo').href=go;$('#sentme').hidden=!!K.uid;
 $('#sentwa').onclick=()=>setTimeout(()=>{location.href=go},600);d.oncancel=e=>{e.preventDefault();location.href=go};d.showModal()}
/* logged in customers: fill in what they saved, and put the order in their account */
let ME=null;
if(K.wasIn())ME=import(new URL('me.js',document.baseURI)).then(m=>m.default).then(p=>{if(!p)return;$('#me span').textContent='My orders';$('#me').setAttribute('aria-label','My orders');for(const[k,f]of[['who','name'],['phone','phone'],['address','address'],['area','area']])if(!S[k]&&p[f]){S[k]=p[f];$('#'+k).value=p[f]}keep()}).catch(()=>{});
async function place(){for(const k of FIELDS)$('#'+k).removeAttribute('aria-invalid');$('#direct').hidden=true;
 let m=missing();if(m)return fail(...m);const b=$('#send');b.disabled=true;b.textContent='Placing your order';$('#said').textContent='';
 try{await Promise.all([loadShop(),ME]);b.disabled=true;m=missing();if(m)return fail(...m);
  const del=S.mode==='delivery',o={items:JSON.stringify(S.box.map(i=>({k:i.k,q:i.q,p:K.item(i.k).p}))),total:sum(),date:S.when,slot:S.slot,mode:S.mode},who={name:S.who.trim(),phone:K.phone(S.phone),address:del?S.address.trim():'',area:del?S.area.trim():'',note:S.note.trim(),...(K.uid?{uid:K.uid}:{})};
  // the same order keeps its id, so a retry after a lost connection can't place it twice
  const body=JSON.stringify([o,who]);if(body!==tryBody){tryBody=body;tryId=K.newId()}
  const r=await K.commit([K.create('orders/'+tryId,{...o,...who}),K.create('track/'+tryId,{...o,status:'new'})]);
  if(r!==200&&r!==409){if(r===403){await loadShop();m=missing();if(m)return fail(...m)}throw r}
  const text=K.wa(M.whatsapp,K.orderText({...o,...who},tryId));K.remember(tryId);S.box=[];S.note='';tryBody='';drawBox();sent(tryId,text)}
 catch{$('#said').textContent='Your order wasn’t placed. Check your internet and try again.';$('#direct').hidden=false;$('#direct').href=K.wa(M.whatsapp,K.orderText({items:JSON.stringify(S.box.map(i=>({k:i.k,q:i.q,p:K.item(i.k).p}))),total:sum(),date:S.when,slot:S.slot,mode:S.mode,name:S.who,phone:K.phone(S.phone),address:S.address,area:S.area,note:S.note}))}
 finally{b.disabled=!shop.open;b.textContent='Place order'}}
function put(k,btn){const h=S.box.find(i=>i.k===k);h?h.q=Math.min(50,h.q+1):S.box.push({k,q:1});carry(btn,drawBox)}
function carry(btn,done){const to=$('#box'),hit=()=>{done();to.classList.remove('hit');void to.offsetWidth;to.classList.add('hit')};if(calm.matches)return hit();
 const a=btn.getBoundingClientRect(),b=to.getBoundingClientRect(),v=document.createElementNS('http://www.w3.org/2000/svg','svg');v.setAttribute('class','fly');v.setAttribute('viewBox','-4 0 72 52');v.innerHTML='<use href="#bee" width="64" height="48"/>';document.body.append(v);
 const x0=a.left+a.width/2,y0=a.top,x1=b.left+b.width/2-30,y1=b.top+20,cx=(x0+x1)/2-Math.min(150,innerWidth*.35),cy=(y0+y1)/2,t0=performance.now();
 const go=now=>{const k=clamp((now-t0)/850),e=k*k*(3-2*k),x=(1-e)**2*x0+2*e*(1-e)*cx+e*e*x1,y=(1-e)**2*y0+2*e*(1-e)*cy+e*e*y1+Math.sin(k*18)*6,dx=2*(1-e)*(cx-x0)+2*e*(x1-cx);
  v.style.transform=`translate(${x-29}px,${y-22}px) scaleX(${dx<0?-1:1})`;if(k<1)requestAnimationFrame(go);else{v.remove();hit()}};requestAnimationFrame(go)}

/* ---------- box of six: fills itself once to show how it works, until the customer takes over ---------- */
const GB=M.giftBox,gs=$('.six'),six={at:Array(6).fill(null),own:false,run:0,gl:null,seen:false},sixOut=g=>out({k:g.item});
$('#sixes').innerHTML=GB.map((g,i)=>{const{n,d,p}=K.item(g.item),t=by(BS,g.item.split(':')[1]).name;return`<li data-i="${i}"><button class="face" data-d="1" tabindex="-1" aria-hidden="true"><img src="img/box-${g.pic}.webp" width="260" height="260" loading="lazy" alt=""></button><p class="what"><b>${t}</b>${d?d[0].toUpperCase()+d.slice(1).replace(', ',' and '):'Just as it is'}</p><div class="row"><span class="price">${rs(p)}</span><span class="step"><button data-d="-1" aria-label="One less, ${n}${d?', '+d:''}">−</button><output>0</output><button data-d="1" aria-label="One more, ${n}${d?', '+d:''}">+</button></span></div></li>`}).join('');
function drawSix(){const n=six.at.filter(Boolean).length,full=n===6,sum=six.at.reduce((s,g)=>s+(g?K.item(g.item).p:0),0);
 [...$('#sixes').children].forEach((li,i)=>{const g=GB[i],q=six.at.filter(x=>x===g).length,o=sixOut(g),[face,less,more]=li.querySelectorAll('button');li.classList.toggle('on',q>0);li.classList.toggle('gone',o);
  li.querySelector('output').textContent=q;li.querySelector('.price').textContent=o?'Sold out':rs(K.item(g.item).p);less.disabled=!q;face.disabled=more.disabled=o||(six.own&&full)});
 $('#dots').innerHTML=six.at.filter(Boolean).map(g=>`<img src="img/box-${g.pic}.webp" alt="">`).join('')+'<i></i>'.repeat(6-n);
 $('#sixn b').textContent=n?`${n} cookie${n>1?'s':''}`:'Up to 6 cookies';$('#sixno').hidden=!n;const b=$('#sixadd');b.disabled=!n||!six.own&&!full;b.textContent='Add to Cart'+(n?', '+rs(sum):'')}
function sixPut(g){const i=six.at.indexOf(null);if(i<0)return;six.at[i]=g;six.gl?.put(i,g.pic,calm.matches);const li=$('#sixes').children[GB.indexOf(g)];li.classList.add('tap');setTimeout(()=>li.classList.remove('tap'),260);drawSix()}
function sixTake(i){six.at[i]=null;six.gl?.take(i,calm.matches);drawSix()}
function sixClear(){six.run++;six.at.forEach((g,i)=>g&&sixTake(i))}
/* same rhythm as cookies being picked by hand: one about every 0.9 seconds */
function sixShow(){if(six.own||!six.gl)return;sixClear();const list=GB.filter(g=>!sixOut(g));if(!list.length)return;const me=six.run;
 if(calm.matches){for(let i=0;i<6;i++)sixPut(list[i%list.length]);return}
 for(let i=0;i<6;i++)setTimeout(()=>{if(me===six.run)sixPut(list[i%list.length])},420+i*920)}
function sixOwn(){if(six.own)return false;six.own=true;$('#sixn').setAttribute('aria-live','polite');sixClear();return true}
$('#sixes').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const g=GB[b.closest('li').dataset.i];
 if(b.dataset.d==='1'){sixOwn();sixPut(g)}else{const i=six.at.lastIndexOf(g);six.own=true;six.run++;if(i>=0)sixTake(i);if(b.disabled)b.parentNode.lastElementChild.focus()}});
$('#sixno').onclick=()=>{if(!sixOwn())sixClear();$('#sixes .step button:last-child:not(:disabled)')?.focus({preventScroll:true})};
$('#sixadd').onclick=e=>{const b=e.currentTarget,picks=six.at.filter(Boolean);if(!picks.length)return;carry(b,()=>{for(const g of picks){const h=S.box.find(i=>i.k===g.item);h?h.q=Math.min(50,h.q+1):S.box.push({k:g.item,q:1})}drawBox()});six.own=true;sixClear();b.textContent='Added to cart';clearTimeout(six.said);six.said=setTimeout(drawSix,1800)};
new IntersectionObserver(([e],o)=>{if(!e.isIntersecting)return;o.disconnect();
 import(new URL('box.js',document.baseURI)).then(m=>m.default($('#gift'),{name:'Bee’s Subtly Sweet',line:'Baked at home in Chennai',skins:Object.fromEntries(GB.map(g=>[g.pic,`img/tex-${g.pic}.webp`]))})).then(gl=>{six.gl=gl;gs.classList.add('live');six.at.forEach((g,i)=>g&&gl.put(i,g.pic,true));if(six.seen)sixShow()})
 .catch(()=>{$('#giftpic').src='img/gift-full.webp'})},{rootMargin:'900px 0px'}).observe(gs);
new IntersectionObserver(([e])=>{if(e.isIntersecting===six.seen)return;six.seen=e.isIntersecting;if(six.own)return;if(six.seen)sixShow();else six.run++},{threshold:.5}).observe($('.gift'));

/* ---------- wiring ---------- */
function start(saved){let old;try{old=JSON.parse(localStorage.getItem('bees-box'))}catch{}
 if(saved&&saved.box)S={...S,...saved};else if(old&&Array.isArray(old.box))S={...S,...old};
 chips($('#flavs'),FL,'radio','flavour',x=>x.id===S.fl);chips($('#sizes'),SZ,'radio','size',x=>x.id===S.sz,x=>rs(x.price));
 chips($('#bases'),BS,'radio','base',x=>x.id===S.base,x=>rs(x.price));chips($('#adds'),AD,'checkbox','addon',x=>S.adds.includes(x.id),x=>'+ '+rs(x.price));
 chips($('#coats'),CO,'radio','coat',x=>x.id===S.coat);
 chips($('#slots'),K.slots,'radio','slot',x=>x.id===S.slot);chips($('#modes'),K.modes,'radio','mode',x=>x.id===S.mode);
 for(const k of FIELDS){$('#'+k).value=S[k]||'';$('#'+k).addEventListener('input',e=>{S[k]=e.target.value;$('#said').textContent='';e.target.removeAttribute('aria-invalid');keep()})}
 $('#when').addEventListener('change',()=>{const p=S.when&&dayProblem();if(p){$('#said').textContent='';$('#when').setAttribute('aria-invalid','true')}$('#whenhelp').textContent=p||'Earliest date: '+K.day(firstDay())});
 $('#slots').addEventListener('change',e=>{S.slot=e.target.value});$('#modes').addEventListener('change',e=>{S.mode=e.target.value;$('#addr').hidden=S.mode!=='delivery'});
 $('#flavs').addEventListener('change',e=>{S.fl=e.target.value;setFlav()});
 $('#sizes').addEventListener('change',e=>{S.sz=e.target.value;$('#cprice').textContent=rs(by(SZ,S.sz).price)});
 $('#bases').addEventListener('change',e=>{S.base=e.target.value;setCookie('base')});
 $('#adds').addEventListener('change',()=>{S.adds=[...document.querySelectorAll('#adds :checked')].map(i=>i.value);setCookie('adds')});
 $('#coats').addEventListener('change',e=>{S.coat=e.target.value;for(const b of B){b.vy-=5+Math.random()*7;b.vx+=(Math.random()-.5)*5}rest=0});
 $('#less').onclick=()=>{S.g=Math.max(1,S.g-1);setPop()};$('#more').onclick=()=>{S.g=Math.min(10,S.g+1);setPop()};
 for(const b of document.querySelectorAll('.quick'))b.onclick=()=>put(b.dataset.k,b);
 $('#cadd').onclick=e=>put(`cake:${S.fl}:${S.sz}`,e.currentTarget);
 $('#kadd').onclick=e=>put(`cookie:${S.base}:${AD.filter(a=>S.adds.includes(a.id)).map(a=>a.id).join('.')}`,e.currentTarget);
 $('#padd').onclick=e=>put(`pop:${S.coat}:${S.g}`,e.currentTarget);
 $('#items').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const i=S.box[b.dataset.k];i.q=Math.min(50,i.q+ +b.dataset.d);if(i.q<1)S.box.splice(b.dataset.k,1);drawBox()});
 $('#form').addEventListener('submit',e=>{e.preventDefault();place()});
 const mine=K.mine();if(mine.length){$('#mine').hidden=false;$('#mine').innerHTML=`<a href="order.html#${mine[0]}">See your last order, ${K.code(mine[0])}</a>`}
 if(M.fssai){$('#fssai').hidden=false;$('#fssai').textContent='FSSAI registration '+M.fssai}
 setFlav(true);setCookie();setPop();drawSix();applyShop({});loadShop();document.addEventListener('visibilitychange',()=>{if(!document.hidden)loadShop()});requestAnimationFrame(loop)}
window.claude?.hot?.snapshot?.(()=>S);

let lastY=0,lw=innerWidth;addEventListener('resize',()=>{if(innerWidth!==lw){lw=innerWidth;if(seen){size();fill()}}});
function loop(now){const vh=innerHeight,y=scrollY;
 if(y<vh*1.1&&!calm.matches)drift(now,y);
 if(Math.abs(y-lastY)>6){document.body.classList.toggle('down',y>lastY&&y>vh*.5);lastY=y}
 document.body.classList.toggle('quiet',$('#order').getBoundingClientRect().top<vh*.35);
 sauce(now);balls();requestAnimationFrame(loop)}
const hot=window.claude?.hot;hot?.ready?hot.ready(start):start(hot?.data);
}
