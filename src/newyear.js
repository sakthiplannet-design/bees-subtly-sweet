/* New Year homepage. It switches and ends by itself on Chennai time, also on a page that is already open.
   To see another moment, open the site with ?ny=eve, ?ny=midnight, ?ny=day, ?ny=end or ?ny=after. */
{
const START=Date.parse('2026-12-31T00:00:00+05:30'); // only a countdown, no wish yet
const MIDNIGHT=Date.parse('2027-01-01T00:00:00+05:30'); // changes to "Happy New Year 2027"
const END=Date.parse('2027-01-02T00:00:00+05:30'); // back to the normal homepage

const seen={eve:MIDNIGHT-5*36e5,midnight:MIDNIGHT-8e3,day:MIDNIGHT+9*36e5,end:END-8e3,after:END+6e4}[new URLSearchParams(location.search).get('ny')];
const shift=seen?seen-Date.now():0,now=()=>Date.now()+shift,on=()=>now()>=START&&now()<END;
if(on()){
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches,root=document.documentElement,theme=document.querySelector('meta[name=theme-color]'),oldTheme=theme.content;
root.classList.add('ny');theme.content='#1C0719';
document.currentScript.insertAdjacentHTML('afterend',`<section class="nyear" id="newyear" aria-labelledby="nytitle"><canvas class="nysky" aria-hidden="true"></canvas>
<div class="nysay"><h1 id="nytitle">The New Year is almost here</h1>
<p class="nycount" role="timer" aria-label="Time left until midnight in Chennai"><span><b></b>hours</span><span><b></b>minutes</span><span><b></b>seconds</span></p>
<p class="nywish">Celebrate this New Year and all the festive occasions with something subtly sweet.</p>
<p class="go"><a class="add" href="#menu">See the menu</a><button class="again" type="button">Light a firework</button></p></div>
<div class="nytreat"><img src="img/newyear-cake.webp" width="760" height="1105" alt="Two-tier New Year cake with pink roses, gold leaf and three lit sparklers"><img class="lit" src="img/newyear-cake.webp" width="760" height="1105" alt=""></div>
<canvas class="nyfront" aria-hidden="true"></canvas><div class="nyflash" aria-hidden="true"></div></section>`);
const el=document.getElementById('newyear'),$=s=>el.querySelector(s),sky=$('.nysky'),front=$('.nyfront'),lit=$('.lit'),treat=$('.nytreat'),count=$('.nycount');
const g=sky.getContext('2d'),f=front.getContext('2d'),film=document.createElement('canvas'),fx=film.getContext('2d');
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),pick=a=>a[Math.random()*a.length|0],TAU=Math.PI*2;
let W=0,H=0,q=1,hz=0,tb=0,small=true,day=false,gone=false,T=0;

/* ---------- fireworks: shells climb from the sea, open as a sphere of stars, slow down in the air and fall ---------- */
const GOLD='255,196,92',COL=[GOLD,'255,122,150','255,226,178','255,92,92','206,150,255','255,158,84','146,232,205'];
let shells=[],bursts=[],smoke=[],glow=0,next=.3,finale=0;
const shell=(x=rnd(.07,.93)*W,y=rnd(.07,.38)*H)=>{if(shells.length+bursts.length<(small?13:20))shells.push({x:x+rnd(-.05,.05)*W,y:hz,tx:x,ty:y,x0:0,u:0,d:rnd(.95,1.3),w:rnd(6)})};
function open(x,y){const R=rnd(.62,1.1)*Math.min(H*.25,W*.4),kind=pick(['peony','peony','two','willow','ring','heart']),c=kind==='willow'?GOLD:pick(COL),k=kind==='willow'?1.25:2,n=(small?70:110)*(kind==='willow'?.8:1)|0,s=[];
 const tilt=rnd(-.5,.5),lean=rnd(.35,.9);
 for(let i=0;i<n;i++){let vx,vy,m=1;
  if(kind==='heart'){const a=i/n*TAU;vx=Math.sin(a)**3;vy=-(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/16;m=rnd(.97,1.03)}
  else if(kind==='ring'&&i<n*.6){const a=i/n/.6*TAU,p=Math.cos(a),r=Math.sin(a)*lean;vx=p*Math.cos(tilt)-r*Math.sin(tilt);vy=p*Math.sin(tilt)+r*Math.cos(tilt);m=rnd(.98,1.05)}
  else{const z=rnd(-1,1),a=rnd(TAU),r=Math.sqrt(1-z*z);vx=r*Math.cos(a);vy=r*Math.sin(a);m=(kind==='ring'||kind==='two'&&i%3===0?.45:1)*rnd(.86,1.06)*(1+z*.12)}
  s.push({x,y,vx:vx*R*k*m,vy:vy*R*k*m,l:rnd(.72,1),in:kind==='two'&&i%3===0||kind==='ring'&&i>=n*.6})}
 bursts.push({s,c,c2:pick(COL),k,x,y,R,t:0,life:kind==='willow'?3:rnd(1.6,2.1),fall:kind==='willow'?.085:.05,spark:Math.random()<.5});
 for(let i=0;i<3;i++)smoke.push({x:x+rnd(-.3,.3)*R,y:y+rnd(-.3,.3)*R,r:R*rnd(.5,.8),t:0,c});glow=Math.min(1,glow+.65)}
function fly(dt){ // moves everything and adds this moment's light to the film, which fades and so leaves trails
 fx.globalCompositeOperation='destination-out';fx.fillStyle=`rgba(0,0,0,${1-Math.exp(-dt*6.5)})`;fx.fillRect(0,0,W,H);fx.globalCompositeOperation='lighter';fx.lineCap='round';
 shells=shells.filter(s=>{const px=s.px??s.x,py=s.py??s.y;s.u+=dt/s.d;const e=1-(1-Math.min(1,s.u))**2,x=s.x+(s.tx-s.x)*e+Math.sin(s.u*14+s.w)*1.4,y=s.y+(s.ty-s.y)*e;
  fx.strokeStyle=`rgba(255,206,130,${.85-.5*s.u})`;fx.lineWidth=2;fx.beginPath();fx.moveTo(px,py);fx.lineTo(x,y);fx.stroke();
  fx.fillStyle='rgba(255,170,80,.5)';for(let i=0;i<2;i++)fx.fillRect(x+rnd(-2.5,2.5),y+rnd(12),1.2,1.2);
  s.px=x;s.py=y;if(s.u>=1){open(x,y);return false}return true});
 bursts=bursts.filter(b=>{b.t+=dt;const u=b.t/b.life,d=Math.exp(-b.k*dt),A=new Path2D,B=new Path2D;
  for(const s of b.s){const x=s.x,y=s.y;s.vx*=d;s.vy=s.vy*d+H*b.fall*dt*1.6;s.x+=s.vx*dt;s.y+=s.vy*dt;if(u>s.l||u>.55&&b.spark&&Math.random()<.5)continue;const p=s.in?B:A;p.moveTo(x,y);p.lineTo(s.x+.1,s.y)}
  const a=Math.max(0,1-u)**.8,hot=Math.max(0,1-b.t*5);
  for(const[p,c]of[[A,b.c],[B,b.c2]]){fx.strokeStyle=`rgba(${c},${a*.28})`;fx.lineWidth=5;fx.stroke(p);fx.strokeStyle=`rgba(${c},${a})`;fx.lineWidth=1.9;fx.stroke(p);if(hot||b.spark&&u>.55){fx.strokeStyle=`rgba(255,250,235,${hot||a})`;fx.lineWidth=1.5;fx.stroke(p)}}
  return u<1})}
const ball=(c,x,y,r,rgb,a)=>{const o=c.createRadialGradient(x,y,0,x,y,r);o.addColorStop(0,`rgba(${rgb},${a})`);o.addColorStop(.35,`rgba(${rgb},${a*.38})`);o.addColorStop(1,`rgba(${rgb},0)`);c.fillStyle=o;c.fillRect(x-r,y-r,2*r,2*r)};
let stars=[],shore=[];
function paint(dt){g.setTransform(q,0,0,q,0,0);g.clearRect(0,0,W,H);g.save();g.beginPath();g.rect(0,0,W,hz);g.clip();
 for(const s of stars){g.fillStyle=`rgba(255,240,222,${s.a*(.65+.35*Math.sin(T*s.f+s.x))})`;g.fillRect(s.x,s.y,s.r,s.r)}
 smoke=smoke.filter(s=>{s.t+=dt;s.x+=dt*7;s.r+=dt*9;const a=.13*Math.min(1,s.t*3)*(1-s.t/4.5);if(a>0)ball(g,s.x,s.y,s.r,s.c,a);return s.t<4.5});
 g.globalCompositeOperation='lighter';for(const b of bursts){const a=Math.exp(-b.t*2.6);if(a>.03){ball(g,b.x,b.y,b.R*2.4,b.c,a*.34);if(b.t<.25)ball(g,b.x,b.y,b.R*.5,'255,246,225',1-b.t*4)}}
 g.drawImage(film,0,0,W,H);g.restore();
 // the sea mirrors the sky in thin strips that sway more the nearer they are
 g.save();g.globalCompositeOperation='lighter';const step=small?3:4,k=hz*.86/(tb-hz);
 for(let y=hz;y<tb;y+=step){const d=(y-hz)/(tb-hz),sy=Math.max(0,hz-(y-hz)*k-step*k),ox=Math.sin(y*.55+T*2.6)*(1.5+d*9)+Math.sin(y*.21-T*1.7)*d*7;g.globalAlpha=.85-.35*d;g.drawImage(film,0,sy*q,film.width,step*k*q,ox,y,W,step)}
 g.globalAlpha=1;for(const b of bursts){const a=Math.exp(-b.t*2.2);if(a>.04){g.save();g.beginPath();g.rect(0,hz,W,tb-hz);g.clip();g.translate(b.x,hz+(hz-b.y)/k);g.scale(1,.45);ball(g,0,0,b.R*2,b.c,a*.42);g.restore()}}
 for(const s of shore){const a=.55+.45*Math.sin(T*s.f+s.x);g.fillStyle=`rgba(255,214,140,${a})`;g.fillRect(s.x,hz-s.r-1,s.r,s.r);g.fillStyle=`rgba(255,190,120,${a*.3})`;g.fillRect(s.x-1+Math.sin(T*3+s.x)*1.5,hz+2,s.r+1,s.r*5)}
 g.restore();if(day)party(dt)}

/* ---------- after midnight: foil confetti and pieces from the kitchen float down ---------- */
const FOIL=['#FFD67A','#F3A9B8','#FFF3DC','#E8607A','#F0A24E'];let foil=[],bits=[];
const pics=['choc','hazel','berry','white','shard'].map(n=>{const i=new Image;i.dataset.n=n;return i});
const scrap=y=>({x:rnd(W),y,w:rnd(5,10),h:rnd(8,15),v:rnd(38,85),a:rnd(TAU),s:rnd(-3,3),p:rnd(TAU),c:pick(FOIL)});
function party(dt){const n=small?34:70;while(foil.length<n)foil.push(scrap(rnd(-H*.9,0)));while(bits.length<(small?4:8))bits.push({x:rnd(W),y:rnd(-H,-40),r:rnd(20,small?34:46),v:rnd(50,80),a:rnd(TAU),s:rnd(-1,1),i:pick(pics)});
 for(const c of foil){c.y+=c.v*dt;c.p+=dt*3.4;c.a+=c.s*dt;c.x+=Math.sin(c.p*.6)*24*dt;if(c.y>tb+10){if(foil.length>n){c.dead=1;continue}Object.assign(c,scrap(-20))}
  const t=Math.cos(c.p);g.save();g.translate(c.x,c.y);g.rotate(c.a);g.scale(1,Math.max(.12,Math.abs(t)));g.fillStyle=c.c;g.fillRect(-c.w/2,-c.h/2,c.w,c.h);g.fillStyle=t>0?`rgba(255,255,255,${Math.max(0,t-.6)*1.5})`:'rgba(60,10,30,.28)';g.fillRect(-c.w/2,-c.h/2,c.w,c.h);g.restore()}
 foil=foil.filter(c=>!c.dead);
 for(const b of bits){b.y+=b.v*dt;b.a+=b.s*dt;if(b.y>tb+40){b.y=-50;b.x=rnd(W);b.i=pick(pics)}if(!b.i.naturalWidth)continue;g.save();g.globalAlpha=Math.min(1,Math.max(0,(tb+30-b.y)/60));g.translate(b.x,b.y);g.rotate(b.a);g.drawImage(b.i,-b.r/2,-b.r/2,b.r,b.r*b.i.naturalHeight/b.i.naturalWidth);g.restore()}}

/* ---------- sparklers on the cake, and after midnight sparks along the edges of 2027 ---------- */
let sparks=[],edge=[],tips=[];
const STICKS=[[.665,.262,.02],[.725,.25,.17],[.785,.262,.34]];
function spark(x,y,v,l,r=1.3,up=0){const a=rnd(TAU),m=v*Math.sqrt(rnd(.12,1));sparks.push({x,y,vx:Math.cos(a)*m,vy:Math.sin(a)*m-up,t:0,l:l*rnd(.5,1),r,fork:Math.random()<.22})}
function twinkle(dt){f.setTransform(q,0,0,q,0,0);f.clearRect(0,0,W,H);const S=small?.75:1.1;
 for(const[bx,by,x,y]of tips){const o=f.createLinearGradient(bx,by,x,y);o.addColorStop(0,'#8d8078');o.addColorStop(.45,'#cbbfb2');o.addColorStop(.6,'#4b3a35');o.addColorStop(1,'#ffcf7a');f.strokeStyle=o;f.lineWidth=2.2*S;f.beginPath();f.moveTo(bx,by);f.lineTo(x,y);f.stroke()}
 f.globalCompositeOperation='lighter';
 for(const[,,x,y]of tips){const n=dt*(small?170:260);for(let i=0;i<n;i++)if(Math.random()<n-i)spark(x,y,rnd(170,430)*S,.42);
  ball(f,x,y,58*S*rnd(.88,1.12),'255,176,84',.55);ball(f,x,y,15*S,'255,252,240',1)}
 if(edge.length)for(let i=0;i<(small?2:4);i++)if(Math.random()<dt*55){const[x,y]=pick(edge);spark(x,y,95,.6,1.1,10);ball(f,x,y,9,'255,240,205',.9)}
 f.lineCap='round';const lots=[];
 for(const s of sparks){s.t+=dt;const d=Math.exp(-(s.drag||3.6)*dt);s.vx*=d;s.vy=s.vy*d+(s.g||190)*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;const u=s.t/s.l;if(u>=1)continue;
  if(s.fork&&u>.5){s.fork=false;for(let i=0;i<3;i++)lots.push({x:s.x,y:s.y,vx:s.vx*.4+rnd(-60,60),vy:s.vy*.4+rnd(-60,60),t:0,l:.16,r:.9})}
  const a=1-u,m=.034;f.strokeStyle=u<.35?`rgba(255,246,218,${a})`:`rgba(255,${190-70*u|0},${100-60*u|0},${a})`;f.lineWidth=s.r*S;f.beginPath();f.moveTo(s.x-s.vx*m,s.y-s.vy*m);f.lineTo(s.x,s.y);f.stroke()}
 sparks=sparks.filter(s=>s.t<s.l).concat(lots);f.globalCompositeOperation='source-over'}

function measure(){W=el.clientWidth;H=el.clientHeight;small=innerWidth<860;q=Math.min(devicePixelRatio||1,small?1.75:1.5)*cut;for(const c of[sky,front,film]){c.width=W*q;c.height=H*q}fx.setTransform(q,0,0,q,0,0);
 const cs=getComputedStyle(el);hz=H*parseFloat(cs.getPropertyValue('--hz'))/100;tb=H*parseFloat(cs.getPropertyValue('--tb'))/100;
 stars=Array.from({length:small?60:130},()=>({x:rnd(W),y:rnd(H*.5),r:rnd(.7,1.9),a:rnd(.25,.85),f:rnd(.6,2.4)}));shore=Array.from({length:small?18:44},()=>({x:rnd(W),r:rnd(1,2.4),f:rnd(.4,2)}));
 const o=el.getBoundingClientRect(),r=treat.getBoundingClientRect(),X=r.left-o.left,Y=r.top-o.top,w=r.width,h=r.height;
 tips=STICKS.map(([x,y,t])=>{const bx=X+x*w,by=Y+y*h,L=w*.33;return[bx,by,bx+Math.sin(t)*L,by-Math.cos(t)*L]});
 edge=[];if(day){const year=$('h1 span'),b=year.getBoundingClientRect(),c=document.createElement('canvas'),k=c.getContext('2d',{willReadFrequently:true}),s=getComputedStyle(year),range=document.createRange();range.selectNodeContents(year);const t=range.getBoundingClientRect();c.width=Math.ceil(t.width);c.height=Math.ceil(b.height);k.font=`${s.fontSize} ${s.fontFamily}`;k.letterSpacing=s.letterSpacing;const m=k.measureText('2027');k.fillText('2027',0,(c.height+m.fontBoundingBoxAscent-m.fontBoundingBoxDescent)/2);
  const D=k.getImageData(0,0,c.width,c.height).data,at=(x,y)=>D[(y*c.width+x)*4+3]>120;for(let y=2;y<c.height-2;y+=2)for(let x=2;x<c.width-2;x+=2)if(at(x,y)&&!(at(x-2,y)&&at(x+2,y)&&at(x,y-2)&&at(x,y+2)))edge.push([t.left-o.left+x,b.top-o.top+y])}}
let cut=1,slow=0;

/* ---------- the switch at midnight and the end ---------- */
function newDay(live){
 day=true;el.classList.add('nyday');count.remove();$('h1').innerHTML='Happy New Year <span>2027</span>';for(const i of pics)i.src=`img/f-${i.dataset.n}.webp`;
 measure();if(live&&!calm){for(let i=0;i<(small?420:800)&&edge.length;i++){const[x,y]=pick(edge);spark(x,y,rnd(120,620),2.1,1.7,60);const s=sparks.at(-1);s.drag=1.7;s.g=150;s.fork=false}
  $('.nyflash').classList.add('on');finale=11;next=0}
 if(live&&!calm)for(let i=0;i<(small?90:190);i++)foil.push(scrap(rnd(-H*.5,H*.1)));if(calm)picture()}
function finish(){gone=true;clearInterval(clock);el.remove();root.classList.remove('ny');theme.content=oldTheme}
function check(){const t=now();if(t>=END)return finish();if(t>=MIDNIGHT){if(!day)newDay(t-MIDNIGHT<5e3);return}
 const s=Math.ceil((MIDNIGHT-t)/1e3);[s/3600,s/60%60,s%60].forEach((n,i)=>{count.children[i].firstChild.textContent=String(n|0).padStart(2,'0')});count.classList.toggle('soon',s<=10)}
/* for people who ask for less motion: one still picture instead of the animation */
function picture(){shells=[];bursts=[];smoke=[];sparks=[];fx.clearRect(0,0,W,H);open(W*.2,H*.13);open(W*.8,H*.2);open(W*.55,H*.09);for(let i=0;i<48;i++)fly(1/60);foil=[];for(let i=0;i<24;i++)foil.push(scrap(rnd(tb)));for(let i=0;i<20;i++)twinkle(1/60);paint(0);lit.style.opacity=.3}

let last=0,near=true;
function frame(t){if(gone)return;requestAnimationFrame(frame);const dt=Math.min(.05,(t-last)/1e3);last=t;if(!near||!dt)return;T+=dt;
 slow=slow*.95+dt*.05;if(T>2&&slow>.03&&cut>.55){cut*=.75;slow=0;measure()}
 finale=Math.max(0,finale-dt);if((next-=dt)<0){shell();if(day&&Math.random()<.3)shell();next=finale?rnd(.12,.34):day?rnd(.5,1.2):rnd(2.2,4.5)}
 glow*=Math.exp(-dt*3.2);lit.style.opacity=Math.min(.8,.16+glow*.6+rnd(.07));fly(dt);paint(dt);twinkle(dt)}
const clock=setInterval(check,250);check();
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!gone)check()});
const go=()=>{if(gone)return;measure();if(calm)return picture();if(day){shell(W*.24,H*.14);shell(W*.8,H*.2)}requestAnimationFrame(t=>{last=t;frame(t)});new IntersectionObserver(([e])=>{near=e.isIntersecting}).observe(el)};
(document.fonts?.load?document.fonts.load('40px Gloock','2027').catch(()=>{}):Promise.resolve()).then(go);
let ow=innerWidth,oh=innerHeight;addEventListener('resize',()=>{if(gone||innerWidth===ow&&Math.abs(innerHeight-oh)<130)return;ow=innerWidth;oh=innerHeight;measure();if(calm)picture()});
$('.again').hidden=calm;$('.again').onclick=e=>{e.stopPropagation();shell()};
if(!calm)el.addEventListener('click',e=>{if(e.target.closest('a'))return;const o=el.getBoundingClientRect(),y=e.clientY-o.top;if(y<hz)shell(e.clientX-o.left,Math.max(40,y))});
}}
