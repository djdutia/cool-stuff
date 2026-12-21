/* Quick games. Each is G.name(el, cfg, done); it draws in el and calls done({score, msg}) once. */
(()=>{const tr=P.t,G=P.G,{say,ask,shuf,score,$,$$}=P;
const head=(i,n,st)=>`<div class="prog num"><span>${tr('{0} of {1}',i+1,n)}</span>${st>1?`<span class="up">${tr('{0} in a row',st)}</span>`:''}</div>`;

/* Sort: one card at a time into the right box */
G.sort=(el,c,done)=>{const q=shuf(c.i).slice(0,c.n||12);let i=0,ok=0,st=0;
  const go=()=>{if(i>=q.length)return done({score:score(ok,q.length),msg:tr('{0} of {1} in the right box.',ok,q.length)});
    const [t,b,why]=q[i];el.innerHTML=head(i,q.length,st)+`<div class="item pop">${t}</div>`;
    ask(el,c.b,b,(_,r)=>{r?(ok++,st++):st=0;i++;say(el,r?'good':'bad',r?tr(P.pick(['Yes.','Right.','Well sorted.'])):tr('This one is: {0}',c.b[b]),why,go)},'c')};go()};

/* Red flag hunt: tap the suspicious phrases. part = plain text, or [text, isFlag, why] */
G.flags=(el,c,done)=>{const ms=c.m;let i=0,got=0,tot=0,extra=0;
  const go=()=>{if(i>=ms.length)return done({score:P.clamp(score(got-extra*.5,tot),0,100),msg:tr('You caught {0} of {1} warning signs',got,tot)+(extra?tr(extra>1?', and suspected {0} harmless phrases':', and suspected {0} harmless phrase',extra):'')+tr('.')});
    const m=ms[i],F=m.p.filter(x=>Array.isArray(x)&&x[1]).length;tot+=F;
    el.innerHTML=head(i,ms.length)+`<p><b>${m.from}</b></p><div class="chat"></div><p class="dim small" style="margin-top:.6rem">${tr(F?'Tap every phrase that worries you. Then press the button.':'Tap any phrase that worries you. There may be none.')}</p>`;
    const box=$('.chat',el);m.p.forEach(x=>{if(Array.isArray(x)){const b=document.createElement('button');b.className='ph';b.textContent=x[0];b.setAttribute('aria-pressed','false');b.onclick=()=>{const on=b.classList.toggle('on');b.setAttribute('aria-pressed',on)};b._x=x;box.append(b)}else box.append(document.createTextNode(x))});
    const b=document.createElement('button');b.className='pri';b.textContent=tr('I have checked it');el.append(b);
    b.onclick=()=>{b.remove();let h=0,e=0,list='';$$('.ph',box).forEach(p=>{const on=p.classList.contains('on'),[t,f,w]=p._x;p.disabled=true;if(f){p.classList.add('hit');if(on)h++;list+=`<li><b>${t.trim()}</b>${on?'':tr(' (missed)')}: ${w}</li>`}else if(on){e++;p.classList.add('fine');list+=`<li class="up"><b>${t.trim()}</b>: ${w||tr('this part is harmless.')}</li>`}});got+=h;extra+=e;i++;
      say(el,h===F&&!e?'good':'info',F?tr('You caught {0} of {1}.',h,F):tr(e?'This message was genuine.':'Correct. This one is genuine.'),`<ul>${list}</ul>${m.end||''}`,go)}};go()};

/* Guess the number, then see the truth */
G.slide=(el,c,done)=>{const q=c.i;let i=0,sum=0;
  const go=()=>{if(i>=q.length)return done({score:Math.round(sum/q.length),msg:tr('Being surprised is the point. Surprises are what we remember.')});
    const {q:t,min,max,step,ans,u,why}=q[i],half=Math.abs((ans-min)/(max-min)-.5)<.15?.2:.5,mid=+(Math.round((min+(max-min)*half)/step)*step).toFixed(2); /* never start on the answer */
    el.innerHTML=head(i,q.length)+`<h3>${t}</h3><div class="pick">${P.unit(mid,u)}</div><input type="range" min="${min}" max="${max}" step="${step}" value="${mid}" aria-label="${tr('Your guess')}">`;
    const r=$('input',el);r.oninput=()=>$('.pick',el).textContent=P.unit(+r.value,u);
    const b=document.createElement('button');b.className='pri';b.textContent=tr('This is my guess');el.append(b);
    b.onclick=()=>{b.remove();r.disabled=true;const off=Math.abs(r.value-ans)/(max-min),s=Math.round(P.clamp(100-off*170,20,100));sum+=s;i++;
      say(el,off<.12?'good':'info',`${tr(off<.05?'Spot on':off<.12?'Very close':'The answer')}: ${P.unit(ans,u)}`,`${tr('You guessed {0}.',P.unit(+r.value,u))} ${why}`,go)}};go()};

/* Match words with plain meanings */
G.match=(el,c,done)=>{const all=shuf(c.pairs==='words'?P.WORDS.filter(w=>!c.lv||w[2]<=c.lv).map(w=>[w[0],w[1]]):c.pairs),sets=[];const per=5,max=c.n||10;for(let i=0;i<Math.min(all.length,max);i+=per)sets.push(all.slice(i,i+per));let s=0,miss=0,tot=sets.flat().length;
  const go=()=>{if(s>=sets.length)return done({score:P.clamp(score(tot-miss*.5,tot),0,100),msg:miss?tr(miss>1?'All matched, with {0} wrong tries.':'All matched, with {0} wrong try.',miss):tr('All matched without a mistake.')});
    const a=sets[s],r=shuf(a);let sel=null,left=a.length;
    el.innerHTML=`<p class="dim">${tr('Tap a word, then tap its meaning. Set {0} of {1}.',s+1,sets.length)}</p><div class="pairs"><div>${a.map((p,i)=>`<button data-l="${i}">${p[0]}</button>`).join('')}</div><div>${r.map(p=>`<button data-r="${a.indexOf(p)}">${p[1]}</button>`).join('')}</div></div><div class="out" role="status"></div>`;
    const out=$('.out',el);
    $$('[data-l]',el).forEach(b=>b.onclick=()=>{$$('.sel',el).forEach(x=>x.classList.remove('sel'));b.classList.add('sel');sel=b});
    $$('[data-r]',el).forEach(b=>b.onclick=()=>{if(!sel){out.innerHTML=`<p class="say info">${tr('First tap a word on the left.')}</p>`;return}
      if(b.dataset.r===sel.dataset.l){[b,sel].forEach(x=>{x.className='right';x.disabled=true});sel=null;out.innerHTML='';if(!--left){s++;say(el,'good',tr('Set complete.'),'',go)}}
      else{miss++;b.classList.add('wrong');setTimeout(()=>b.classList.remove('wrong'),900);out.innerHTML=`<p class="say bad">${tr('Not that one. Try another meaning for “{0}”.',sel.textContent)}</p>`}})};go()};

/* Put things in order: tap them first to last */
G.rank=(el,c,done)=>{const rs=c.r;let k=0,miss=0,tot=0;
  const go=()=>{if(k>=rs.length)return done({score:P.clamp(score(tot-miss*.6,tot),0,100),msg:miss?tr(miss>1?'In order, with {0} wrong taps.':'In order, with {0} wrong tap.',miss):tr('Perfect order.')});
    const {q,o,why}=rs[k];let at=0;tot+=o.length;el.innerHTML=head(k,rs.length)+`<h3>${q}</h3><ol class="rank"></ol><div class="opts"></div><div class="out" role="status"></div>`;
    shuf(o).forEach(t=>{const b=document.createElement('button');b.innerHTML=t;b.onclick=()=>{if(t===o[at]){at++;const li=document.createElement('li');li.innerHTML=t;li.className='pop';$('.rank',el).append(li);b.remove();$('.out',el).innerHTML='';if(at===o.length){k++;say(el,'good',tr('That is the order.'),why,go)}}else{miss++;$('.out',el).innerHTML=`<p class="say bad">${tr('Not yet. Something else comes before this.')}</p>`}};$('.opts',el).append(b)})};go()};

/* A life story: each choice moves the meters */
G.story=(el,c,done)=>{const m=Object.assign({},c.m);let i=0,good=0;const show=()=>`<div class="meters">${Object.entries(m).map(([k,v])=>`<span>${k}<b class="${v<0?'down':''}">${k in (c.plain||{})?v:P.rs(v)}</b></span>`).join('')}</div>`;
  const go=()=>{if(i>=c.s.length)return done({score:score(good,c.s.length),msg:(c.end||'')+' '+Object.entries(m).map(([k,v])=>`${k}: ${k in (c.plain||{})?v:P.rs(v)}`).join(', ')+'.'});
    const s=c.s[i];el.innerHTML=head(i,c.s.length)+show()+`<p class="big">${s.t}</p>`;const best=s.o.findIndex(o=>o[3]);
    ask(el,s.o.map(o=>o[0]),best,(j,r)=>{const o=s.o[j];Object.entries(o[1]||{}).forEach(([k,v])=>m[k]+=v);if(o[3])good++;i++;$('.meters',el).outerHTML=show();say(el,o[3]?'good':'bad',tr(o[3]?'A sound choice.':'A costly lesson.'),o[2],go)},'one')};
  go()};

/* Impulse Bazaar: buy, wait or walk past. [item, price, kind: need|want|trap, after 30 days] */
G.shop=(el,c,done)=>{const q=shuf(c.i);let i=0,ok=0,spent=0,saved=0;const Y=15,f=Math.pow(1.1,Y);
  const go=()=>{if(i>=q.length)return done({score:score(ok,q.length),msg:saved<1?tr('You spent {0} and kept nothing. Next time, try “Wait 30 days” on the wants.',P.rs(spent)):tr('You spent {0} and kept {1}. If that {1} earned 10% a year (an assumption), it would be about {2} in {3} years.',P.rs(spent),P.rs(saved),P.big(saved*f),Y)});
    const [t,p,k,why]=q[i];el.innerHTML=head(i,q.length)+`<div class="meters"><span>${tr('Spent')}<b>${P.rs(spent)}</b></span><span>${tr('Kept')}<b class="up">${P.rs(saved)}</b></span></div><div class="item pop">${t}<br>${P.rs(p)}</div>`;
    const o=['Buy it now','Wait 30 days','Walk past'].map(x=>tr(x)),right={need:0,want:1,trap:2}[k];
    ask(el,o,right,(j,r)=>{i++;const fine=r||(k==='want'&&j===2)||(k==='trap'&&j===1);if(fine){ok++;P.alsoFine(el)}if(j===0||(j===1&&k==='need'))spent+=p;else saved+=p;say(el,fine?'good':'bad',tr(fine?'Well judged.':k==='need'?'This was a real need.':'The bazaar won this one.'),why,go)},'c')};go()};

/* Bulk or small pack? Invented household sums, worked out in front of you.
   [item, unit, small [size, price each], bulk [size, price each], monthly use [from, to], months it stays good] */
const PACKS=[['Rice','kg',[5,62],[25,54],[4,8],9],['Cooking oil','litre',[1,158],[15,139],[2,4],9],['Atta','kg',[5,46],[25,40],[5,10],2],['Washing powder','kg',[1,120],[6,92],[1,2],24],['Curd','kg',[.4,95],[5,70],[2,4],7/30],['Turmeric','kg',[.2,310],[2,230],[.1,.2],10],['Almonds','kg',[.25,920],[3,790],[.2,.4],5],['Biscuits','pack',[2,30],[24,25],[4,8],4],['Toilet cleaner','litre',[1,190],[5,150],[1,2],24],['Tomatoes','kg',[1,40],[10,26],[3,5],.3],['Tea','kg',[.5,480],[5,420],[.5,.8],12],['Bread','loaf',[1,45],[6,38],[6,10],.2]];
const near=(x,s)=>+(Math.round(x/s)*s).toFixed(2);
/* Every sum uses the rounded numbers on the screen. A trip is drawn again if it would be too close to call. */
P.trip=([t,u,[sq,sp],[bq,bp],[a,b],life])=>{const whole=u==='pack'||u==='loaf';let use,eat,real;
  do{use=near(a+Math.random()*(b-a),whole?1:b<1?.05:.5);eat=Math.min(bq,use*life);if(eat<bq)eat=near(eat,whole?1:eat<1?.05:.5);real=bq*bp/eat}while(eat<bq&&(eat>.9*bq||Math.abs(real/sp-1)<.12));
  return{t,u,sq,sp,bq,bp,life,use,eat,real,big:real<sp}};
G.bulk=(el,c,done)=>{const n=c.n||6,q=shuf(PACKS).slice(0,n),Q=P.qty;let i=0,ok=0;
  const go=()=>{if(i>=n)return done({score:score(ok,n),msg:tr('{0} of {1} trips done wisely. A low price only helps on what you really use.',ok,n)});
    const {t,u,sq,sp,bq,bp,life,use,eat,real,big}=P.trip(q[i]),L=life<1?tr('{0} days',Math.round(life*30)):tr('{0} months',life),U=tr(u);
    el.innerHTML=head(i,n)+`<div class="item">${tr(t)}</div><div class="grid2"><p><b>${tr('Small pack')}</b><br>${tr('{0} at {1} a {2}',Q(sq,u),P.rs(sp),U)}<br>${tr('You pay {0}',P.rs(sq*sp))}</p><p><b>${tr('Bulk pack')}</b><br>${tr('{0} at {1} a {2}',Q(bq,u),P.rs(bp),U)}<br>${tr('You pay {0}',P.rs(bq*bp))}</p></div><p class="eg">${tr('Your home uses about {0} a month. It stays good for {1}.',Q(use,u),L)}</p>`;
    ask(el,[tr('Buy small'),tr('Buy in bulk')],big?1:0,(_,r)=>{if(r)ok++;i++;say(el,r?'good':'bad',tr(big?'Bulk wins here.':'Small wins here.'),eat<bq?tr('In {0} you will use only about {1} of the {2}. The rest goes bad. You paid {3}, so each {4} you use really costs about {5}, not {6}. In the small pack it costs {7}.',L,Q(eat,u),Q(bq,u),P.rs(bq*bp),U,P.rs(real),P.rs(bp),P.rs(sp)):tr('You will finish all {0} before it goes bad. Each {1} costs {2} instead of {3}, so you save {4} in all. Store it well, and do not start using more because there is more.',Q(bq,u),U,P.rs(bp),P.rs(sp),P.rs((sp-bp)*bq)),go)},'c')};go()};

/* Ordinary questions. [question, [options], right index, why] */
G.quiz=(el,c,done)=>{const q=c.i;let i=0,ok=0;
  const go=()=>{if(i>=q.length)return done({score:score(ok,q.length),msg:tr('{0} of {1} right.',ok,q.length)});
    const [t,o,a,why]=q[i],order=c.keep?o.map((_,k)=>k):shuf(o.map((_,k)=>k));el.innerHTML=head(i,q.length)+`<p class="big"><b>${t}</b></p>`;
    ask(el,order.map(k=>o[k]),order.indexOf(a),(_,r)=>{if(r)ok++;i++;say(el,r?'good':'bad',tr(r?'Right.':'Not quite.'),why,go)},'one')};go()};
})();
