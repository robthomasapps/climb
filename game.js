{
const $=id=>document.getElementById(id), cv=$('cv'), ctx=cv.getContext('2d');
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const CATS={places:'Places',sport:'Sport','tech-culture':'Tech and culture',money:'Money',music:'Music','film-tv':'Film and TV','food-drink':'Food and drink',history:'History'};
let LISTS=[];const PACK=70413;

// ---------------------------------------------------------------- saved on this device: best score and everyone who sat down
const store={get(k,d){try{return JSON.parse(localStorage.getItem('climb-'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('climb-'+k,JSON.stringify(v))}catch{}}};
let best=store.get('best',{n:0,pts:0}), fallen=store.get('fallen',[]), recent=store.get('recent',[]), sound=store.get('sound',true), daily=store.get('daily',null);
if(!store.get('v2',0)){best.pts=0;store.set('v2',1)}     // points were counted the other way round before
if(!store.get('v3',0)){const turn=c=>{if(c&&c.n>0&&c.pts>0)c.pts=110*c.n-c.pts};turn(best);fallen.forEach(turn);turn(daily);const t=store.get('top',null);if(t){t.forEach(turn);store.set('top',t.sort((a,b)=>b.n-a.n||b.pts-a.pts))}
  store.set('best',best);store.set('fallen',fallen);if(daily)store.set('daily',daily);store.set('v3',1)}     // and now the other way again: #10 is worth the most
const NEAR=15;                                         // the lowest rank that a save still catches
// Your ten best climbs. The higher shelf wins, points break ties, and whoever got there first keeps the place.
const byClimb=(a,b)=>b.n-a.n||b.pts-a.pts;
let tops=store.get('top',null);
if(!tops){                                                 // rebuilt once from the climbs still sitting on the shelves
  tops=fallen.filter(f=>f.n>0&&!(f.n===best.n&&best.pts&&f.pts>best.pts)).map(f=>({n:f.n,pts:f.pts||0,t:0}));
  if(best.n&&!tops.some(c=>c.n===best.n&&c.pts>=best.pts))tops.push({n:best.n,pts:best.pts,t:0});
  tops=tops.sort(byClimb).slice(0,10);store.set('top',tops)}
if(tops[0])best={n:tops[0].n,pts:tops[0].pts};
const KEEP=5;fallen=fallen.slice(-KEEP);              // only the last few climbs stay sitting on the shelves
let pace=store.get('pace','15'), limit=30;             // clock for a free climb: '30', '15' or 'fast' (30 falling to 15 by shelf 10)
const secondsFor=i=>isDaily?30:pace==='fast'?Math.round(Math.max(15,30-i*1.5)):+pace;

// ---------------------------------------------------------------- sound, all synthesised
let ac=null;
function wake(){if(!sound)return;try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume().catch(()=>{})}catch{}}
function tone(f,d=.2,{type='sine',v=.2,at=0,to=0}={}){if(!sound||!ac)return;const o=ac.createOscillator(),g=ac.createGain(),n=ac.currentTime+at;o.type=type;o.frequency.setValueAtTime(f,n);if(to)o.frequency.exponentialRampToValueAtTime(to,n+d);g.gain.setValueAtTime(.0001,n);g.gain.exponentialRampToValueAtTime(v,n+.008);g.gain.exponentialRampToValueAtTime(.0001,n+d);o.connect(g).connect(ac.destination);o.start(n);o.stop(n+d+.03)}
const mar=(f,at=0,v=.24)=>{tone(f,.42,{v,at});tone(f*4,.1,{v:v*.3,at})};      // marimba
const SC=[0,2,4,7,9], note=n=>262*2**((SC[n%5]+12*Math.min(3,Math.floor(n/5)))/12);
const fx={key(){tone(900+Math.random()*200,.03,{type:'triangle',v:.05})},wind(){tone(170,.3,{type:'triangle',v:.12,to:330})},boing(){tone(230,.24,{v:.2,to:720})},
 land(n,r){tone(120,.1,{type:'triangle',v:.35,to:60});mar(note(n),.03);mar(note(n+2),.11);if(r>=7)mar(note(n+4),.19);if(r===10)[5,6,7,9].forEach((k,i)=>mar(note(n+k),.27+i*.08))},
 bonk(){tone(210,.13,{type:'square',v:.13,to:70});tone(1250,.22,{v:.1})},cling(){tone(520,.12,{type:'triangle',v:.2,to:880});[0,.13,.26,.39].forEach(a=>tone(700,.07,{type:'triangle',v:.08,at:a,to:560}))},
 sad(){[[311,0],[294,.24],[277,.48]].forEach(([f,a])=>tone(f,.22,{type:'sawtooth',v:.07,at:a}));tone(262,.8,{type:'sawtooth',v:.08,at:.72,to:233})},
 roll(r){tone(330*2**((r-1)/9*1.5),.09,{type:'triangle',v:.13+(r-1)*.012});tone(1500,.02,{type:'square',v:.03})},
 hit(r){const q=r;if(r===10){tone(70,.5,{v:.4,to:45});[0,4,7,12,16,19].forEach((s,i)=>{mar(523*2**(s/12),i*.055,.26);tone(1046*2**(s/12),1.1,{v:.05,at:.33})})}else{mar(392*2**(q/12),0,.26);if(q>=5)mar(494*2**(q/12),.07);if(q>=8){mar(587*2**(q/12),.14);mar(784*2**(q/12),.21)}}},
 bank(){[0,.05,.1].forEach((a,i)=>tone(1300+i*260,.09,{v:.09,at:a}))},
 top(){[0,2,4,5,7,9,10].forEach((k,i)=>mar(note(k),i*.09,.28))},tick(){tone(1400,.03,{type:'square',v:.04})}};

// ---------------------------------------------------------------- answer matching: a port of the app's AnswerMatcher
const signs=s=>s.replace(/c\+\+/gi,'cpp').replace(/c#/gi,'csharp');     // or C++ and C# would both read as C
const Match=(()=>{
  const stop=new Set('the a an of and in on to for mount mt'.split(' ')),drop=new Set(['the','a','an','mount','mt']);
  const words={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
  const rom={};'i ii iii iv v vi vii viii ix x xi xii xiii xiv xv xvi xvii xviii xix xx'.split(' ').forEach((r,i)=>rom[r]=i+1);
  const toks=s=>{let w=signs(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/&/g,' and ').replace(/['’]/g,'').split(/[^\p{L}\p{N}]+/u).filter(Boolean);while(w.length>1&&drop.has(w[0]))w.shift();return w.map((x,i)=>words[x]?''+words[x]:rom[x]&&(x.length>1||i>0)?''+rom[x]:x)};
  const nums=t=>t.filter(x=>/^\d+$/.test(x)).sort().join();
  function dl(a,b){const d=Array.from({length:a.length+1},(_,i)=>[i]);for(let j=0;j<=b.length;j++)d[0][j]=j;for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){const k=a[i-1]===b[j-1]?0:1;d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+k);if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1)}return d[a.length][b.length]}
  const sim=(a,b)=>{const m=Math.max(a.length,b.length);return m?1-dl(a,b)/m:1};
  // Real countries, so a guess at one is never answered with a hint about another (Austria is not a misspelt Australia).
  const lands=new Set(`Afghanistan,Albania,Algeria,Andorra,Angola,Antigua and Barbuda,Argentina,Armenia,Australia,Austria,Azerbaijan,Bahamas,Bahrain,Bangladesh,Barbados,Belarus,Belgium,Belize,Benin,Bhutan,Bolivia,Bosnia and Herzegovina,Bosnia,Botswana,Brazil,Brunei,Bulgaria,Burkina Faso,Burundi,Cambodia,Cameroon,Canada,Cape Verde,Cabo Verde,Central African Republic,Chad,Chile,China,Colombia,Comoros,Congo,Republic of the Congo,Democratic Republic of the Congo,DR Congo,DRC,Costa Rica,Croatia,Cuba,Cyprus,Czechia,Czech Republic,Denmark,Djibouti,Dominica,Dominican Republic,East Timor,Timor-Leste,Ecuador,Egypt,El Salvador,Equatorial Guinea,Eritrea,Estonia,Eswatini,Swaziland,Ethiopia,Fiji,Finland,France,Gabon,Gambia,Georgia,Germany,Ghana,Greece,Grenada,Guatemala,Guinea,Guinea-Bissau,Guyana,Haiti,Honduras,Hungary,Iceland,India,Indonesia,Iran,Iraq,Ireland,Israel,Italy,Ivory Coast,Côte d'Ivoire,Jamaica,Japan,Jordan,Kazakhstan,Kenya,Kiribati,Kosovo,Kuwait,Kyrgyzstan,Laos,Latvia,Lebanon,Lesotho,Liberia,Libya,Liechtenstein,Lithuania,Luxembourg,Madagascar,Malawi,Malaysia,Maldives,Mali,Malta,Marshall Islands,Mauritania,Mauritius,Mexico,Micronesia,Moldova,Monaco,Mongolia,Montenegro,Morocco,Mozambique,Myanmar,Burma,Namibia,Nauru,Nepal,Netherlands,Holland,New Zealand,Nicaragua,Niger,Nigeria,North Korea,North Macedonia,Macedonia,Norway,Oman,Pakistan,Palau,Palestine,Panama,Papua New Guinea,Paraguay,Peru,Philippines,Poland,Portugal,Qatar,Romania,Russia,Rwanda,Saint Kitts and Nevis,St Kitts and Nevis,Saint Lucia,St Lucia,Saint Vincent and the Grenadines,St Vincent and the Grenadines,Samoa,San Marino,Sao Tome and Principe,Saudi Arabia,Senegal,Serbia,Seychelles,Sierra Leone,Singapore,Slovakia,Slovenia,Solomon Islands,Somalia,South Africa,South Korea,South Sudan,Spain,Sri Lanka,Sudan,Suriname,Sweden,Switzerland,Syria,Taiwan,Tajikistan,Tanzania,Thailand,Togo,Tonga,Trinidad and Tobago,Tunisia,Turkey,Türkiye,Turkmenistan,Tuvalu,Uganda,Ukraine,United Arab Emirates,UAE,United Kingdom,UK,Britain,Great Britain,United States,USA,US,Uruguay,Uzbekistan,Vanuatu,Vatican City,Venezuela,Vietnam,Yemen,Zambia,Zimbabwe,England,Scotland,Wales,Northern Ireland,Soviet Union,USSR,East Germany,West Germany,Yugoslavia,Czechoslovakia`.split(',').map(x=>toks(x).join('')));
  // Words both sides share prove nothing (North Korea, South Korea), so what's left has to look alike too.
  // A single slip in a short word (Nw York, Teh Godfather) still counts as alike.
  const close=(t,k)=>{const rest=(a,b)=>{b=[...b];return a.filter(w=>{const i=b.indexOf(w);return i<0||(b.splice(i,1),false)}).filter(w=>!stop.has(w)&&!/^(teh|th|te|thhe|thee|tthe|hte)$/.test(w)).join('')},a=rest(t,k),b=rest(k,t);return sim(a,b)>=.7||Math.max(a.length,b.length)>1&&dl(a,b)<2};
  // -> {hit:[rank,answer]} | {maybe:entry} | {}
  return(list,guess)=>{
    const t=toks(guess),c=t.join('');if(!c)return{};
    const keys=list.e.flatMap(e=>[e[1],...e[2]].map(s=>{const k=toks(s);return{e,k,c:k.join(''),s:[...k].sort().join(' '),n:nums(k)}}));
    const topOf=a=>[...a].sort((x,y)=>x[0]-y[0])[0];
    const ex=keys.filter(k=>k.c===c);if(ex.length)return{hit:topOf(ex.map(k=>k.e))};
    if(list.type==='word')return{};
    const s=[...t].sort().join(' '),n=nums(t);let b=0,be=[],len=0,bk=[];const land=lands.has(c);
    for(const k of keys){if(n&&n!==k.n||land&&lands.has(k.c))continue;const v=Math.max(sim(c,k.c),sim(s,k.s));if(v>b+1e-9){b=v;be=[k.e];bk=[k];len=k.c.length}else if(Math.abs(v-b)<=1e-9){be.push(k.e);bk.push(k);len=Math.min(len,k.c.length)}}
    if(b>=(Math.min(len,c.length)<=5?.92:.88))return{hit:topOf(be)};
    if(t.length===1&&(list.type==='person'||list.type==='film')&&t[0].length>=3&&!stop.has(t[0])){const h=keys.filter(k=>k.k.includes(t[0]));if(h.length)return{hit:topOf(h.map(k=>k.e))}}
    if(b>=.75&&new Set(be).size===1&&bk.some(k=>close(t,k.k)))return{maybe:be[0]};
    return{}}})();

// ---------------------------------------------------------------- state
let race=null;                                         // set while a race is on; up here because past climbs are placed on load
let phase='title', n=0, pts=0, hist=[], used=[], cur=null, typed='', busy=false, left=0, last=null, run=0, now=0;
let isDaily=false, save=true, tried=[], practice=false, due=0, bob=0, bobAt=0;
const H={x:195,y:0,sc:.94,rot:0,sx:1,sy:1,cr:0,sit:0,air:0,armL:0,armR:0,mouth:.8,open:0,lid:0,look:[0,0],sweat:0,show:1,tier:tierOf(best.n)};
const cam={y:0,z:1,off:0,shake:0,ay:500}, awake=new Map(), jig=new Map(); let parts=[], floats=[];
const Y=i=>-i*S;

// ---------------------------------------------------------------- tweens on the game clock
let tw=[];
const tween=(d,f)=>new Promise(r=>tw.push({t:0,d:d/1000,f,r}));
const wait=d=>tween(d,()=>{});
const out=p=>1-(1-p)**3, inout=p=>p<.5?4*p**3:1-(-2*p+2)**3/2, back=p=>1+2.7*(p-1)**3+1.7*(p-1)**2;
const elastic=p=>p===0||p===1?p:2**(-9*p)*Math.sin((p*8-.75)*TAU/3)+1;
const to=(d,o,e=out)=>{const a={};for(const k in o)a[k]=H[k];return tween(d,p=>{for(const k in o)H[k]=lerp(a[k],o[k],e(p))})};

function burst(x,y,k,col){for(let i=0;i<(calm?6:k);i++){const a=Math.random()*TAU,v=60+Math.random()*190;parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-120,r:3+Math.random()*7,rot:a,vr:(Math.random()-.5)*9,l:0,d:.7+Math.random()*.7,k:col||[C.red,C.yel,C.sage,C.pet,C.cream][i%5]})}}
function dust(x,y){for(const s of[-1,1])for(let i=0;i<5;i++)parts.push({x:x+s*12,y:y-3,vx:s*(40+Math.random()*90),vy:-10-Math.random()*40,r:3+Math.random()*4,l:0,d:.35+Math.random()*.25,k:'#FFF6E0',puff:1})}

// ---------------------------------------------------------------- moves
async function hop(ok,rank,label,id){
  const nx=landing(n+1),dx=nx-H.x;                  // he eyes his landing and leans that way, whatever is coming
  H.look=[clamp(dx/60,-1,1),-1];fx.wind();await to(calm?120:300,{cr:1,rot:calm?0:dx*.0011,sx:1.1,sy:.9,armL:-.1,armR:-.1,mouth:.3},out);if(id!==run)return;
  fx.boing();Object.assign(H,{cr:0,open:1});
  const y0=Y(n), x0=H.x, spin=ok===true&&!calm&&n%3===1?TAU*(n%2?1:-1):0;   // never tied to the rank, so the flight gives nothing away
  if(ok==='near'){                                 // hands on the next shelf, a wobble, and back down
    const A=S-113;await tween(330,p=>{H.y=y0-A*out(p);H.x=x0+dx*.25*out(p);H.rot=dx*.0011*(1-p);H.air=Math.min(1,p*5);H.armL=H.armR=Math.min(1,p*3);H.sy=1+.1*(1-p);H.sx=2-H.sy});if(id!==run)return;
    fx.cling();jig.set(n+1,.5);floats.push({t:0,x:H.x,y:H.y-158,a:'#'+rank,b:label,c:'',p:SAY.save+' Guess again!'});say(`${label} is number ${rank}. Your one save is used. Guess again.`);
    H.sweat=1;H.mouth=-.3;await tween(1050,p=>{H.rot=calm?0:Math.sin(p*17)*.1*(1-p*.5);H.look=[Math.sin(p*9),p<.6?-1:1];H.y=y0-A+p*p*7});if(id!==run)return;
    const h0=y0-H.y;await tween(270,p=>{H.y=y0-h0*(1-p*p);H.x=x0+dx*.25*(1-p);H.rot*=.8;H.armL=H.armR=1});if(id!==run)return;
    Object.assign(H,{x:x0,y:y0,rot:0,air:0,open:0});dust(H.x,y0);jig.set(n,.8);cam.shake=calm?0:4;tone(130,.12,{type:'triangle',v:.3,to:60});
    tween(480,p=>{const e=elastic(p);H.sx=lerp(1.22,1,e);H.sy=lerp(.76,1,e)});to(300,{armL:0,armR:0,mouth:.8,sweat:0});await wait(300)
  }else if(ok){
    const A=S+44, tu=Math.sqrt(A)/(Math.sqrt(A)+Math.sqrt(A-S)), dur=spin?800:640;
    n++;awakeUp(n);
    await tween(dur,p=>{const q=(p-tu)/tu;H.y=y0-A*(1-q*q);H.x=lerp(x0,nx,p);const v=-q;H.sy=1+Math.abs(v)*.13*(p<tu?1:.6);H.sx=2-H.sy;H.air=Math.min(1,p*7,(1-p)*9);H.armL=H.armR=clamp(p*5,0,1)*(p>.9?.6:1);H.rot=spin*inout(clamp((p-.1)/.8,0,1))+(spin?0:dx*(.0011*(1-p)+.0014*Math.sin(p*Math.PI)));H.sc=.94+.1*Math.sin(p*Math.PI);H.look=[clamp(dx/60,-1,1)*(1-p*.6),p<tu?-1:.8]});
    if(id!==run)return;
    Object.assign(H,{y:Y(n),x:nx,rot:0,air:0,open:.5});
    dust(H.x,H.y);jig.set(n,1);cam.shake=calm?0:5;fx.land(n-1,0);here={n,t:now};
    const gain=rank*10;                    // #10 is worth 100, #1 is worth 10: the bolder the guess, the more it pays
    pts+=gain;hist.push(rank);hud(true,true);say(`${label} is number ${rank}, ${gain} points. Shelf ${n}.`);
    tween(420,p=>{const e=elastic(p);H.sx=lerp(1.24,1,e);H.sy=lerp(.74,1,e)});
    await reveal(rank,label,gain,id);if(id!==run)return;
    if(!practice&&!race&&best.n>0&&n===best.n+1){burst(CASE-POST-28,Y(n)-48,16);[2,4,7].forEach((k,i)=>mar(note(k+5),i*.07,.16));floats.push({t:0,x:286,y:Y(n)-80,a:'New best!',bad:1,sz:25})}     // past the pennant
    if(n%10===0){await crown(id);if(id!==run)return;if(!race)await party(id)}
    else if(n===TIERS[0].n){H.tier=1;burst(H.x,H.y-60,30);fx.top();floats=[{t:0,x:H.x,y:H.y-158,a:TIERS[0].name,b:'You earned '+TIERS[0].wear,c:'',p:'at shelf 5'}];await wait(900)}
    if(id!==run)return;H.open=0;to(260,{armL:0,armR:0,mouth:.8});
  }else{
    const A=S-BOARD-(H.tier>1?146:122)*H.sc;                      // short, and into the shelf above
    await tween(230,p=>{H.y=y0-A*out(p);H.x=x0+dx*.2*out(p);H.rot=dx*.0011*(1-p);H.sy=1.1;H.sx=.92;H.air=Math.min(1,p*5);H.armL=H.armR=p});if(id!==run)return;
    fx.bonk();cam.shake=calm?0:11;jig.set(n+1,1);jig.set(n,.6);burst(H.x,H.y-126,9,C.yel);
    floats.push({t:.45,x:H.x,y:H.y-152,a:'Bonk',bad:1});
    H.lid=0;H.mouth=-.4;await tween(110,p=>{H.sy=lerp(1.1,.74,p);H.sx=lerp(.92,1.2,p)});
    await tween(250,p=>{H.y=y0-A*(1-p*p);H.x=x0+dx*.2*(1-p);H.sy=lerp(.74,1.08,p);H.sx=2-H.sy;H.rot=.12*Math.sin(p*3)});if(id!==run)return;
    H.x=x0;dust(H.x,y0);H.air=0;H.open=0;H.y=y0;
    tween(480,p=>{const e=elastic(p);H.sx=lerp(1.25,1,e);H.sy=lerp(.75,1,e);H.rot=Math.sin(p*14)*.08*(1-p)});
    to(300,{armL:0,armR:0});await wait(620);if(id!==run)return;floats.push({t:0,x:H.x,y:H.y-150,a:SAY.miss,bad:1});await slump(id)}
}
// The rank rolls down from #1 and stops on the guess, the points climbing with it. The roll keeps one pace for every
// answer, so a high rank is over at once and the last steps to #10 are the slow, nervous ones.
const SAY={low:'Crowd-pleaser.',mid:'Good taste.',high:'Deep cut!',ten:'PERFECT TEN!',save:'Caught a ledge.',late:'Gathering dust.',miss:'Shelved.'};
const word=r=>r===10?SAY.ten:r>=8?SAY.high:r>=4?SAY.mid:SAY.low;       // #1 to #3, #4 to #7, #8 and #9, #10
// Every guess of a daily, kept on the device, so that #10 answers or climbs to shelf 10 can be counted later: the list, the rank (0 for a miss), its name on the list, what was typed.
let trail=[];
function keepDay(){window.Board?.keep();const l=store.get('log',[]).filter(d=>d.day!==dayKey);l.push({day:dayKey,n,pts,trail});store.set('log',l)}
let here={n:0,t:0};                                   // the shelf wearing the big plate, and when he landed on it
let show1=null;                                        // {r shown, rank, label, k pop, gone 0..1, ray 0..1}
async function reveal(rank,label,gain,id){
  const R=show1={r:1,rank,label,k:1,gone:0,ray:0,set:false}, pop=()=>tween(170,p=>R.k=1+.28*(1-p)**2);
  H.look=[0,-1];H.open=.3;H.mouth=1;to(160,{armL:.3,armR:.3});
  if(calm)R.r=rank;else{fx.roll(1);pop();for(let r=2;r<=rank;r++){await wait(r<7?48:r===7?64:r===8?95:r===9?150:250);if(id!==run)return;R.r=r;fx.roll(r);pop();if(r>7)cam.shake=2+(r-7)}}
  await wait(calm?60:90);if(id!==run)return;R.set=true;fx.hit(rank);
  const cy=H.y-60;
  if(rank===10){                                        // only #10: lights down, gold rays, solid gold card, slow double flip
    cam.shake=calm?0:13;H.gold=1;H.open=1;H.armL=H.armR=1;tween(calm?200:520,p=>R.k=1+(calm?0:.75*(1-elastic(p))));tween(260,p=>R.ray=p);
    if(!calm){burst(H.x,cy-110,34,C.yel);burst(H.x,cy,22,'#FFF1C4')}
    await wait(calm?500:260);if(id!==run)return;
    if(!calm){await tween(760,p=>{const h=Math.sin(p*Math.PI);H.y=Y(n)-30*h;H.air=Math.min(1,h*3);H.rot=2*TAU*inout(p);H.look=[0,0]});if(id!==run)return;Object.assign(H,{y:Y(n),rot:0,air:0});dust(H.x,H.y);jig.set(n,.8);burst(H.x,cy,18,C.yel);tween(420,p=>{const e=elastic(p);H.sx=lerp(1.2,1,e);H.sy=lerp(.78,1,e)})}
    await wait(330);
  }else{
    const big=rank>=8,mid=rank>=5;tween(330,p=>R.k=1+(big?.5:mid?.3:.16)*(1-elastic(p)));
    if(big){cam.shake=calm?0:6;burst(H.x,cy-100,rank===9?24:18);H.armL=H.armR=1;H.open=.7;if(!calm)tween(300,p=>{H.y=Y(n)-20*Math.sin(p*Math.PI)})}else if(mid){burst(H.x,cy-100,8);to(120,{armL:1,armR:1})}
    await wait(big?620:mid?430:320)}
  if(id!==run)return;
  const a=pts-gain;tween(240,p=>{R.gone=p*p;if(rank===10)R.ray=1-p}).then(()=>{if(show1===R)show1=null;H.gold=0;if(id!==run)return;bumpEl('hp');if(rank>=8)fx.bank();tween(gain*3.2,p=>$('hp').textContent=Math.round(lerp(a,pts,p)))});
  await wait(rank===10?240:130)}
function drawReveal(c,k){const R=show1,O=Y(n)-(H.tier>1?172:150), one=R.set&&R.rank===10, lit=R.r, q=R.gone, cx=clamp(H.x,142,248), col=one?C.yel:C.red, edge=one?'#4A1206':C.cream;
  c.save();c.textAlign='center';c.lineJoin='round';
  const txt=(t,x,y,font,f,e,w)=>{c.font=font;c.strokeStyle=e;c.lineWidth=w;c.strokeText(t,x,y);c.fillStyle=f;c.fillText(t,x,y)};
  c.save();c.globalAlpha=1-q;const z=(46+lit*3.4+(one?14:0));c.translate(cx,O-(R.set?74:56)-z*.36);c.rotate(one?-.05:0);c.scale(R.k,R.k);txt('#'+R.r,-3,z*.36,`italic 700 ${z}px Fraunces`,col,edge,one?14:12);c.restore();
  if(R.set){c.save();c.globalAlpha=1-q;c.translate(cx,O-74-z*.74-9);c.rotate(one?-.05:0);c.scale(R.k,R.k);txt(word(R.rank),0,0,'italic 700 '+(one?31:25)+'px Fraunces',one?C.cream:C.pet,edge,8);c.restore()}
  if(R.set){c.globalAlpha=1-q;c.font='700 17px "DM Sans"';let b=R.label;while(b.length>4&&c.measureText(b).width>250)b=b.slice(0,-2);if(b!==R.label)b=b.trim()+'…';txt(b,cx,O-53,'700 17px "DM Sans"',one?C.cream:C.pet,edge,7)}
  // ten pips: how far up the list the guess got
  c.globalAlpha=1-q;for(let i=0;i<10;i++){const on=i<lit,x=cx+(i-4.5)*19;pip(c,x,O-37,on?11.5:8.5,edge);pip(c,x,O-37,on?8.5:5,on?(one?C.yel:i>6?C.yel:C.red):'#C9BC98')}
  // the points, which then fly up into the total
  const b=$('hp').getBoundingClientRect(),tx=(b.left+b.width/2-(W/2-195*k.z))/k.z,ty=(b.top+20-k.ay)/k.z+k.y,s=lerp(1,.5,q);c.globalAlpha=1;
  c.translate(lerp(cx,tx,q),lerp(O+5,ty,q));c.scale(s*(R.set?1+(R.k-1)*.6:1),s*(R.set?1+(R.k-1)*.6:1));txt('+'+lit*10,-2,0,`italic 700 ${24+lit*1.1}px Fraunces`,col,edge,9);c.restore();c.globalAlpha=1}
function drawRays(c){const a=show1.ray;c.save();c.globalAlpha=a*.72;c.fillStyle='#1B0E05';c.fillRect(-900,Y(n)-1200,2200,2400);c.globalAlpha=a;c.translate(H.x,Y(n)-70);c.rotate(calm?0:now*.5);
  const g=c.createRadialGradient(0,0,20,0,0,240);g.addColorStop(0,'rgba(255,214,92,.95)');g.addColorStop(.55,'rgba(248,188,39,.5)');g.addColorStop(1,'rgba(248,188,39,0)');c.fillStyle=g;for(let i=0;i<14;i++){c.rotate(TAU/14);c.beginPath();c.moveTo(0,0);c.lineTo(-27,-240);c.lineTo(27,-240);c.closePath();c.fill()}c.restore()}
async function slump(id){                              // sits on the edge of the shelf, feet dangling, and frowns
  fx.sad();H.look=[0,.9];H.sweat=1;to(500,{lid:.42,mouth:-1});await to(240,{cr:1});if(id!==run)return;
  await tween(330,p=>{H.sit=back(p);H.cr=1-p;H.y=Y(n)-26*Math.sin(p*Math.PI)});if(id!==run)return;H.y=Y(n);jig.set(n,.4);await wait(1050)}
async function crown(id){fx.top();cam.shake=calm?0:6;for(let i=0;i<4;i++){burst(60+i*90,Y(n)-60-Math.random()*70,20);await tween(420,p=>{H.y=Y(n)-46*Math.sin(p*Math.PI);H.rot=calm?0:TAU*inout(p)*(i%2?-1:1);H.air=Math.sin(p*Math.PI);H.armL=H.armR=1});if(id!==run)return;H.rot=0;dust(H.x,H.y);if(i===1)H.tier=tierOf(n)}}
// a real pause: no clock, confetti, and a choice to climb on
let climbOn=null;
async function party(id){
  const t=TIERS[tierOf(n)-1],nx=TIERS.find(t=>t.n>n),fresh=t.n===n;H.air=0;H.mouth=1;H.open=0;H.y=Y(n);
  $('dock').classList.add('off');$('tname').textContent=fresh?t.name:`Shelf ${n}`;$('tline').textContent=`Shelf ${n}, ${pts} points. ${fresh?`You earned ${t.wear}.`:`Still ${t.name}, still climbing.`}`;
  $('tier').firstElementChild.textContent=fresh?'New rank':'Ten more';$('tnext').textContent=nx?`Next: ${nx.name}, at shelf ${nx.n}`:'There is no rank above this one';$('tier').hidden=false;say(`${t.name}. Shelf ${n}.`);
  await new Promise(r=>climbOn=r);climbOn=null;$('tier').hidden=true}
const seats=i=>{const[a,b]=roam(i);return a>215?[110,44,166,222]:b<160?[282,346,224,170]:SEATS};
// Where he lands on shelf i: side to side as he climbs, clear of the props and of anyone already sitting there.
function landing(i){if(race)return lane(i,0);if(!i)return SPOT;const[a,b]=roam(i),j=rng(i*97+run*13),r=(j(),j()*16),want=a>215||i%2&&b>160?b-r:a+r,them=sitters(i).map(f=>f.x);let best=SPOT,top=-1e9;
  for(let x=a;x<=b;x+=2){const s=-Math.abs(x-want)-6*Math.max(0,78-Math.min(...them.map(t=>Math.abs(t-x)),999));if(s>top){top=s;best=x}}return best}
const SPOT=195, SEATS=[110,282,44,346];           // where he starts, and where past selves sit
function scoot(){for(const f of fallen){const all=seats(f.n),t=sitters(f.n).filter(o=>o!==f).map(o=>o.x);if(!all.includes(f.x)||t.includes(f.x))f.x=all.find(x=>!t.includes(x))??all[0]}keepFallen()}
function keepFallen(){store.set('fallen',fallen.filter(f=>!f.practice).map(({n,x,said,pts,id,t,rank})=>({n,x,said,pts,id,t,rank})))}
const sitters=i=>race?[]:fallen.filter(f=>f.n===i).slice(-4);
function awakeUp(i){for(const k of awake.keys())if(k!==i)awake.set(k,0);awake.set(i,1)}

// ---------------------------------------------------------------- the round
// Everyone gets the same shelves on the same date: each tier is shuffled once and dealt out day by day,
// so a list only comes back once the rest of its tier has been played.
// The day turns over at one moment worldwide, the same as the app: day 0 began on 25 December 2026 at 08:00 UTC.
const DAY0=1798185600000, DAY=864e5;
const dayNo=()=>Math.floor((Date.now()-DAY0)/DAY);
const dayName=(d=dayNo())=>new Date(DAY0+d*DAY).toLocaleDateString('en-US',{day:'numeric',month:'long',timeZone:'UTC'});
const nextAt=()=>new Date(DAY0+(dayNo()+1)*DAY).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
// Counts only, no names and no cookies. Does nothing until an analytics script is on the page.
const track=(e,d)=>{try{window.goatcounter?.count?.({path:e,title:e,event:true});window.umami?.track?.(e,d)}catch{}};
// Daily climbs in a row. One missed day is forgiven, and the spare comes back every seventh climb.
let streak=store.get('streak',daily?{n:1,last:daily.day,spare:true}:{n:0,last:-1e6,spare:true});
const missed=()=>dayNo()-streak.last-1, kept=()=>streak.n>0&&(missed()<=0||missed()===1&&streak.spare);
const days=n=>`${n}-day streak`;
function countDay(){if(missed()<0)return;const saved=kept()&&missed()===1,n=kept()?streak.n+1:1;
  streak={n,last:dayNo(),saved,spare:n===1||n%7===0||(streak.spare&&!saved)};store.set('streak',streak)}
function shuffled(a,seed){const r=rng(seed*7919+104729);for(let i=0;i<8;i++)r();a=[...a];for(let i=a.length-1;i>0;i--){const j=r()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a}
function dailyLists(day){const all=[...LISTS].sort((a,b)=>a.id<b.id?-1:1),got=[];
  for(const[tier,k]of[[1,2],[2,4],[3,4]]){const p=shuffled(all.filter(l=>l.tier===tier),tier),want=got.length+k;for(let i=day*k;got.length<want;i++){const m=((i%p.length)+p.length)%p.length,l=p[m];if(!got.includes(l))got.push(l)}}
  return[...got,...shuffled(all.filter(l=>!got.includes(l)),day*10+7)]}
let deck=[];
function pick(k=n){
  if(isDaily){const l=deck.find(l=>!used.includes(l.id));if(l)return l}
  const tier=k<3?1:k<7?(Math.random()<.3?1:2):(Math.random()<.4?2:3);
  let p=LISTS.filter(l=>!used.includes(l.id));if(!p.length){used=[];p=LISTS}
  const same=p.filter(l=>l.tier===tier),b=same.length?same:p,fresh=b.filter(l=>!recent.includes(l.id));
  const pool=fresh.length?fresh:b.sort((x,y)=>recent.indexOf(x.id)-recent.indexOf(y.id)).slice(0,8);return pool[Math.random()*pool.length|0]}
function ask(list){
  cur=list||pick();if(!used.includes(cur.id)){tried=[];used.push(cur.id);if(!isDaily){recent=[...recent.filter(x=>x!==cur.id),cur.id].slice(-100);store.set('recent',recent)}}
  if(isDaily){daily={day:dayKey,n,pts,hist:[...hist],x:H.x,trail:[...trail]};store.set('daily',daily);keepDay()}     // quitting halfway keeps the shelf reached, so a reload is not a second go
  $('cat').textContent=CATS[cur.cat]+(gone(cur).length?`, ${gone(cur).length} of ${tenOf(cur).length} used`:'');$('q').textContent=cur.title;$('sub').textContent=cur.sub.split(';')[0];limit=secondsFor(n);
  const c=$('card');c.classList.remove('go','deal');void c.offsetWidth;c.classList.add('deal');
  setTyped('');$('dock').classList.remove('off');due=Date.now()+limit*1000+600;left=limit;bobAt=0;busy=false;plate('');H.look=[0,-.7];H.lid=0;
  say(`Shelf ${n}. Name anything in the top 10: ${cur.title}`)}
async function start(day,from=0){
  wake();raceOff();fallen=fallen.filter(f=>!f.practice);practice=from>0;show1=null;H.gold=0;isDaily=day===true;save=true;tried=[];if(isDaily){dayKey=dayNo();deck=dailyLists(dayKey);countDay();window.Board?.begin(dayKey)}const id=++run;const far=Math.abs(cam.y-Y(from))+Math.abs(cam.off);
  phase='play';fell=0;n=from;pts=0;hist=[];used=[];trail=[];typed='';last=null;busy=true;tw=[];floats=[];cam.off=0;
  show('play');hud();$('dock').classList.add('off');$('card').classList.add('go');$('tier').hidden=true;awakeUp(n);
  scoot();Object.assign(H,{x:landing(n),rot:0,sx:1,sy:1,cr:0,sit:0,air:1,armL:1,armR:1,mouth:.8,open:1,lid:0,sweat:0,look:[0,.6],show:0,sc:.94,tier:tierOf(n)});
  if(far>60){H.y=Y(n)-600;const a=cam.y;await tween(clamp(far*.45,400,900),p=>{cam.y=lerp(a,Y(n),inout(p))});if(id!==run)return}
  H.show=1;await tween(420,p=>{H.y=Y(n)-420*(1-p*p)});if(id!==run)return;
  H.y=Y(n);H.air=0;H.open=0;dust(H.x,H.y);jig.set(n,1);fx.land(0,1);cam.shake=calm?0:4;to(250,{armL:0,armR:0});tween(450,p=>{const e=elastic(p);H.sx=lerp(1.2,1,e);H.sy=lerp(.78,1,e)});
  await wait(200);if(id!==run)return;ask()}
let dayKey=0;
// Free climb only: an answer that has earned a shelf is retired from its list until all ten have been used.
// The daily never looks at this, so everyone plays it with the same answers.
let retired=store.get('retired',{});
const tenOf=l=>l.e.filter(e=>e[0]<=10), free=()=>!isDaily&&!practice&&!race, gone=l=>free()&&retired[l.id]?.filter(x=>tenOf(l).some(e=>e[1]===x))||[];   // a refreshed list can drop a name
function retire(l,name){if(!free())return;const g=[...gone(l),name];if(tenOf(l).every(e=>g.includes(e[1])))delete retired[l.id];else retired[l.id]=g;store.set('retired',retired)}
const spent=e=>!!e&&(tried.includes(e[1])||!!race?.taken.some(t=>t.name===e[1])||gone(cur).includes(e[1]));
const plain=s=>signs(s).normalize('NFD').replace(/[^\p{L}\p{N}]/gu,'').toLowerCase();
function refuse(name){const f=$('field');f.classList.remove('shake');void f.offsetWidth;f.classList.add('shake');$('ask').hidden=true;submit.skip=false;setTyped('');
  const t=tried.includes(name)?`${name} was your save. Name another.`:race?`Your rival already took ${name}. Name another.`:`Already used ${name}. Name another.`;$('used').textContent=t;$('used').hidden=false;say(t)}
async function submit(force){
  if(phase!=='play'||busy||!typed.trim())return;wake();
  const g=typed.trim();let m=force?{hit:force}:Match(cur,g);
  if(spent(m.hit||m.maybe)){                              // one name can cover two entries, so look for an unused one before saying no
    const e=cur.e.find(e=>!spent(e)&&[e[1],...e[2]].some(s=>plain(s)===plain(g)));if(!e)return refuse((m.hit||m.maybe)[1]);m={hit:e}}
  if(m.maybe&&!submit.skip){busy=true;$('ask').hidden=false;$('ask').firstElementChild.textContent=`Surely you mean ${m.maybe[1]}?`;submit.m=m.maybe;return}
  submit.skip=false;busy=true;$('ask').hidden=true;if(race)return raceAnswer(m.hit,g);const id=run,h=m.hit;if(isDaily)window.Board?.note(g,h?h[1]:null);$('card').classList.add('go');trail.push({id:cur.id,r:h?h[0]:0,a:h?h[1]:'',g,...(force?{f:1}:{})});
  if(h&&h[0]<=10){retire(cur,h[1]);await hop(true,h[0],h[1],id);if(id===run)ask()}
  else if(h&&h[0]<=NEAR&&save){save=false;tried.push(h[1]);hist.push(h[0]);hud();await hop('near',h[0],h[1],id);if(id===run)ask(cur)}
  else{last={said:h?h[1]:g,rank:h?h[0]:0};fell=Date.now();$('dock').classList.add('off');await hop(false,0,'',id);if(id===run)finish()}}
async function timeout(){if(race)return raceLate();busy=true;if(isDaily)window.Board?.note(null,null);$('ask').hidden=$('used').hidden=true;last={said:'',rank:0};fell=Date.now();$('card').classList.add('go');$('dock').classList.add('off');const id=run;trail.push({id:cur.id,r:0,a:'',g:'',late:1});floats.push({t:0,x:H.x,y:H.y-150,a:SAY.late,bad:1,sz:27});await slump(id);if(id===run)finish()}
// A tap anywhere once the climb is lost goes straight to the score. The short wait ignores a double tap on Hop.
let fell=0;
function skipFall(){if(!fell||phase!=='play'||Date.now()-fell<250)return;run++;tw=[];floats=[];Object.assign(H,{x:clamp(H.x,...roam(n)),y:Y(n),rot:0,sx:1,sy:1,cr:0,air:0});finish()}
addEventListener('pointerdown',skipFall,true);
function finish(){
  fell=0;
  phase='over';if(isDaily){daily={day:dayKey,n,pts,hist,x:H.x,trail};store.set('daily',daily);keepDay();opts();track('finish',{shelf:n,points:pts});track('finish-shelf-'+Math.min(n,10))}
  $('again').children[1].textContent=isDaily?'Free climb':'Climb again';$('kind').hidden=!isDaily;if(isDaily)$('kind').textContent='Daily climb · '+(streak.n<2?'day one':streak.saved?`${days(streak.n)}, spare day used`:days(streak.n));
  const mine={n,pts,t:Date.now()},had=tops.length>0;let place=0;             // where this climb lands in the top ten, 0 if it doesn't
  if(!practice&&n){const all=[...tops,mine].sort(byClimb);place=all.indexOf(mine)+1;if(place>10)place=0;else{tops=all.slice(0,10);store.set('top',tops)}}
  fallen.push({n,x:H.x,said:last.said,pts,rx:H.x,rs:.94,practice,id:cur.id,t:Date.now(),rank:last.rank});
  fallen=fallen.slice(-KEEP);keepFallen();H.show=0;
  if(place===1){best={n,pts};store.set('best',best)}
  newBest=place===1&&had;if(isDaily){daily.best=newBest;store.set('daily',daily)}     // a first climb has nothing to beat, so it isn't called a best
  $('os').textContent=n;$('osl').textContent=n?'shelf':'shelves';$('op').textContent=pts.toLocaleString('en-US');
  // One line for where this climb stands. Nothing for a climb that never left the floor.
  const ord=k=>k+(k%100>10&&k%100<14?'th':['th','st','nd','rd'][k%10]||'th');
  const line=newBest?'Your new best climb':place?`Your ${ord(place)} best climb`:'';
  $('spot').hidden=!place;$('spot').classList.toggle('best',newBest);$('sn').textContent=place?ord(place):'';$('spot').setAttribute('aria-label',line+'. See your top 10');$('sheet').querySelector('.res').classList.toggle('three',!!place);$('spot').onclick=()=>openBoard(mine);
  const w=$('why');w.textContent='';const b=document.createElement('b');
  if(!last.said)w.append('You left ',Object.assign(b,{textContent:cur.title}),' gathering dust.');
  else if(last.rank)w.append(Object.assign(b,{textContent:last.said}),` is #${last.rank}. So close it hurts.`);
  else w.append(Object.assign(b,{textContent:`“${last.said}”`}),` didn’t make the cut for ${cur.title}.`);
  $('det').open=false;$('list').replaceChildren(...cur.e.filter(e=>e[0]<=10).map(e=>{const li=document.createElement('li'),i=document.createElement('i'),s=document.createElement('span');i.textContent=e[0];s.textContent=e[1];li.append(i,s);if(gone(cur).includes(e[1])){const u=document.createElement('em');u.textContent='used';li.append(u)}return li}));
  show('over');say(`Game over on shelf ${n} with ${pts} points. ${line}`);if(isDaily)window.Board?.over()}
function row(c,place,me){const r=document.createElement('span'),el=(t,x)=>{const e=document.createElement(t);e.textContent=x;return e};r.className='row'+(me?' me':c?'':' none');
  r.append(el('i',place),el('b',c?`Shelf ${c.n}`:''),el('em',c&&c.t&&!me?new Date(c.t).toLocaleDateString('en-US',{day:'numeric',month:'short'}):me?'Just now':''),el('strong',c&&c.pts?c.pts.toLocaleString('en-US'):''));if(c&&c.pts)r.lastChild.append(' ',el('small','points'));return r}

// ---------------------------------------------------------------- interface
function show(k){for(const s of['title','play','over'])$(s).hidden=s!==k}
const say=s=>$('live').textContent=s;
function bumpEl(k){const e=$(k);e.classList.remove('bump');void e.offsetWidth;e.classList.add('bump')}
function hud(b,hold){                                 // hold: leave the points until they have flown up
  $('sv').classList.toggle('used',!save);$('sv').setAttribute('aria-label',save?'One save left':'Save used');$('hs').textContent=n;if(!hold)$('hp').textContent=pts;if(b)bumpEl('hs');if(race)raceHud()}
function setTyped(v){$('used').hidden=true;typed=v.slice(0,44);const e=$('typed');e.classList.toggle('empty',!typed);e.firstElementChild.textContent=typed||'Name one of the ten';e.style.justifyContent='';if(typed&&e.firstElementChild.offsetWidth>e.clientWidth-4)e.style.justifyContent='flex-end';$('go').disabled=!typed.trim()}
function key(k){if(phase!=='play'||busy)return;fx.key();H.look=[(Math.random()-.5)*1.6,-.3-Math.random()*.6];if(k==='⌫')setTyped(typed.slice(0,-1));else if(k==='space')setTyped(typed?typed+' ':'');else setTyped(typed+k)}
let digits=false;
function keys(){const R=digits?['1234567890',"-&'.!:/+#",'']:['qwertyuiop','asdfghjkl','zxcvbnm'];
  const mk=(k,c,l)=>{const b=document.createElement('button');b.textContent=l||k;b.dataset.k=k;b.tabIndex=-1;if(c)b.className=c;if(k==='⌫')b.setAttribute('aria-label','Delete');return b};
  $('kb').replaceChildren(...R.map((r,i)=>{const d=document.createElement('div');if(i===2)d.append(mk('mode','w',digits?'abc':'123'));d.append(...[...r].map(k=>mk(k)));if(i===2&&digits)d.append(mk('space','sp','space'));if(i===2)d.append(mk('⌫','w'));return d}),
   ...(digits?[]:[(()=>{const d=document.createElement('div');d.append(mk('space','sp','space'));return d})()]))}
keys();
let rep=0;const endRep=()=>{clearInterval(rep);document.querySelectorAll('#kb .on').forEach(b=>b.classList.remove('on'))};
$('kb').addEventListener('pointerdown',e=>{const b=e.target.closest('button');if(!b)return;e.preventDefault();wake();if(b.dataset.k==='mode'){digits=!digits;keys();return}endRep();b.classList.add('on');key(b.dataset.k);if(b.dataset.k==='⌫')rep=setInterval(()=>key('⌫'),110)});
for(const e of['pointerup','pointercancel'])addEventListener(e,endRep);
addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey)return;
  if(!$('share').hidden){if(e.key==='Escape')$('close').click();return}
  if(!$('tier').hidden){if(e.key==='Enter'){e.preventDefault();climbOn?.()}return}
  if(!$('tiers').hidden){if(e.key==='Escape')$('tiers').hidden=true;return}
  if(!$('about').hidden){if(e.key==='Escape')$('about').hidden=true;return}
  if(!$('past').hidden){if(e.key==='Escape')$('past').hidden=true;return}
  if(!$('lobby').hidden){if(e.key==='Escape')$('lobby').hidden=true;return}
  if(race?.over)return;
  if(fell&&(e.key==='Enter'||e.key===' ')){e.preventDefault();skipFall();return}
  if(phase==='play'){if(!$('ask').hidden){if(e.key==='Enter'||e.key==='y'){e.preventDefault();$('yes').click()}else if(e.key==='Escape'||e.key==='n')$('no').click();return}
    if(e.key==='Enter'){e.preventDefault();submit()}else if(e.key==='Backspace'){e.preventDefault();key('⌫')}else if(e.key===' '){e.preventDefault();key('space')}else if(e.key.length===1)key(e.key)}
  else if(e.key==='Enter'&&document.activeElement===document.body){(phase==='title'?$('daily'):$('sharebtn')).click()}});
$('start').onclick=$('again').onclick=()=>{if(LISTS.length){document.activeElement?.blur();start()}};
$('daily').onclick=()=>{if(!LISTS.length)return;document.activeElement?.blur();if(daily?.day===dayNo())openShare({...daily,isDaily:true});else{track('start');start(true)}};
$('home').onclick=()=>{raceOff();run++;tw=[];phase='title';n=0;pts=0;hist=[];cam.off=0;fallen=fallen.filter(f=>!f.practice);scoot();awakeUp(0);Object.assign(H,{x:SPOT,y:0,rot:0,sx:1,sy:1,cr:0,sit:0,air:0,armL:0,armR:0,mouth:.8,open:0,lid:0,sweat:0,show:1,tier:tierOf(best.n)});opts();show('title')};$('go').onclick=()=>submit();
$('yes').onclick=()=>{busy=false;submit(submit.m)};
$('no').onclick=()=>{busy=false;$('ask').hidden=true;submit.skip=true;setTyped(typed);say('Tap Climb again to go with your spelling, or keep typing.')};
document.querySelectorAll('.snd').forEach(b=>b.onclick=()=>{sound=!sound;store.set('sound',sound);opts();wake();fx.key();b.blur()});
function opts(){const pl={30:'30 sec',15:'15 sec',fast:'Speeds up'}[pace];$('pace').lastElementChild.textContent=pl;$('pace').setAttribute('aria-label',`Free climb clock: ${pl}. Tap to change`);$('ranks').hidden=!best.n;$('how').hidden=!!best.n;$('bn').textContent=best.n;$('bp').textContent=(best.pts||0).toLocaleString('en-US');$('ranks').setAttribute('aria-label',`Your best: shelf ${best.n}, ${best.pts||0} points. See your top 10`);const done=daily&&daily.day===dayNo();$('daily').classList.toggle('done',!!done);const[dt,dn]=$('daily').children[1].children;$('dpts').hidden=!done;if(done)$('dpts').firstElementChild.textContent=daily.pts.toLocaleString('en-US');dt.textContent=done?`Shelf ${daily.n}`:'Daily climb';dn.textContent=done?streak.n>1?days(streak.n):'today':kept()?missed()?'You skipped a day.\nClimb today and I’ll forget it.':streak.n<2?'Two in a row would be a start.':`${streak.n} days running. Don’t slip now.`:'One go. Same shelves for everyone.';$('dare').hidden=!done;document.querySelectorAll('.snd').forEach(b=>{b.setAttribute('aria-pressed',sound);b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="#064844" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.500 9.500z" fill="#064844"/>'+(sound?'<path d="M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>':'<path d="M16 9.500l5 5M21 9.500l-5 5"/>')+'</svg>'})}
$('on').onclick=()=>climbOn?.();$('tshare').onclick=()=>openShare({n,pts,hist,isDaily,alive:true,x:H.x,best:!practice&&best.n>0&&n>best.n,day:dayKey});
$('pace').onclick=()=>{const o=['30','15','fast'];pace=o[(o.indexOf(pace)+1)%3];store.set('pace',pace);opts();wake();fx.key();$('pace').blur()};
// the ladder of ranks, with a mockup-only way to jump just below each one
function tab(ranks){window.Board?.tab();$('tboard').setAttribute('aria-pressed',!ranks);$('tranks').setAttribute('aria-pressed',ranks);$('board').hidden=ranks;$('rankbox').hidden=!ranks}
function openBoard(mine){$('board').replaceChildren(...Array.from({length:10},(_,i)=>row(tops[i],i+1,!!mine&&tops[i]===mine)));openRanks();tab(false);$('board').querySelector('.me')?.scrollIntoView({block:'center'})}
$('tboard').onclick=()=>tab(false);$('tranks').onclick=()=>tab(true);
$('ranks').onclick=()=>{openBoard();tab(!tops.length)};
function openRanks(){$('ladder').replaceChildren(...TIERS.map((t,i)=>{const li=document.createElement('li'),c=document.createElement('canvas'),d=document.createElement('div'),b=document.createElement('b'),s=document.createElement('span');
    c.width=186;c.height=228;const x=c.getContext('2d');x.scale(3,3);guy(x,{x:30,y:72,sc:.43,tier:i+1,mouth:1},.5);
    b.textContent=t.name;s.textContent=`Shelf ${t.n}${best.n>=t.n?', earned':''}`;d.append(b,s);li.classList.toggle('got',best.n>=t.n);li.append(c,d);return li}));$('tiers').hidden=false;$('tiers').firstElementChild.scrollTop=0}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)opts()});
$('tclose').onclick=()=>$('tiers').hidden=true;$('tiers').onclick=e=>{if(e.target===$('tiers'))$('tiers').hidden=true};
opts();scoot();

// drag the bookcase to look back at past climbs
let drag=null;
cv.addEventListener('pointerdown',e=>{if(phase!=='play'){drag={y:e.clientY,x:e.clientX,o:cam.off};try{cv.setPointerCapture(e.pointerId)}catch{}}});
cv.addEventListener('pointermove',e=>{if(drag)cam.off=drag.o-(e.clientY-drag.y)/cam.z});
// A tap on a past climb opens it: what was said, and the ten that would have worked.
let still=false;cv.addEventListener('pointerup',e=>{still=!!drag&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<=8});     // the click that follows opens it, so that click can't land on the sheet's backdrop and close it
cv.addEventListener('click',e=>{if(!still||race||phase==='play')return;still=false;const r=cv.getBoundingClientRect(),x=(e.clientX-r.left-(r.width/2-195*cam.z))/cam.z,y=(e.clientY-r.top-cam.ay)/cam.z+cam.y;
  const f=fallen.findLast(f=>sitters(f.n).includes(f)&&Math.abs(x-(f.rx??f.x))<42*(f.rs||.7)+8&&y>Y(f.n)-112*(f.rs||.7)&&y<Y(f.n)+38*(f.rs||.7));if(f)openPast(f)});
function openPast(f){const l=LISTS.find(x=>x.id===f.id),w=$('pwhy'),b=document.createElement('b'),on=l?` for ${l.title}`:'';     // climbs saved before this only kept the shelf, points and answer
  $('pwhen').textContent=f.t?new Date(f.t).toLocaleDateString('en-US',{month:'long',day:'numeric'}):'';$('pn').textContent=f.n;$('pnl').textContent=f.n?'shelf':'shelves';$('pp').textContent=(f.pts||0).toLocaleString('en-US');
  w.textContent='';if(f.said&&f.rank)w.append(Object.assign(b,{textContent:f.said}),` is #${f.rank}${on}.`);else if(f.said)w.append(Object.assign(b,{textContent:`“${f.said}”`}),` didn’t make the cut${on}.`);else if(l)w.append('You left ',Object.assign(b,{textContent:l.title}),' gathering dust.');
  $('plist').replaceChildren(...(l?tenOf(l):[]).map(e=>{const li=document.createElement('li'),i=document.createElement('i'),s=document.createElement('span');i.textContent=e[0];s.textContent=e[1];li.append(i,s);return li}));
  $('past').hidden=false;$('past').firstElementChild.scrollTop=0;fx.key()}
$('pclose').onclick=()=>$('past').hidden=true;$('past').onclick=e=>{if(e.target===$('past'))$('past').hidden=true};
for(const e of['pointerup','pointercancel'])cv.addEventListener(e,()=>drag=null);
addEventListener('wheel',e=>{if(phase!=='play'&&!e.target.closest?.('#sheet'))cam.off+=e.deltaY/cam.z*.8},{passive:true});

// ---------------------------------------------------------------- race: two cards, one shelf, one clock
// Both climbers get the same question. The first to a right answer takes it, and the other has to find a different one.
// Whoever is up early waits on the next shelf until the question is settled. A miss or a timeout ends that climb, and the
// other plays on alone. Nothing here touches the solo board, streak or used answers.
// The rival is played by the computer. In the app, foeAct and foeFall would be driven by the other phone.
const COLORS=[['Red','#E63E1B'],['Blue','#2F6DB5'],['Green','#4E8F4A'],['Plum','#7A3F86'],['Pink','#D9628C'],['Teal','#1B8A8A']];
let myCol=store.get('color',0), theirs=1, wins=[0,0];
const lane=(i,who)=>{const[a,b]=roam(i);return clamp((a+b)/2,140,250)+(who?44:-44)};
const move=(o,d,to,e=out)=>{const a={};for(const k in to)a[k]=o[k];return tween(d,p=>{for(const k in to)o[k]=lerp(a[k],to[k],e(p))})};
const plate=t=>{$('goal').hidden=!t;$('goal').textContent=t||''};

function raceOff(){if(!race)return;race=null;H.col=null;$('hs0').append($('hs'));$('hp0').prepend($('hp'));$('play').classList.remove('race');$('won').hidden=$('watch').hidden=true}
function raceHud(){$('fs').textContent=race.foe.n;$('fp').textContent=race.me.done?race.foe.pts:race.foe.was;$('mec').classList.toggle('out',race.me.out);$('foec').classList.toggle('out',race.foe.out)}
async function raceStart(){
  wake();raceOff();fallen=fallen.filter(f=>!f.practice);practice=isDaily=false;show1=null;H.gold=0;save=true;tried=[];const id=++run;
  phase='play';fell=0;n=0;pts=0;hist=[];used=[];cur=null;last=null;busy=true;tw=[];floats=[];cam.off=0;
  Object.assign(H,{x:lane(0,0),y:-420,rot:0,sx:1,sy:1,cr:0,sit:0,air:1,armL:1,armR:1,mouth:.8,open:1,lid:0,sweat:0,look:[0,.6],show:1,sc:.94,tier:0,col:COLORS[myCol][1]});
  race={q:0,me:{out:false,done:true,ready:true},foe:{n:0,pts:0,was:0,out:false,done:true,ready:true,tag:'',F:{...H,x:lane(0,1),y:-700,seed:3,col:COLORS[theirs][1]}},taken:[],pair:null,skill:.9+Math.random()*.16,pace:.8+Math.random()*.5,live:false,over:false,why:''};
  $('mes').append($('hs'));$('mep').prepend($('hp'));$('play').classList.add('race');$('mec').firstElementChild.style.background=H.col;$('foec').firstElementChild.style.background=race.foe.F.col;
  show('play');hud();plate('');$('dock').classList.add('off');$('card').classList.add('go');$('tier').hidden=true;awakeUp(0);
  const drop=async(o,from)=>{await tween(from,p=>{o.y=-420*(1-p*p)*(from/420)});if(id!==run)return;Object.assign(o,{y:0,air:0,open:0});dust(o.x,0);jig.set(0,1);fx.land(0,1);move(o,250,{armL:0,armR:0});tween(450,p=>{const e=elastic(p);o.sx=lerp(1.2,1,e);o.sy=lerp(.78,1,e)})};
  await Promise.all([drop(H,420),drop(race.foe.F,620)]);await wait(350);if(id===run)raceAsk()}

function raceAsk(){
  const{me,foe}=race;cur=pick(race.q);used.push(cur.id);race.taken=[];race.pair=null;tried=[];race.live=true;foe.was=foe.pts;
  me.done=me.ready=me.out;foe.done=foe.ready=foe.out;foe.tag='';
  $('cat').textContent=CATS[cur.cat];$('q').textContent=cur.title;$('sub').textContent=cur.sub.split(';')[0];
  limit=15;left=15;due=Date.now()+15600;bobAt=0;const c=$('card');c.classList.remove('go','deal');void c.offsetWidth;c.classList.add('deal');
  plate(foe.out?n>foe.n?'You’ve won. How high can you go?':'One more shelf wins it':'');
  if(me.out)watching();else{setTyped('');$('dock').classList.remove('off');busy=false;H.look=[0,-.7];H.lid=0}
  if(!foe.out)plan();say(`Shelf ${race.q}. Name anything in the top 10: ${cur.title}`)}
function watching(){const{foe}=race;$('dock').classList.add('off');$('wline').textContent=foe.n>n?'Your rival has passed you. How high will they go?':'You’re out. One more shelf and your rival wins.';$('watch').hidden=false}

// The computer: slower and shakier on hard lists and higher shelves, with a different pace and nerve each race.
const chance=()=>clamp([0,.95,.86,.74][cur.tier]*race.skill-race.q*.008,.3,.98);
function choose(){const p=tenOf(cur).filter(e=>!race.taken.some(t=>t.name===e[1]));let r=Math.random()*p.reduce((a,e)=>a+1/(e[0]+1),0);return p.find(e=>(r-=1/(e[0]+1))<=0)||p[0]}
function plan(){const g=Math.sqrt(-2*Math.log(1-Math.random()))*Math.cos(TAU*Math.random());
  const think=(1.8+cur.tier*.9+Math.exp(g*.5)*3)*race.pace*(race.me.out?.5:1);
  race.foe.at=Date.now()+600+think*1000;race.foe.ok=Math.random()<chance();race.foe.pick=choose()}
function raceTick(){const{me,foe}=race,t=Date.now();if(!race.live)return;
  if(busy&&$('ask').hidden){left=(due-t)/1000;$('secs').textContent=clamp(Math.ceil(left),0,15);const c=$('clock');c.firstElementChild.style.transform=`scaleX(${clamp(left/15,0,1)})`;c.classList.toggle('low',left<4.5)}
  if(foe.done)return;
  if(t>=due)return void foeFall(true);
  if(foe.at-t<1100&&foe.tag!=='Taken!')foe.tag='…';
  if(t>=foe.at)foeAct()}
function foeAct(){const{foe}=race;
  if(!foe.ok)return void foeFall(false);
  if(race.taken.some(x=>x.name===foe.pick[1])){foe.tag='Taken!';fx.bonk();foe.pick=choose();foe.at=Date.now()+1300+Math.random()*2600;const f=foe;setTimeout(()=>{if(f.tag==='Taken!')f.tag=''},1100);return}
  race.taken.push({name:foe.pick[1],rank:foe.pick[0],by:1});pairUp(foe.F);foeHop(foe.pick[0])}
// The rival's answer stays secret, rank and points included, until you try the same one or get up with another.
// Once both have answered, the two answers fly either side of whoever is jumping, then hang under the shelf.
function pairUp(who){const a=race.taken.find(t=>!t.by),b=race.taken.find(t=>t.by);if(!a||!b)return;race.pair={a,b,who,t:now};plate('');$('card').classList.add('go');$('dock').classList.add('off')}     // the question is settled, so clear the screen for the jump
async function foeHop(rank){
  const{foe,me}=race,F=foe.F,id=run,i=foe.n,x0=F.x,y0=Y(i),nx=lane(i+1,1),dx=nx-x0,A=S+44,tu=Math.sqrt(A)/(Math.sqrt(A)+Math.sqrt(A-S));foe.done=true;foe.tag='';
  F.look=[clamp(dx/60,-1,1),-1];await move(F,220,{cr:1,sx:1.1,sy:.9});if(id!==run)return;fx.boing();Object.assign(F,{cr:0,open:1});
  await tween(660,p=>{const q=(p-tu)/tu;F.y=y0-A*(1-q*q);F.x=lerp(x0,nx,p);F.sy=1+Math.abs(q)*.1;F.sx=2-F.sy;F.air=Math.min(1,p*7,(1-p)*9);F.armL=F.armR=clamp(p*5,0,1);F.rot=dx*.0014*Math.sin(p*Math.PI)});if(id!==run)return;
  foe.n++;foe.pts+=rank*10;Object.assign(F,{y:Y(foe.n),x:nx,rot:0,air:0,open:0,mouth:1,tier:tierOf(foe.n)});dust(nx,F.y);jig.set(foe.n,1);fx.land(i,0);bumpEl('fs');raceHud();foe.tag=me.done?`#${rank}`:'Up first!';
  if(!me.done)plate('Your rival is up. Which answer is gone?');
  tween(420,p=>{const e=elastic(p);F.sx=lerp(1.22,1,e);F.sy=lerp(.76,1,e)});await wait(650);if(id!==run)return;move(F,260,{armL:0,armR:0,mouth:.8});F.look=[-.7,.7];await wait(race.pair?.who===F?1100:300);if(id!==run)return;foe.ready=true;settle()}
async function foeFall(late){
  const{foe,me}=race,F=foe.F,id=run,y0=Y(foe.n);foe.done=foe.out=true;foe.tag='';
  if(!late){const A=S-BOARD-(F.tier>1?146:122)*F.sc;await move(F,200,{cr:1});if(id!==run)return;F.cr=0;await tween(230,p=>{F.y=y0-A*out(p);F.air=Math.min(1,p*5);F.armL=F.armR=p});if(id!==run)return;fx.bonk();jig.set(foe.n+1,1);burst(F.x,F.y-126,8,C.yel);
    await tween(260,p=>{F.y=y0-A*(1-p*p)});if(id!==run)return;Object.assign(F,{y:y0,air:0});dust(F.x,y0);move(F,300,{armL:0,armR:0})}
  raceHud();if(!me.done)plate(`Your rival is out on shelf ${foe.n}`);F.look=[0,.9];F.sweat=1;move(F,400,{lid:.42,mouth:-1});await move(F,240,{cr:1});if(id!==run)return;
  await tween(330,p=>{F.sit=back(p);F.cr=1-p;F.y=y0-26*Math.sin(p*Math.PI)});if(id!==run)return;F.y=y0;jig.set(foe.n,.4);await wait(500);if(id!==run)return;foe.ready=true;settle()}

async function raceAnswer(h,g){                         // your guess, already past the spelling check
  const{me,foe}=race,id=run;busy=true;
  if(h&&h[0]<=10){me.done=true;race.taken.push({name:h[1],rank:h[0],by:0});pairUp(H);raceHud();await hop(true,h[0],h[1],id);if(id!==run)return;H.look=[.7,.7]
    if(!foe.done){setTyped('');$('typed').firstElementChild.textContent='You’re up. Now wait'}me.ready=true;return settle()}
  if(h&&h[0]<=NEAR&&save){save=false;tried.push(h[1]);hud();await hop('near',h[0],h[1],id);if(id!==run)return;if(Date.now()>=due)return raceLate();setTyped('');busy=false;H.look=[0,-.7];return}
  me.done=me.out=true;race.why=h?`${h[1]} is only #${h[0]} for ${cur.title}.`:`“${g}” isn’t in the top 10 for ${cur.title}.`;$('dock').classList.add('off');raceHud();
  await hop(false,0,'',id);if(id!==run)return;me.ready=true;if(!foe.ready&&!foe.out)watching();settle()}
async function raceLate(){const{me,foe}=race,id=run;busy=true;$('ask').hidden=$('used').hidden=true;me.done=me.out=true;race.why=`Time ran out on ${cur.title}.`;$('dock').classList.add('off');raceHud();
  await slump(id);if(id!==run)return;me.ready=true;settle()}
async function settle(){const{me,foe}=race,id=run;if(!me.ready||!foe.ready||!race.live)return;race.live=false;
  if(me.out&&foe.out){await wait(350);if(id===run)raceEnd();return}
  $('card').classList.add('go');await wait(420);if(id!==run)return;race.q++;raceAsk()}
function raceSkip(){const{foe}=race,F=foe.F;run++;tw=[];floats=[];show1=null;                 // play out the rest of the rival's climb at once
  if(!foe.done||foe.ready&&!foe.out)for(let first=!foe.done;foe.n<60;first=false){if(!first){race.q=foe.n;cur=pick(race.q);used.push(cur.id);race.taken=[]}if(Math.random()>chance()*.94)break;foe.pts+=choose()[0]*10;foe.n++}
  else if(!foe.out)foe.n=Math.max(foe.n,Math.round(-F.y/S));
  foe.out=true;Object.assign(F,{x:lane(foe.n,1),y:Y(foe.n),rot:0,sx:1,sy:1,cr:0,air:0,armL:0,armR:0,open:0,sit:1,mouth:-1,lid:.42,sweat:1,look:[0,.9],tier:tierOf(foe.n)});raceEnd()}
function raceEnd(){
  const{foe}=race,d=n-foe.n||pts-foe.pts,F=foe.F;race.over=true;race.live=false;busy=true;foe.tag='';$('watch').hidden=true;$('dock').classList.add('off');$('card').classList.add('go');plate('');raceHud();
  if(d)wins[d>0?0:1]++;
  $('wt').textContent=d>0?'You win':d<0?'Your rival wins':'Dead heat';
  const gap=Math.abs(n-foe.n),dp=Math.abs(pts-foe.pts);$('wg').textContent=gap?`By ${gap===1?'one shelf':gap+' shelves'}`:dp?`Same shelf, split by ${dp} points`:'Same shelf, same points';
  for(const[k,c,a,b]of[['wa',H.col,n,pts],['wb',F.col,foe.n,foe.pts]]){const e=$(k);e.querySelector('i').style.background=c;e.querySelector('b').textContent=`Shelf ${a}`;e.querySelector('small').textContent=`${b.toLocaleString('en-US')} points`}
  $('wa').classList.toggle('top',d>0);$('wb').classList.toggle('top',d<0);$('wy').textContent=race.why;$('ws').textContent=`Races won: you ${wins[0]}, rival ${wins[1]}`;$('won').hidden=false;
  const W=d>0?H:d<0?F:null;if(W){Object.assign(W,{sit:0,lid:0,sweat:0,mouth:1,cr:0,look:[0,0]});const id=run,y0=W.y;d>0?fx.top():fx.sad();(async()=>{for(let k=0;id===run&&race?.over&&k<40;k++){if(d>0&&k<4)burst(40+Math.random()*310,y0-90-Math.random()*60,16);await tween(460,p=>{W.y=y0-(calm?0:34)*Math.sin(p*Math.PI);W.air=calm?0:Math.sin(p*Math.PI);W.armL=W.armR=1});if(id===run&&race?.over){W.air=0;W.y=y0;await wait(140)}}})()}
  say(`${$('wt').textContent}. ${$('wg').textContent}.`)}
const nameplate=(c,x,y,s,col)=>{c.font='700 9.5px "DM Sans"';const w=c.measureText(s).width+14;rr(c,x-w/2,y+1.2,w,12,3,col);c.fillStyle='#fff';c.textAlign='center';c.fillText(s,x,y+10.6);c.textAlign='left'};
function drawPair(c){const{a,b,who,t}=race.pair,q=clamp((now-t-.3)/.2,0,1),d=inout(clamp((now-t-1.05)/.3,0,1));if(!q)return;
  const base=Y(race.q+1),lim=[clamp(who.x-52,84,126),clamp(338-who.x,84,126)];c.font='700 12.5px "DM Sans"';
  const box=[a,b].map((o,i)=>{const words=o.name.split(' '),L=[''];for(const w of words){const y=(L.at(-1)+' '+w).trim();if(!L.at(-1)||c.measureText(y).width<=lim[i]-16)L[L.length-1]=y;else L.push(w)}
    const S2=L.slice(0,2);if(L.length>2)S2[1]+='…';S2.forEach((x,k)=>{while(x.length>3&&c.measureText(x).width>lim[i]-14)x=x.replace(/…$/,'').slice(0,-1)+'…';S2[k]=x});return{o,L:S2,w:Math.max(44,...S2.map(x=>c.measureText(x).width))+16,h:24+S2.length*14}});
  const gap=lerp(94,6,d),mid=clamp(lerp(who.x,(lane(race.q+1,0)+lane(race.q+1,1))/2,d),6+box[0].w+gap/2,384-box[1].w-gap/2),y0=lerp(who.y-66,base+BOARD+9,d);
  c.save();c.globalAlpha=q;box.forEach((B,i)=>{const x=i?mid+gap/2:mid-gap/2-B.w,col=i?race.foe.F.col:H.col;rr(c,x-2,y0-2,B.w+4,B.h+4,10,col);rr(c,x,y0,B.w,B.h,8,C.cream);c.textAlign='center';c.fillStyle=col;c.font='italic 700 15px Fraunces';c.fillText('#'+B.o.rank,x+B.w/2,y0+16);c.fillStyle=C.pet;c.font='700 12.5px "DM Sans"';B.L.forEach((l,k)=>c.fillText(l,x+B.w/2,y0+31+k*14))});c.textAlign='left';c.restore()}
function drawRace(c){const{foe}=race,F=foe.F,thinking=race.live&&!foe.done&&!calm,s=thinking?Math.abs(Math.sin(now*4.3)):0,g=Y(foe.n),h=Math.max(0,g-F.y);
  if(!F.sit){c.globalAlpha=clamp(.34-h*.002,0,.34);ell(c,F.x,g+3,Math.max(8,30-h*.06),4.5,'#2A1002');c.globalAlpha=1}
  if(!F.sit&&h<2)nameplate(c,F.x,g,'Rival',F.col);if(!H.sit&&Y(n)-H.y<2)nameplate(c,H.x,Y(n),'You',H.col);
  guy(c,{...F,y:F.y-s**.8*8,toe:thinking?Math.min(1,.35+s):0,look:thinking?[Math.sin(now*1.1+2)*.9,-.8]:F.look},now);
  if(foe.tag)tag(c,F.x,F.y-(F.tier>1?146:118),foe.tag)}

// the lobby: pick a color, meet your rival, go
let joined=0,lobbyOn=0;
function lobby(){wake();fx.key();joined=0;const free=COLORS.map((_,i)=>i).filter(i=>i!==myCol);theirs=free[Math.random()*free.length|0];$('lobby').hidden=false;swatches();const t=lobbyOn=performance.now();
  setTimeout(()=>{if(lobbyOn!==t||$('lobby').hidden)return;joined=performance.now();fx.land(1,0);swatches()},1100);requestAnimationFrame(stage)}
function swatches(){$('swatch').replaceChildren(...COLORS.map(([name,hex],i)=>{const b=document.createElement('button'),off=joined&&i===theirs;b.style.background=hex;b.setAttribute('aria-label',off?`${name}, taken by your rival`:name);b.setAttribute('aria-pressed',i===myCol);b.disabled=!!off;b.onclick=()=>{myCol=i;store.set('color',i);if(theirs===myCol)theirs=(myCol+1)%COLORS.length;fx.key();swatches()};return b}));
  $('go2').disabled=!joined;$('go2').lastElementChild.textContent=joined?'Start race':'Waiting for a rival'}
function stage(){if($('lobby').hidden)return;const e=$('stage'),q=Math.min(devicePixelRatio||1,3),w=e.clientWidth,h=e.clientHeight;if(e.width!==w*q){e.width=w*q;e.height=h*q}const c=e.getContext('2d'),t=performance.now()/1000,k=w/300;c.setTransform(q*k,0,0,q*k,0,0);
  c.fillStyle='#F3E7CC';c.fillRect(0,0,150,170);c.fillStyle='#BFD6CD';c.fillRect(150,0,150,170);const g=c.createLinearGradient(0,0,0,40);g.addColorStop(0,'rgba(45,20,4,.3)');g.addColorStop(1,'rgba(45,20,4,0)');c.fillStyle=g;c.fillRect(0,0,300,40);wood(c,146,0,8,142,3,'#7A4828');wood(c,0,140,300,16,9,C.wal);
  const b=Math.abs(Math.sin(t*3.4))*(calm?0:4);guy(c,{x:75,y:140-b,sc:.94,col:COLORS[myCol][1],mouth:1,look:[.7,0]},t);nameplate(c,75,141,'You',COLORS[myCol][1]);
  if(joined){const p=clamp((performance.now()-joined)/420,0,1),s=1-elastic(clamp((performance.now()-joined-420)/450,.001,1));guy(c,{x:225,y:140-(1-p*p)*180,sc:.94,sx:p<1?1:1+.2*s,sy:p<1?1:1-.2*s,air:p<1?1:0,armL:p<1?1:0,armR:p<1||t%5<1.6?1:0,seed:3,col:COLORS[theirs][1],mouth:1,look:[-.7,0]},t);if(p===1)nameplate(c,225,141,'Rival',COLORS[theirs][1])}
  else{c.setLineDash([6,6]);c.strokeStyle='rgba(6,72,68,.45)';c.lineWidth=2;c.beginPath();c.roundRect(194,38,62,94,8);c.stroke();c.setLineDash([]);for(let i=0;i<3;i++)ell(c,213+i*12,86,3,3,`rgba(6,72,68,${.25+.6*Math.max(0,Math.sin(t*5-i))})`)}
  requestAnimationFrame(stage)}
$('race').onclick=()=>{if(LISTS.length){document.activeElement?.blur();lobby()}};
$('go2').onclick=()=>{$('lobby').hidden=true;raceStart()};$('leave').onclick=()=>$('lobby').hidden=true;
$('rematch').onclick=()=>raceStart();$('rhome').onclick=()=>$('home').click();$('wskip').onclick=raceSkip;

// ---------------------------------------------------------------- drawing
let W=0,Hh=0,D=1;const cache=new Map();let wall=null;
function size(){W=innerWidth;Hh=innerHeight;D=Math.min(devicePixelRatio||1,3);cv.width=W*D;cv.height=Hh*D;cache.clear();wall=null}
addEventListener('resize',size);
const res=()=>Math.min(4,Math.ceil(D*1.4));
function sheet(w,h,f){const c=document.createElement('canvas'),q=res();c.width=w*q;c.height=h*q;const x=c.getContext('2d');x.scale(q,q);f(x);return c}
function shelf(i){if(!cache.has(i)){cache.set(i,sheet(CASE,S+2,x=>{x.translate(0,S-BOARD);paintShelf(x,i)}));if(cache.size>12)for(const k of cache.keys())if(Math.abs(k-Math.round(-cam.y/S))>6){cache.delete(k)}}return cache.get(i)}
function frame(dt){
  now+=dt;
  for(const x of[...tw]){x.t+=dt;const p=Math.min(1,x.t/x.d);x.f(p);if(p===1){tw=tw.filter(y=>y!==x);x.r()}}
  const asking=phase==='play'&&cur&&(!busy||!$('ask').hidden);
  bob=lerp(bob,asking&&!calm?1:0,1-Math.exp(-dt*(asking?5:16)));if(asking)bobAt+=dt*(left<limit*.3?5.2:left<limit*.55?4:3.1);
  if(asking){const o=Math.ceil(left);left=(due-Date.now())/1000;$('secs').textContent=clamp(Math.ceil(left),0,limit);   // wall clock, so leaving the app doesn't stop it
    const c=$('clock');c.firstElementChild.style.transform=`scaleX(${clamp(left/limit,0,1)})`;c.classList.toggle('low',left<limit*.3);if(left<6&&Math.ceil(left)!==o)fx.tick();if(left<=0)timeout()}
  if(race)raceTick();
  // frame the climber between the card and the keyboard
  const box=k=>$(k).getBoundingClientRect(); let top=60,bot=Hh-20,want=Y(n),pad=46;
  if(phase==='title'){top=$('sign').offsetTop+$('sign').offsetHeight;bot=box('cta').top;want=0;pad=bot-top>286?138:74}
  else if(phase==='play'){top=$('card').offsetTop+$('card').offsetHeight+($('goal').hidden?0:18);bot=Hh-$('dock').offsetHeight;pad=42;
    if(!$('tier').hidden){top=60;bot=Hh-$('tier').offsetHeight;pad=40;if(!calm&&Math.random()<dt*34)parts.push({x:POST+Math.random()*(CASE-2*POST),y:Y(n)-S-20,vx:(Math.random()-.5)*60,vy:20+Math.random()*50,r:3+Math.random()*6,rot:0,vr:(Math.random()-.5)*8,l:0,d:1.3,k:[C.red,C.yel,C.sage,C.cream][Math.random()*4|0],slow:1})}}
  else{top=20;bot=Hh-$('sheet').offsetHeight;pad=52}
  let reach=148;                                       // a race keeps the next shelf in view too, so you can watch the rival land on it
  if(race){want=Y(race.over?Math.max(n,race.foe.n):race.q);reach=race.over?165:race.foe.out?148:310;if(race.pair){top=64;bot=Hh-24}else if(race.over){top=60;bot=Hh-$('won').offsetHeight}else if(!$('watch').hidden)bot=Hh-$('watch').offsetHeight}
  const z=clamp(Math.min(Math.min(W,540)/CASE,(bot-top)/(pad+reach)),race?.42:.5,1.6), e=1-Math.exp(-dt*(phase==='play'?6.5:5));
  if(phase!=='play'&&!drag){}cam.off=clamp(cam.off,-Math.max(best.n,n,2)*S+(-want),-want+0);if(phase==='play')cam.off=0;
  if(!cam.init){cam.init=1;cam.z=z;cam.ay=bot-pad*z}
  cam.z=lerp(cam.z,z,e);cam.ay=lerp(cam.ay,bot-pad*cam.z,e);if(!(phase==='play'&&H.show===0))cam.y=lerp(cam.y,want+cam.off,drag?1:e);cam.shake*=Math.exp(-dt*11);
  for(const[k,v]of awake)awake.set(k,v),glow.set(k,lerp(glow.get(k)||0,v,1-Math.exp(-dt*4)));
  for(const[k,v]of jig)v<.01?jig.delete(k):jig.set(k,v*Math.exp(-dt*5));
  paint(ctx,W,Hh,D,cam);
  for(const p of parts){p.l+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.puff){p.vx*=.94}else p.vy+=(p.slow?90:520)*dt;p.rot+=(p.vr||0)*dt}parts=parts.filter(p=>p.l<p.d);
  for(const f of floats)f.t+=dt;floats=floats.filter(f=>f.t<1.5)}
const glow=new Map();
// light on its toes while you think; quicker, sweatier and less sure as the clock runs down
function bounce(){const late=left<limit*.3, hot=late?1:left<limit*.55?.4:0, s=Math.abs(Math.sin(bobAt*Math.PI/2)), up=s**.8*bob, side=Math.sin(bobAt*Math.PI/2)*bob, press=(1-s)**3*bob;
  return{...H,x:H.x+side*2.5,y:H.y-up*(8+hot*3),rot:H.rot+side*.035,sx:H.sx*(1+press*.06-up*.015),sy:H.sy*(1-press*.07+up*.025),toe:Math.min(1,.35+up)*bob,cr:H.cr+press*.25,armL:H.armL+bob*(.1+s*.12+hot*.12),armR:H.armR+bob*(.1+s*.12+hot*.12),mouth:lerp(H.mouth,late?-.15:.8,bob),sweat:Math.max(H.sweat,late?bob:0),look:typed||left>limit-3?H.look:[Math.sin(now*1.3)*.9,-.75+Math.sin(now*.9)*.2]}}
// only: the shelf number when painting a share card, which seats the climber there
function paint(c,w,h,d,k,only){
  const card=only!==undefined, mine=card?fallen.findLast(f=>f.n===only):null;
  c.setTransform(d,0,0,d,0,0);const sx=(Math.random()-.5)*k.shake,sy=(Math.random()-.5)*k.shake;
  const ox=w/2-195*k.z, X=x=>x*k.z+ox, YY=y=>(y-k.y)*k.z+k.ay;
  if(ox>0){if(!wall||wall.w!==w||wall.h!==h){wall=document.createElement('canvas');wall.w=w;wall.h=h;wall.width=w*d;wall.height=(h+184)*d;const x=wall.getContext('2d');x.scale(d,d);paintWall(x,w,h+184,0)}
    const o=((-k.y*k.z*.45)%184+184)%184;c.drawImage(wall,0,o-184,w,h+184)}
  c.translate(sx,sy);
  if(ox>0){c.fillStyle='rgba(20,8,0,.28)';c.fillRect(X(0)-8,0,(CASE*k.z)+22,YY(120))}
  c.translate(ox,k.ay-k.y*k.z);c.scale(k.z,k.z);
  const lo=Math.max(0,Math.floor(-(k.y+(h-k.ay)/k.z)/S)-1), i1=Math.max(lo,Math.ceil(-(k.y-k.ay/k.z)/S));
  if(lo<=0){paintBase(c,-ox/k.z-20,(w-ox)/k.z+20)}
  for(let i=lo;i<=i1;i++){const j=jig.get(i)||0,jy=calm?0:Math.sin(now*46)*j*3;c.save();c.translate(0,Y(i)+jy);if(card){c.beginPath();c.rect(0,-S+BOARD,CASE,S+2);c.clip();paintShelf(c,i,i!==only,i===only+1&&tierOf(only)?TIERS[tierOf(only)-1].name:'')}else c.drawImage(shelf(i),0,-S+BOARD,CASE,S+2);c.restore()}
  for(let i=lo;i<=i1;i++){if(card&&i!==only)continue;const j=jig.get(i)||0;c.save();c.beginPath();c.rect(POST,Y(i)-S+BOARD,CASE-2*POST,S-BOARD);c.clip();c.translate(0,Y(i)-Math.abs(Math.sin(now*16))*j*5);liveShelf(c,i,calm?0:now,card?+(i===only):glow.get(i)||0);c.restore();}
  if(!card&&!race&&phase==='play'&&here.n===n&&n>0){const p=clamp((now-here.t)/.5,0,1),z=calm?1:1+.55*(1-elastic(p)),ten=n%10===0,t='Shelf '+n;c.save();c.translate(CASE/2,Y(n)+10);c.scale(z,z);c.font='700 14px "DM Sans"';const w=c.measureText(t).width+42;
    c.shadowColor='rgba(30,12,0,.5)';c.shadowBlur=5;c.shadowOffsetY=2;rr(c,-w/2,-11.5,w,23,5,ten?'#8E220A':'#8A5A12');c.shadowColor='transparent';
    const g=c.createLinearGradient(0,-10.5,0,10.5);g.addColorStop(0,ten?'#F2674A':'#FFD76A');g.addColorStop(1,ten?C.red:'#E9A91D');rr(c,-w/2+1,-10.5,w-2,21,4,g);
    c.fillStyle=ten?C.cream:'#3B2008';c.textAlign='center';c.fillText(t,0,5);for(const d of[-1,1])ell(c,d*(w/2-9),0,1.7,1.7,ten?C.cream:'#8A5A12');c.restore()}
  // His best climb is a pennant on that shelf. Once he climbs past it, it comes up the post with him.
  if(!card&&!race){const at=phase==='play'&&!practice&&n>best.n?n:best.n;flagAt=Math.abs(at-flagAt)<.004?at:lerp(flagAt,at,.14);
    if(flagAt>.5){const v=Math.min(1,Math.abs(at-flagAt)*3),q=Math.sin(now*(2.4+v*14))*(2+v*3);c.save();c.translate(CASE-POST,Y(flagAt)-40);c.scale(1+v*.25,1+v*.25);poly(c,[[0,-16],[-52,-16+q],[-44,-6+q],[-52,4+q],[0,4]],C.red);c.fillStyle=C.cream;c.font='700 11px "DM Sans"';c.fillText('Best',-37,-2+q*.6);c.restore()}}
  for(let i=Math.ceil(Math.max(lo,1)/10)*10;i<=i1;i+=10)if(!card||i===only){c.save();c.translate(0,Y(i));sign(c,i,calm?0:now);c.restore()}
  if(!card)for(let i=lo;i<=i1;i++){const here=phase==='play'&&i===n;sitters(i).forEach(f=>{if(f===mine)return;const age=fallen.length-1-fallen.indexOf(f), fresh=phase==='over'&&!age;
      const sulk=!age&&!(phase==='play'&&n>=f.n), nap=!sulk&&!here&&(f.x*7+f.n*3+age)%3<1, size=fresh?.94:.72-.055*age;
      f.rx=lerp(f.rx??f.x,f.x,.09);f.rs=lerp(f.rs??size,size,.09);f.m=lerp(f.m??(sulk?-1:.7),sulk?-1:here?.9:nap?.35:.7,.08);
      guy(c,{x:f.rx,y:Y(i),sc:f.rs,sit:1,mouth:f.m,lid:sulk?.42:nap?1:0,look:here?[clamp((H.x-f.x)/80,-1,1),-.4]:sulk?[0,.9]:[Math.sin(now*.5+f.x)*.7,-.1],fade:fresh?0:clamp(.14+age*.1,0,.6),seed:f.x*.13+i,sweat:fresh?1:0,tier:tierOf(f.n)},now);
      if(nap&&!calm){const p=(now*.45+f.x)%1;c.globalAlpha=Math.sin(p*Math.PI)*.8;c.fillStyle=C.pet;c.font=`italic 700 ${9+p*6}px Fraunces`;c.fillText('z',f.rx+18*f.rs+p*10,Y(i)-78*f.rs-p*22);c.globalAlpha=1}
      if(!age&&f.said&&(phase==='title'||here&&!busy))tag(c,f.x,Y(i)-88,f.said)})}
  if(!card&&race)drawRace(c);
  if(!card&&show1?.ray>0)drawRays(c);
  if(card)guy(c,{x:clamp(shared.x??SPOT,...roam(only)),y:Y(only),sc:.94,tier:tierOf(only),...(only||shared.alive?{armL:1,armR:1,mouth:1,open:only>=10?.6:0}:{armR:1,mouth:.6,look:[0,-.3]})},now);
  else if(H.show&&phase!=='over'){const g=Y(n),hgt=Math.max(0,g-H.y);if(!H.sit){c.globalAlpha=clamp(.34-hgt*.002,0,.34);ell(c,H.x,g+3,30-hgt*.06>8?30-hgt*.06:8,4.5,'#2A1002');c.globalAlpha=1}
    if(phase==='title'){const w=(now%6);guy(c,{...H,armR:w<1.6?1:0,mouth:1,look:[Math.sin(now*.7)*.8,-.2]},now)}else guy(c,bob>.01?bounce():H,now)}
  if(card)return;
  for(const p of parts){const q=1-p.l/p.d;c.globalAlpha=p.puff?q*.75:Math.min(1,q*2);p.puff?ell(c,p.x,p.y,p.r*(2-q),p.r*(2-q),p.k):pip(c,p.x,p.y,p.r,p.k,p.rot);c.globalAlpha=1}
  if(race?.pair)drawPair(c);
  if(show1)drawReveal(c,k);
  for(const f of floats){const p=f.t/1.5,s=f.t<.3?elastic(f.t/.3)*1:1;c.save();c.globalAlpha=clamp((1-p)*4,0,1);c.translate(clamp(f.x,96,294),f.y-out(p)*20);c.scale(s,s);c.textAlign='center';c.lineJoin='round';
    const txt=(t,y,font,col,lw)=>{c.font=font;c.strokeStyle=C.cream;c.lineWidth=lw;c.strokeText(t,0,y);c.fillStyle=col;c.fillText(t,0,y)};
    if(f.bad)txt(f.a,0,`italic 700 ${f.sz||34}px Fraunces`,C.red,f.sz?7:9);else{let b=f.b;c.font='700 16px "DM Sans"';while(b.length>4&&c.measureText(b).width>200)b=b.slice(0,-2);if(b!==f.b)b+='…';txt(f.a,0,'italic 700 48px Fraunces',C.red,11);txt(b,22,'700 16px "DM Sans"',C.pet,7);txt((f.c?f.c+' ':'')+f.p,41,'700 14px "DM Sans"',C.pet,6)}c.restore()}
}
function tag(c,x,y,s){c.font='700 11px "DM Sans"';while(s.length>3&&c.measureText(s).width>84)s=s.replace(/…$/,'').slice(0,-1)+'…';const w=c.measureText(s).width+16,cx=clamp(x,POST+w/2+3,CASE-POST-w/2-3);rr(c,cx-w/2,y-20,w,20,8,C.cream);poly(c,[[x-5,y-1],[x+5,y-1],[x,y+5]],C.cream);c.fillStyle=C.pet;c.textAlign='center';c.fillText(s,cx,y-6);c.textAlign='left'}

// ---------------------------------------------------------------- share card
const KEYS=['','1️⃣','2️⃣','3️⃣','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣','🔟'];
let flagAt=best.n, newBest=false;
let shared=null;                                      // the result on the card: {n,pts,hist,isDaily}
const dareLine=n=>n?'Can you beat that?':'The bar is on the floor.';
const SITE=document.querySelector('link[rel=canonical]')?.href||location.href.split(/[?#]/)[0], LINK=SITE.replace(/^https?:\/\//,'').replace(/\/$/,'');
const MARK=r=>r>10?'':r===10?'⭐':'🔟';
const shareText=()=>{const{n,pts,hist,isDaily}=shared;return `Top Shelf${isDaily?` #${(shared.day??dayNo())+1}`:''} 🃏 ${n?`Shelf ${n}`:'Ground floor'} · ${pts.toLocaleString('en-US')} pts\n${hist.map(MARK).join('')}${shared.alive?'':'❌'}\n${shared.best?'🏆 New best climb\n':''}${LINK}`;}
let shot=null;
async function card(){const{n,pts,hist,isDaily,place}=shared;const c=document.createElement('canvas'),w=1080,h=1350;c.width=w;c.height=h;const x=c.getContext('2d');
  const k={y:Y(n),z:2.77,ay:1050,shake:0},sj=[...jig];jig.clear();paint(x,w,h,1,k,n);sj.forEach(([a,b])=>jig.set(a,b));wall=null;
  const px=540+(clamp(shared.x??SPOT,...roam(n))-195)*k.z;
  if(n>=10){x.setTransform(1,0,0,1,0,0);const r=rng(n*31+pts),gx=px,cols=[C.yel,C.red,C.sage,C.cream,C.pet,C.yel];
    for(let i=0;i<70;i++){const px=60+r()*960,py=520+r()*640,sz=9+r()*13,rot=r()*TAU,col=cols[r()*cols.length|0];if(Math.abs(px-gx)<120&&py>640&&py<1060)continue;x.globalAlpha=.95;pip(x,px,py,sz,col,rot)}x.globalAlpha=1}
  x.setTransform(1,0,0,1,0,0);
  const tall=place?430:346,shade=(b,y,f)=>{x.shadowColor='rgba(30,12,0,.35)';x.shadowBlur=b;x.shadowOffsetY=y;f();x.shadowColor='transparent';x.shadowBlur=0;x.shadowOffsetY=0};
  shade(30,10,()=>rr(x,72,66,936,tall,44,C.cream));
  x.save();x.translate(540,134);x.scale(.5,.5);x.translate(-363,-305);x.fillStyle=C.pet;x.fill(WORDMARK,'evenodd');x.restore();
  x.textAlign='center';x.fillStyle=C.red;x.font='italic 700 38px Fraunces';x.fillText(isDaily?`Daily Climb, ${dayName(shared.day)}`:'The Climb',540,214);
  x.fillStyle='rgba(6,72,68,.22)';x.fillRect(538.5,250,3,132);
  [[n,n?'shelf':'shelves',318,C.pet],[pts.toLocaleString('en-US'),'points',762,C.red]].forEach(([v,l,cx,col])=>{x.fillStyle=col;x.font='700 128px Fraunces';x.fillText(v,cx,340);x.fillStyle=C.pet;x.font='700 34px "DM Sans"';x.fillText(l,cx,384)});
  if(place){const t=`${place}${['th','st','nd','rd'][place<4?place:0]} in the world today`;x.font='700 38px "DM Sans"';const pw=x.measureText(t).width+128;rr(x,540-pw/2,409,pw,64,32,C.yel);x.fillStyle=C.pet;x.fillText(t,540,454);for(const d of[-1,1])pip(x,540+d*(pw/2-36),441,14,C.pet)}
  // the climb itself: a little bookcase of its own, a shelf for each answer, the first at the bottom
  const all=hist.filter(r=>r<=10),max=shared.alive?14:13,cut=all.length>max?all.length-max+1:0,rows=[...all.slice(cut),...(shared.alive?[]:[0])],m=rows.length+(cut?1:0);
  if(rows.length>1||shared.alive){const pad=12,top=66+tall+22,room=1300-top-2*pad,p=Math.min(92,room/m),s=Math.min(70,p-14),bw=s+36,cx=px>=540?72+bw/2:1008-bw/2,bh=p*m+2*pad,y0=1300-pad;
  shade(20,8,()=>rr(x,cx-bw/2,1300-bh,bw,bh,22,C.cream));
  if(cut){x.fillStyle=C.pet;x.font=`700 ${s*.66}px "DM Sans"`;x.fillText('+'+cut,cx,y0-p/2+s*.22)}
  rows.forEach((r,i)=>{const b=y0-(i+(cut?1:0))*p,t=b-8-s;if(r){x.save();x.beginPath();x.roundRect(cx-bw/2,1300-bh,bw,bh,22);x.clip();x.fillStyle='#8A5230';x.fillRect(cx-bw/2,b-7,bw,7);x.restore()}
    rr(x,cx-s/2,t-(r?0:-4),s,s,s*.18,r?(r===10?C.yel:C.pet):C.red);x.fillStyle=r===10?C.pet:C.cream;x.font=`italic 700 ${s*.62}px Fraunces`;const my=t+s/2;if(r)x.fillText(r,r===10?cx:cx-s*.03,my+s*.21);else{const q=s*.2,yy=my+4;line(x,[[cx-q,yy-q],[cx+q,yy+q]],C.cream,s*.11);line(x,[[cx+q,yy-q],[cx-q,yy+q]],C.cream,s*.11)}});}
  if(shared.best){x.save();x.translate(872,92);x.rotate(.09);x.shadowColor='rgba(30,12,0,.3)';x.shadowBlur=14;x.shadowOffsetY=5;rr(x,-128,-34,256,68,34,C.yel);x.shadowColor='transparent';pip(x,-92,0,15,C.pet);x.fillStyle=C.pet;x.font='700 34px "DM Sans"';x.fillText('Best climb',18,12);x.restore()}
  x.font='700 42px "DM Sans"';const dw=x.measureText(dareLine(n)).width+110;shade(20,8,()=>rr(x,540-dw/2,1214,dw,86,43,C.red));x.fillStyle='#fff';x.font='700 42px "DM Sans"';x.fillText(dareLine(n),540,1271);
  return new Promise(r=>c.toBlob(r,'image/png'))}
$('sharebtn').onclick=()=>openShare({n,pts,hist,isDaily,x:H.x,best:newBest,day:dayKey});
const worldRank=r=>{const k=r.isDaily&&!r.alive&&r.n&&(r.day??dayNo())===dayNo()?window.Board?.standing()?.rank:0;return k>=1&&k<=10?k:0};
async function openShare(r){shared=r;r.place=worldRank(r);$('note').textContent=r.isDaily&&!r.alive?`Fresh shelves at ${nextAt()}.`:'';track('share-open');shot=await card();if($('shot').src)URL.revokeObjectURL($('shot').src);$('shot').src=URL.createObjectURL(shot);$('share').hidden=false}
$('close').onclick=()=>$('share').hidden=true;$('share').onclick=e=>{if(e.target===$('share'))$('share').hidden=true};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(shareText());track('share-copy');$('note').textContent='Copied. Now paste it to someone who thinks they’re clever.'}catch{$('note').textContent='Copying was blocked here. Press and hold the picture instead.'}};
// Some apps drop the words when a picture comes with them, so the link rides in the words and never on its own.
const picture=()=>new File([shot],`top-shelf-climb-${shared.n}.png`,{type:'image/png'});
const canSend=!!navigator.share, canSendPicture=()=>{try{return!!navigator.canShare?.({files:[picture()]})}catch{return false}};
$('send').hidden=!canSend;$('copy').classList.toggle('main',!canSend);
$('send').onclick=async()=>{const text=shareText();try{await navigator.share({text});track('share-sent');$('note').textContent='Sent. Now we wait.'}catch(e){if(e?.name!=='AbortError')$('copy').click()}};
$('save').onclick=async()=>{if(canSend&&canSendPicture()){try{await navigator.share({files:[picture()]});track('share-save')}catch{}return}
  const a=document.createElement('a');a.href=$('shot').src;a.download=`top-shelf-climb-${shared.n}.png`;a.click();track('share-save');$('note').textContent='Saved.'};

// ---------------------------------------------------------------- go
let prev=0;function loop(t){const dt=Math.min(.05,(t-prev)/1000||0);prev=t;frame(dt);requestAnimationFrame(loop)}
function unpack(b){const r=rng(PACK),t=[...Array(256).keys()],back=new Uint8Array(256);for(let i=255;i>0;i--){const j=r()*(i+1)|0;[t[i],t[j]]=[t[j],t[i]]}t.forEach((v,i)=>back[v]=i);
  return JSON.parse(new TextDecoder().decode(new Uint8Array(b).map((v,i)=>back[v])))}
async function boot(d){
  size();awakeUp(0);
  await Promise.all([(window.SHELVES?Promise.resolve(Uint8Array.from(atob(window.SHELVES),c=>c.charCodeAt(0)).buffer):fetch('shelves.dat').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()})).then(b=>LISTS=unpack(b)),document.fonts.load('700 12px "DM Sans"'),document.fonts.load('700 12px Fraunces'),document.fonts.load('italic 700 12px Fraunces')]).catch(()=>{if(!LISTS.length)$('daily').children[1].children[1].textContent='The shelves didn’t load. Reload to try again.'});
  cache.clear();scoot();const l=d?.id&&LISTS.find(x=>x.id===d.id);
  if(l){n=d.n;pts=d.pts;hist=d.hist;used=d.used;practice=!!d.practice;H.tier=tierOf(n);isDaily=!!d.isDaily;save=d.save!==false;dayKey=d.dayKey||0;if(isDaily)deck=dailyLists(dayKey);phase='play';H.y=Y(n);H.x=landing(n);cam.y=Y(n);awakeUp(n);show('play');hud();ask(l);tried=d.tried||[];setTyped(d.typed||'')}
  requestAnimationFrame(loop)}
boot();
// how it works, and the way to the app
$('info').onclick=()=>{$('about').hidden=false;track('info')};$('aclose').onclick=()=>$('about').hidden=true;$('about').onclick=e=>{if(e.target===$('about'))$('about').hidden=true};
document.querySelectorAll('a.app').forEach(a=>a.addEventListener('click',()=>track('app-click')));
// ---------------------------------------------------------------- the global top shelf (added by top-shelf-board/tools/board.mjs)
const BOARD_API="https://top-shelf-board.robthomasapps.workers.dev",BOARD_GAME="0bd02eb8ef5e";
// The global top shelf on the web daily: one board a day, shared by everyone who plays.
// tools/board.mjs puts this at the end of the built game.js, inside the game's own block, and writes in the calls the game makes here:
//   Board.begin(day)  a daily climb starts        Board.note(typed, entry)  an answer was judged (entry null = miss or clock)
//   Board.keep()      the game saved its progress Board.over()              the results are showing
//   Board.tab()       the game switched to one of its own tabs
// The game itself asks Board.standing() for the world rank when it draws the share card (since 29 December 2026).
// It sends what was typed, never a score: the server replays the answers and works out the shelf and points itself.
// Nothing here can break the climb: every call is wrapped, and with the server away the page is just the page it was.
(()=>{
const API=BOARD_API.replace(/\/$/,''),GAME=BOARD_GAME;
const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e};
const ord=k=>k+(k%100>10&&k%100<14?'th':['th','st','nd','rd'][k%10]||'th');
const num=v=>v.toLocaleString('en-US');
const safe=f=>(...a)=>{try{return f(...a)}catch(e){console.warn('board',e)}};
const hex=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(b=>b.toString(16).padStart(2,'0')).join('');

// ---------------------------------------------------------------- talking to the server
async function api(method,path,body){
  const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),9000);
  try{const r=await fetch(API+path,{method,signal:stop.signal,...(body?{headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
    let j={};try{j=await r.json()}catch{}return{status:r.status,ok:r.ok,body:j}}
  catch{return{status:0,ok:false,body:{}}}finally{clearTimeout(timer)}}

// ---------------------------------------------------------------- the climb being played
// Kept on this device next to the game's own saved daily: {day,key,token,from,events,sent,dead,me}.
// key is a random number made for this one climb. It says nothing about the player or the device.
let rec=store.get('board',null),pend=[],t0=0,asking=false;
const put=()=>store.set('board',rec);
const today=()=>dayNo();
if(rec&&rec.day<today()-1){rec=null;store.set('board',null)}

function begin(day){
  rec={day,key:hex(16),token:null,from:0,events:[],sent:false,dead:false,me:null};pend=[];t0=Date.now();put();stamp()}
// The server's start stamp. If it can't be had now it is asked for again at the next shelf, noting how far the climb had got.
async function stamp(){
  if(!rec||rec.token||asking||rec.sent)return;asking=true;const mine=rec;
  const r=await api('POST','/v1/climbs/start',{day:mine.day,key:mine.key});asking=false;
  if(r.ok&&r.body.token&&rec===mine&&!mine.sent){mine.token=r.body.token;mine.from=mine.events.length+pend.length;put()}
  else if(r.status===409)mine.dead=true}                         // the wrong day, by this device's clock or because the day has since closed: no board for this climb
function note(typed,entry){if(rec&&!rec.sent)pend.push({t:typed,e:entry,ms:Date.now()-t0})}
function keep(){if(!rec||rec.sent)return;rec.events.push(...pend);pend=[];put();stamp()}
function over(){keep();showSpot();send()}

let tries=0;
async function send(){
  const mine=rec;if(!mine||mine.sent||mine.dead||send.busy)return;send.busy=true;
  if(!mine.token){await stamp();if(mine.dead){send.busy=false;delete mine.events;put();return}}     // the server was out of reach all climb long: stamp it now, marked as late
  const r=await api('POST','/v1/climbs',{day:mine.day,key:mine.key,token:mine.token,from:mine.from,game:GAME,client:'web',events:mine.events});send.busy=false;
  if(rec!==mine)return;
  if(r.ok){mine.sent=true;mine.me=r.body;delete mine.events;put();showSpot();showPlate();if(mine.me.canName&&!$('over').hidden)setTimeout(safe(openClaim),900);return}
  if(r.status===0||r.status>=500||r.status===429){if(++tries<=3)setTimeout(send,[0,2500,9000,30000][tries]);return}   // the network or the server: try again, and at the next visit
  mine.dead=true;delete mine.events;put()}                         // the day has closed, or this page is too old: let it go

const me=()=>rec&&rec.day===today()&&rec.sent&&rec.me&&!rec.me.held?rec.me:null;
const played=()=>!!(daily&&daily.day===today());

// ---------------------------------------------------------------- the result: where this climb stands in the world
function showSpot(){
  const m=me();if(!m||!m.rank||!m.n||$('over').hidden)return;
  const s=$('spot');s.hidden=false;s.classList.remove('best');s.classList.add('world');$('sn').textContent=ord(m.rank);
  s.querySelector('small').textContent='in the world ›';s.setAttribute('aria-label',`${ord(m.rank)} in the world today. See the global top shelf`);
  $('sheet').querySelector('.res').classList.add('three');s.onclick=()=>openGlobal();
  $('live').textContent=`${ord(m.rank)} in the world today.`}

// ---------------------------------------------------------------- the board
let box,data=null,loading=false,failed=false,tick=0;
function build(){
  if(box)return;const seg=$('seg');
  seg.prepend(el('button',{id:'tglobal',textContent:'Global',onclick:()=>gtab()}));$('tboard').textContent='Yours';
  $('tiers').firstElementChild.prepend(el('p',{id:'gday'}));
  box=el('div',{id:'gboard',hidden:true});$('board').before(box);
}
function gtab(){
  build();for(const[id,on]of[['tglobal',true],['tboard',false],['tranks',false]])$(id).setAttribute('aria-pressed',on);
  $('board').hidden=$('rankbox').hidden=true;box.hidden=false;$('tiers').classList.add('global');
  $('tiers').querySelector('h2').textContent='Global top shelf';$('gday').textContent='Daily climb · '+dayName();
  draw();load();clearInterval(tick);tick=setInterval(()=>{if($('tiers').hidden||box.hidden)clearInterval(tick);else draw()},30000)}
function tab(){if(!box)return;box.hidden=true;$('tglobal').setAttribute('aria-pressed',false);$('tiers').classList.remove('global');$('tiers').querySelector('h2').textContent='Your top shelf'}
function openGlobal(){build();openBoard();gtab();$('tiers').firstElementChild.scrollTop=0}

async function load(){
  if(loading)return;loading=true;failed=false;const m=me(),day=today();
  const r=await api('GET',`/v1/board?day=${day}${m?'&id='+m.id:''}`);loading=false;
  if(r.ok&&Array.isArray(r.body.top)){data=r.body;if(m&&data.me){rec.me=data.me;put();showPlate()}}else failed=true;
  if(box&&!box.hidden)draw()}

const plate=n=>el('span',{className:'gp'},el('i'),el('span',{textContent:n}),el('i'));
function row(place,c,mine,lone){
  const r=el(mine&&c.canName?'button':'div',{className:'grow'+(mine?' me':'')+(lone?' lone':'')+(c?'':' open')});r.append(plate(place));
  if(!c){r.append(el('span',{className:'gn',textContent:'Open'}));return r}
  const name=mine?(c.name||'You'):(c.name||'Anonymous');
  r.append(el('span',{className:'gn'+(c.name||mine?'':' anon')},el('span',{textContent:name+(mine&&c.canName?' ›':'')}),...(place===1&&!lone?[el('i',{className:'star'})]:[])),
    el('b',{textContent:'Shelf '+c.n}),el('strong',{},num(c.pts)+' ',el('small',{textContent:'pts'})));
  if(mine&&c.canName){r.setAttribute('aria-label','You are '+ord(place)+'. Add your name');r.onclick=()=>openClaim()}
  return r}
const left=at=>{const m=Math.max(0,Math.round((at-Date.now())/6e4)),h=Math.floor(m/60);return h?`${h}h ${m%60}m`:`${m}m`};
function draw(){
  if(!box)return;const m=me(),day=today();
  if(data&&data.day!==day)data=null;
  if(!data){box.replaceChildren(...Array.from({length:10},(_,i)=>row(i+1,null)),
    failed?el('p',{className:'gfoot'},'The board didn’t load. ',el('button',{className:'glink',textContent:'Try again',onclick:()=>{failed=false;draw();load()}})):el('p',{className:'gfoot',textContent:'Loading today’s top shelf…'}),foot());
    box.classList.toggle('wait',!failed);return}
  box.classList.remove('wait');const top=data.top,mineIn=m&&top.some(t=>t.me),rows=Array.from({length:10},(_,i)=>top[i]?row(i+1,top[i].me&&m?{...top[i],canName:m.canName}:top[i],!!top[i].me):row(i+1,null));
  if(m&&!mineIn&&m.rank)rows.push(row(m.rank,{n:m.n,pts:m.pts},true,true));
  let line;const tenth=top[9];
  if(m&&!mineIn&&tenth&&m.n>0){const ds=tenth.n-m.n,dp=tenth.pts-m.pts;line=ds>0?`${ds} ${ds===1?'shelf':'shelves'} off the top 10`:`${num(Math.max(dp,10))} points off the top 10`}
  else if(top.length<10)line=top.length?`${10-top.length} ${top.length===9?'spot':'spots'} open`:'Nobody’s up here yet';
  else line=`${num(data.total)} climbers today`;
  box.replaceChildren(...rows,el('p',{className:'gfoot',textContent:`${line} · resets in ${left(data.resetsAt)}`}),foot())}
// Share once today's climb is played, the red Daily climb button before it. Both are the start screen's own button.
function foot(){
  const done=played(),go=el('button',{className:'big'+(done?'':' red'),onclick:()=>{$('tiers').hidden=true;$('daily').click()}},el('i'),el('span',{textContent:done?'Share':'Daily climb'}),el('i'));
  const shut=el('button',{className:'alt',textContent:'Done',onclick:()=>{$('tiers').hidden=true}});
  return el('div',{className:'gtwo'},...(done||phase==='title'?[go]:[]),shut)}

// ---------------------------------------------------------------- the way in, on the start screen
let plateBtn;
function showPlate(){
  if(!plateBtn){plateBtn=el('button',{id:'gplate',onclick:()=>openGlobal()},el('i'),el('span'),el('i'));$('sign').append(plateBtn)}
  const m=me();plateBtn.children[1].textContent=m&&m.rank&&m.rank<=10&&m.n?`${ord(m.rank)} in the world ›`:'Global top shelf ›';
  plateBtn.setAttribute('aria-label',m&&m.rank&&m.rank<=10&&m.n?`You are ${ord(m.rank)} in the world today. See the global top shelf`:'See the global top shelf')}

// ---------------------------------------------------------------- a name, for a climb that made the ten
let claim;
function openClaim(){
  const m=me();if(!m||!m.canName)return;
  if(!claim){
    const stage=el('canvas',{width:966,height:465}),input=el('input',{id:'gname',type:'text',maxLength:12,placeholder:'3 to 12 letters',autocomplete:'off',autocapitalize:'off',spellcheck:false,enterKeyHint:'done'});
    input.setAttribute('autocorrect','off');input.setAttribute('aria-describedby','ghint');
    claim=el('div',{id:'claim',hidden:true},el('form',{noValidate:true},stage,el('p',{id:'cday'}),el('h2',{id:'crank'}),
      el('label',{htmlFor:'gname',textContent:'Your name on the global top shelf'}),input,el('p',{id:'ghint'}),
      el('button',{className:'big red',type:'submit'},el('i'),el('span',{textContent:'Take my spot'}),el('i')),
      el('button',{id:'cskip',type:'button',textContent:'Not today',onclick:()=>{claim.hidden=true}})));
    claim.setAttribute('role','dialog');claim.setAttribute('aria-label','You made the global top shelf');document.body.append(claim);
    claim.addEventListener('click',e=>{if(e.target===claim)claim.hidden=true});
    claim.firstElementChild.addEventListener('submit',e=>{e.preventDefault();take()});
    input.addEventListener('input',()=>hint())}
  $('cday').textContent='Daily climb · '+dayName();$('crank').textContent=ord(m.rank)+' in the world';
  $('gname').value=store.get('name','')||'';hint();claim.hidden=false;paintStage(claim.querySelector('canvas'));
  $('live').textContent=`You are ${ord(m.rank)} in the world today. Choose a name for the global top shelf.`}
function hint(text,bad){const h=$('ghint');h.textContent=text||'Everyone playing today will see it.';h.classList.toggle('bad',!!bad)}
const NAME=/^\p{Script=Latin}[\p{Script=Latin}\p{Nd}_]*$/u;
async function take(){
  const m=me(),name=$('gname').value.trim(),btn=claim.querySelector('.big');if(!m||btn.disabled)return;
  if([...name].length<3||[...name].length>12||!NAME.test(name)||/__|_$/.test(name)){hint('3 to 12 letters or numbers, starting with a letter.',true);$('gname').focus();return}
  btn.disabled=true;const r=await api('POST',`/v1/climbs/${m.id}/name`,{key:rec.key,name});btn.disabled=false;
  if(r.ok){rec.me=r.body;put();store.set('name',name);claim.hidden=true;data=null;openGlobal();return}
  if(r.status===409&&r.body.error==='not-in-the-ten'){rec.me={...m,canName:false};put();claim.hidden=true;data=null;openGlobal();return}   // overtaken while typing
  hint(r.status===422?'That name isn’t available. Try another.':r.status===400?'3 to 12 letters or numbers, starting with a letter.':r.status===429?'Too many tries from here today.':'That didn’t go through. Try again.',true);$('gname').focus()}
// The card himself, cheering on the shelf he reached: the same picture the share card is made from, cropped around him.
function paintStage(c){
  const x=c.getContext('2d'),n=daily?.n||0,was=shared;x.setTransform(1,0,0,1,0,0);
  try{shared={...daily,isDaily:true};                             // the game's painter reads where he stood from the result being shared
    const big=el('canvas',{width:1080,height:1350}),bx=big.getContext('2d'),k={y:Y(n),z:2.77,ay:1050,shake:0},sj=[...jig];
    jig.clear();paint(bx,1080,1350,1,k,n);sj.forEach(([a,b])=>jig.set(a,b));wall=null;
    const gx=540+((daily?.x??SPOT)-195)*k.z,w=900,h=w*c.height/c.width,l=Math.max(0,Math.min(1080-w,gx-w/2));
    x.drawImage(big,l,1098-h,w,h,0,0,c.width,c.height)}
  catch(e){console.warn('board stage',e);x.fillStyle='#F8BC27';x.fillRect(0,0,c.width,c.height)}
  finally{shared=was}}

// While the name sheet is up the keyboard belongs to it, not to the game.
addEventListener('keydown',e=>{if(!claim||claim.hidden)return;e.stopPropagation();if(e.key==='Escape')claim.hidden=true},true);

// ---------------------------------------------------------------- go
window.Board={begin:safe(begin),note:safe(note),keep:safe(keep),over:safe(over),tab:safe(tab),open:safe(openGlobal),
  // for the share card: {rank,total,beats,name} of today's climb once the server has scored it, else null
  standing:()=>{const m=me();return m&&m.rank?{rank:m.rank,total:m.total,beats:m.beats,name:m.name}:null}};
safe(()=>{build();showPlate();
  if(rec&&!rec.sent&&!rec.dead&&played()&&daily.day===rec.day&&rec.events)send();     // a climb left halfway, or one that didn't get through last time
  else if(me())load()})();
})();
}
