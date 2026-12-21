/* Shared helpers: saving, money words, charts. Every game uses P (the course object). */
window.P={G:{},LV:[],WORDS:[]};
(()=>{
const KEY='pakka-v1';
let S;try{S=JSON.parse(localStorage.getItem(KEY))}catch(e){}
S=Object.assign({ses:{},best:{},prac:{},size:0,plan:{},last:null,at:0,who:null,lang:'en'},S||{});
P.S=S;P.save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
P.$=(s,e)=>(e||document).querySelector(s);P.$$=(s,e)=>[...(e||document).querySelectorAll(s)];
/* words for the chosen language; P.en is on for pages not translated yet. {0} {1} are filled in */
P.GU={};P.gu=()=>S.lang==='gu'&&!P.en;
P.t=(s,...a)=>((P.gu()&&P.GU[s])||s).replace(/\{(\d)\}/g,(_,i)=>a[i]);const tr=P.t;
P.esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
P.rnd=n=>Math.floor(Math.random()*n);P.pick=a=>a[P.rnd(a.length)];
P.shuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=P.rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
P.clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
/* ₹ in Indian style: 1,25,000; lakh and crore for big sums */
P.rs=n=>(Math.round(n)<0?'−':'')+'₹'+Math.abs(Math.round(n)).toLocaleString('en-IN');
P.big=n=>{const a=Math.abs(n),s=n<0?'−':'';if(a>=9.995e6)return s+'₹'+(+(a/1e7).toFixed(2)).toLocaleString('en-IN')+tr(' crore');if(a>=1e5)return s+'₹'+ +(a/1e5).toFixed(a>=1e6?1:2)+tr(' lakh');return P.rs(n)};
P.pc=(n,d=1)=>{const t=+Math.abs(n).toFixed(d);return(n<0&&t?'−':'')+t+'%'};
/* a number with its thing: 1 pack, 2 packs, 250 g */
const MANY={pack:'packs',loaf:'loaves',litre:'litres',share:'shares',year:'years',trade:'trades'};
P.qty=(n,u)=>u==='kg'&&n<1?Math.round(n*1000)+' '+tr('g'):(+n.toFixed(2)).toLocaleString('en-IN')+' '+tr(n===1?u:MANY[u]||u);
/* the player’s answer was not the best one but is still sensible: do not paint it red */
P.alsoFine=el=>P.$$('.wrong',el).forEach(b=>b.classList.remove('wrong'));
P.unit=(n,u)=>u==='rs'?P.rs(n):u==='big'?P.big(n):u==='%'?P.pc(n):n.toLocaleString('en-IN')+(u?' '+u:'');
/* yearly return of a list of cash flows, one per year (money out is negative) */
P.irr=f=>{let a=-.9,b=1;const v=r=>f.reduce((s,x,i)=>s+x/Math.pow(1+r,i),0);for(let i=0;i<80;i++){const m=(a+b)/2;v(m)>0?a=m:b=m}return (a+b)/2*100};
/* feedback box with a Continue button; nothing ever moves on by itself */
P.say=(el,kind,title,text,next,label)=>{const d=document.createElement('div');d.className='say pop '+kind;d.setAttribute('role','status');d.innerHTML=`<b>${title}</b><p>${text||''}</p>`;el.append(d);
  if(next){const b=document.createElement('button');b.className='pri';b.textContent=label||tr('Continue');b.style.marginTop='.8rem';b.onclick=next;el.append(b);b.focus({preventScroll:true});const r=b.getBoundingClientRect();if(r.bottom>innerHeight)b.scrollIntoView({block:'end'})}return d};
/* a set of one-tap answers; calls back with the index chosen */
P.ask=(el,opts,right,cb,cls)=>{const d=document.createElement('div');d.className='opts '+(cls||'');opts.forEach((o,i)=>{const b=document.createElement('button');b.innerHTML=o;b.onclick=()=>{P.$$('button',d).forEach((x,j)=>{x.disabled=true;if(j===right)x.classList.add('right')});if(i!==right)b.classList.add('wrong');cb(i,i===right)};d.append(b)});el.append(d);return d};
P.score=(right,total)=>Math.round(right/Math.max(1,total)*100);

/* ---------- charts ---------- */
/* charts are drawn narrower on a phone, so labels stay readable instead of shrinking; z = label size */
const dim=()=>{const ph=innerWidth<=560;return ph?{ph,W:330,z:[15,16.5,18][P.S.size||0]}:{ph,W:680,z:14}};
const T=(x,y,s,a,z)=>`<text x="${x}" y="${y}" font-size="${z||15}" text-anchor="${a||'start'}">${s}</text>`;
const nice=(a,b)=>{const r=(b-a)/4||1,m=Math.pow(10,Math.floor(Math.log10(r))),q=[1,2,2.5,5,10].find(k=>k*m>=r)*m,o=[];for(let v=Math.ceil(a/q)*q;v<=b;v+=q)o.push(v);return o};
/* series:[{v:[numbers],c:colour,w:width,dash}], x:[labels], fmt */
P.line=({series,x,fmt,h=300,zero,title})=>{
  const {ph,W,z:fz}=dim(),L=8,R=ph?fz*(P.gu()?5:4.1):P.gu()?96:86,Tp=14,B=30,n=Math.max(...series.map(s=>s.v.length),x?x.length:0),all=series.flatMap(s=>s.v).filter(v=>v!=null);
  let lo=zero?0:Math.min(...all),hi=Math.max(...all);if(hi===lo)hi=lo+1;const pad=(hi-lo)*.05;hi+=pad;if(!zero)lo-=pad;
  const X=i=>L+(W-L-R)*i/Math.max(1,n-1),Y=v=>Tp+(h-Tp-B)*(1-(v-lo)/(hi-lo));fmt=fmt||P.big;
  let o=`<svg class="ch" viewBox="0 0 ${W} ${h}" role="img" aria-label="${P.esc(title||'Line chart')}">`;
  nice(lo,hi).forEach(v=>{o+=`<line x1="${L}" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e2eae2"/>`+T(W-R+6,Y(v)+5,fmt(v).replace(' lakh','L').replace(' crore','Cr'),'start',fz)});
  if(x){const k=Math.min(ph?3:6,n);for(let i=0;i<k;i++){const j=Math.round(i*(n-1)/Math.max(1,k-1));if(x[j]!=null)o+=T(X(j),h-9,x[j],i?(i===k-1?'end':'middle'):'start',fz)}}
  series.forEach(s=>{let d='',pen=0;s.v.forEach((v,i)=>{if(v==null){pen=0;return}d+=(pen?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1);pen=1});o+=`<path d="${d}" fill="none" stroke="${s.c}" stroke-width="${s.w||3}" ${s.dash?'stroke-dasharray="7 6"':''} stroke-linejoin="round"/>`});
  return o+'</svg>'};
P.key=a=>`<div class="key">${a.map(([c,t])=>`<span><i style="background:${c}"></i>${t}</span>`).join('')}</div>`;
P.C={a:'#1d3f8f',b:'#d06a00',c:'#14713f',d:'#8a2f9b',g:'#8b9aa5',r:'#b3261e'};
/* bars:[{o,h,l,c,v}], opts: mas:[[values,colour]], lines:[[price,label,colour]], vol, mark:index */
P.candle=(bars,o={})=>{
  const {ph,W,z:fz}=dim(),H=o.h||360,R=ph?fz*3.6:64,Vh=o.vol?70:0,Tp=12,B=o.x?28:12,n=o.slots||bars.length,ch=H-Tp-B-Vh;
  let lo=Math.min(...bars.map(b=>b.l)),hi=Math.max(...bars.map(b=>b.h));(o.lines||[]).forEach(l=>{lo=Math.min(lo,l[0]);hi=Math.max(hi,l[0])});const p=(hi-lo)*.06||1;lo-=p;hi+=p;
  const s=(W-R-8)/n,X=i=>8+s*(i+.5),Y=v=>Tp+ch*(1-(v-lo)/(hi-lo)),w=Math.max(1.6,Math.min(26,s*.66)),f=v=>v>=1000?Math.round(v).toLocaleString('en-IN'):v.toFixed(v<100?1:0);
  let q=`<svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="${P.esc(o.title||'Price chart')}">`;
  nice(lo,hi).forEach(v=>{q+=`<line x1="4" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e2eae2"/>`+(o.noaxis?'':T(W-R+6,Y(v)+5,f(v),'start',fz))});
  if(o.mark!=null)q+=`<rect x="${X(o.mark)-s*.75}" y="${Tp}" width="${s*1.5}" height="${ch}" fill="#fdf0d2"/>`;
  bars.forEach((b,i)=>{const c=b.c>=b.o?'#14713f':'#b3261e',t=Y(Math.max(b.o,b.c)),z=Math.max(1.5,Math.abs(Y(b.o)-Y(b.c)));q+=`<line x1="${X(i)}" x2="${X(i)}" y1="${Y(b.h)}" y2="${Y(b.l)}" stroke="${c}" stroke-width="${Math.max(1.2,w*.12)}"/><rect x="${X(i)-w/2}" y="${t}" width="${w}" height="${z}" fill="${b.c>=b.o?'#fff':c}" stroke="${c}" stroke-width="${w<4?1:2}"/>`});
  if(Vh){const m=Math.max(...bars.map(b=>b.v))||1;bars.forEach((b,i)=>{const z=(Vh-12)*b.v/m;q+=`<rect x="${X(i)-w/2}" y="${H-B-z}" width="${w}" height="${z}" fill="${o.vmark===i?'#e39a0c':'#a9b8c6'}"/>`})}
  (o.mas||[]).forEach(([v,c])=>{let d='',pen=0;v.forEach((y,i)=>{if(y==null||y<lo||y>hi){pen=0;return}d+=(pen?'L':'M')+X(i).toFixed(1)+' '+Y(y).toFixed(1);pen=1});q+=`<path d="${d}" fill="none" stroke="${c}" stroke-width="2.6"/>`});
  (o.lines||[]).forEach(([v,t,c])=>{q+=`<line x1="4" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}" stroke="${c}" stroke-width="2.5" stroke-dasharray="9 6"/><rect x="6" y="${Y(v)-13}" width="${14+t.length*9}" height="24" rx="5" fill="${c}"/><text x="13" y="${Y(v)+5}" font-size="16" font-weight="600" style="fill:#fff">${t}</text>`});
  if(o.x)q+=T(8,H-8,o.x[0],'start',fz)+T(W-R,H-8,o.x[1],'end',fz);
  return q+'</svg>'};
/* real daily bars, unpacked once */
const cache={};
P.bars=s=>{if(cache[s])return cache[s];const r=CANDLES.s[s],d=r.d,days=r.days||CANDLES.days,o=[];let p=0;for(let i=0;i<d.length;i+=5){p+=d[i];o.push({d:days[i/5],o:(p+d[i+1])/r.m,h:(p+d[i+2])/r.m,l:(p+d[i+3])/r.m,c:p/r.m,v:d[i+4]})}return cache[s]=o};
P.stocks=()=>Object.keys(CANDLES.s).filter(s=>s!=='^NSEI');
P.ma=(b,n)=>b.map((_,i)=>i<n-1?null:b.slice(i-n+1,i+1).reduce((s,x)=>s+x.c,0)/n);
P.rsi=(b,n=14)=>{let g=0,l=0;const o=[null];for(let i=1;i<b.length;i++){const d=b[i].c-b[i-1].c,u=Math.max(d,0),w=Math.max(-d,0);if(i<=n){g+=u/n;l+=w/n;o.push(i===n?100-100/(1+g/(l||1e-9)):null)}else{g=(g*(n-1)+u)/n;l=(l*(n-1)+w)/n;o.push(100-100/(1+g/(l||1e-9)))}}return o};
P.day=d=>new Date(d+'T00:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
})();
