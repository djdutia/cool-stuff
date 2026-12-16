/* Save and resume by name + email, through /api/investor. The device always keeps its own copy,
   so the course works the same with no internet. The money plan is never sent. */
(()=>{const tr=P.t,{S,$}=P,local=P.save;let timer,busy=0,dirty=0,state='ok';
const pack=()=>({ses:S.ses,best:S.best,prac:S.prac,last:S.last,at:S.at||0});
const doneN=d=>Object.values(d.ses||{}).filter(s=>s.stars).length,lessons=n=>tr(n===1?'{0} finished lesson':'{0} finished lessons',n);
const started=()=>Object.values(S.ses).some(s=>Object.keys(s.done||{}).length)||Object.keys(S.prac).length>0;
const planned=()=>Object.values(S.plan).some(v=>(v||'').trim());
const call=async(body,keepalive)=>{const r=await fetch('/api/investor',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),keepalive:!!keepalive,signal:keepalive||!window.AbortController?undefined:(c=>(setTimeout(()=>c.abort(),15000),c.signal))(new AbortController())});let j={};try{j=await r.json()}catch(e){}if(!r.ok)throw Object.assign(new Error(j.error||'failed'),{code:r.status});return j};
/* take in saved progress; the better result always wins, so nothing is ever lost */
const most=(a,b)=>{for(const k in b||{})a[k]=Math.max(a[k]||0,b[k])};
const take=d=>{if(!d)return;for(const k in d.ses){const s=S.ses[k]=S.ses[k]||{};s.done=s.done||{};most(s.done,d.ses[k].done);if(d.ses[k].stars)s.stars=Math.max(s.stars||0,d.ses[k].stars)}most(S.best,d.best);most(S.prac,d.prac);if(d.last&&(d.at>(S.at||0)||!S.last)){S.last=d.last;S.at=d.at}local()};
const wipe=()=>{for(const k of ['ses','best','prac','plan'])for(const x in S[k])delete S[k][x];S.last=null;S.at=0;S.who=null;dirty=0;clearTimeout(timer);state='ok';local()};
const show=()=>{const e=$('#svst');if(e)e.textContent=status()};
const status=()=>tr(state==='wait'?'Not saved online yet. It is safe on this device, and we will keep trying.':busy||dirty?'Saving…':'Saved online.');
const sync=async()=>{clearTimeout(timer);if(!S.who)return true;if(busy){dirty=1;return false}busy=1;dirty=0;show();const key=S.who.key;let ok=false;
  try{const r=await call({do:'save',key,data:pack()});if(S.who&&S.who.key===key){take(r.data);state='ok'}ok=true}
  catch(e){if(e.code===404&&S.who&&S.who.key===key){S.who=null;local()}else{dirty=1;state='wait';timer=setTimeout(sync,60000)}}
  busy=0;show();if(ok&&dirty)timer=setTimeout(sync,1500);return ok};
P.save=()=>{S.at=Date.now();local();if(S.who){dirty=1;clearTimeout(timer);timer=setTimeout(sync,3000);show()}};
addEventListener('online',()=>{if(S.who)sync()});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&S.who&&dirty){const b={do:'save',key:S.who.key,data:pack()};call(b,JSON.stringify(b).length<60000).catch(()=>{})}});

/* shown on the home page */
P.saveCard=()=>S.who?`<p class="saved">${tr('Learning as <b>{0}</b>.',P.esc(S.who.name))} <span id="svst" role="status">${status()}</span> <a href="#save">${tr('Change')}</a></p>`
  :`<div class="keep"><p><b>${tr(started()?'Keep your progress safe':'Started on another device?')}</b><br>${tr(started()?'Save it with your name and email, and carry on from any phone or computer.':'Carry on from where you stopped, with your name and email.')}</p><a class="btn" href="#save">${tr(started()?'Save my progress':'Save or resume')}</a></div>`;

const oops=e=>tr(e.code===429?'Too many tries from this network. Please wait ten minutes.':e.code===400?'Please check the name and the email. Something is missing.':'We could not reach the saving service. Please try again in a little while. Your progress is safe on this device.');
P.savePage=app=>{
  const leaf=html=>{app.innerHTML=`<p class="small"><a href="#home">${tr('All lessons')}</a></p><section class="leaf">${html}</section>`;const h=$('h1',app);h.tabIndex=-1;h.focus({preventScroll:true});scrollTo(0,0)};
  const on=(id,f)=>{const b=$('#'+id,app);if(b)b.onclick=f};
  const note=t=>{$('#svn',app).innerHTML=`<p class="say bad">${t}</p>`};
  const hold=async(id,f)=>{const b=$('#'+id,app),t=b.textContent;b.disabled=true;b.textContent=tr('One moment…');try{await f()}catch(e){note(oops(e))}if(b.isConnected){b.disabled=false;b.textContent=t}};
  const enter=(name,r,fresh)=>{if(fresh)wipe();S.who={name,key:r.key};take(r.data);state='ok';const n=doneN(S);leaf(`<h1>${tr('Welcome, {0}',P.esc(name))}</h1><p class="big">${tr('You have {0}. From now on your progress saves by itself.',lessons(n))}</p><p>${tr('On any other phone or computer, open this course, choose “Save or resume”, and type the same name and email.')}</p><a class="btn pri" href="#home">${tr(n?'Carry on':'Go to lessons')}</a>`);sync()};
  const form=(name='',mail='')=>{leaf(`<h1>${tr('Save or resume')}</h1><p class="big">${tr('Type your name and email. Use the same two every time.')}</p><form id="svf" novalidate><label>${tr('Your name')}<input type="text" id="svname" autocomplete="name" autocapitalize="words" maxlength="80" value="${P.esc(name)}"></label><label>${tr('Your email')}<input type="email" id="svmail" autocomplete="email" inputmode="email" autocapitalize="none" spellcheck="false" maxlength="254" value="${P.esc(mail)}"></label><div id="svn" role="alert"></div><div class="row"><button class="pri" id="svgo">${tr('Continue')}</button></div></form>
    <div class="fact" style="margin-top:1.2rem"><b>${tr('What we keep')}</b><br>${tr('Your lessons, stars and scores. Your name and email are turned into a code, and we keep only the code. We send you no mail. Your Money Plan stays on this device.')}</div><p class="small dim">${tr('There is no password, so anyone who knows your name and email could open your lesson progress. Nothing about your own money is in it.')}</p>`);
    $('#svf',app).onsubmit=e=>{e.preventDefault();const n=$('#svname',app).value.trim(),m=$('#svmail',app).value.trim();if(!n)return note(tr('Please type your name.'));if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m))return note(tr('That email does not look complete. It should look like meera@example.com'));
      hold('svgo',async()=>{const r=await call({do:'open',name:n,mail:m});if(!r.found)return missing(n,m);if(started()||planned())return mix(n,r);enter(n,r)})}};
  const missing=(n,m)=>{leaf(`<h1>${tr('Nothing saved yet')}</h1><p>${tr('We found no saved progress for:')}</p><p class="item" style="text-align:left">${P.esc(n)}<br>${P.esc(m)}</p><p>${tr('<b>New here?</b> Check the spelling, then start saving.<br><b>Saved before?</b> The name or email may be spelt differently. Go back and try again.')}</p><div id="svn" role="alert"></div><div class="row"><button id="svback">${tr('Go back and change')}</button><button class="pri" id="svnew">${tr('Start saving')}</button></div>`);
    on('svback',()=>form(n,m));on('svnew',()=>hold('svnew',async()=>enter(n,await call({do:'start',name:n,mail:m,data:pack()}))))};
  const mix=(n,r)=>{leaf(`<h1>${tr('Found you, {0}',P.esc(n))}</h1><p class="big">${tr('Your saved progress has {0}.',lessons(doneN(r.data)))}</p><p>${tr('This device also has progress that is not saved under any name: {0}.',lessons(doneN(S))+(planned()?tr(', and a written Money Plan'):''))} <b>${tr('Is that yours too?')}</b></p><div id="svn" role="alert"></div><div class="opts"><button class="pri" id="svadd">${tr('Yes, it is mine. Put them together')}</button><button id="svown">${tr('No, it is someone else’s. Clear it from this device')}</button></div><p class="small dim" style="margin-top:1rem">${tr('Not sure? <a href="#home">Leave it for now</a>. If it belongs to someone else, let them save it with their own name first.')}</p>`);
    on('svadd',()=>enter(n,r));on('svown',()=>enter(n,r,true))};
  const me=()=>{leaf(`<h1>${tr('Learning as <b>{0}</b>.',P.esc(S.who.name))}</h1><p id="svst" role="status">${status()}</p><p>${tr('On any other phone or computer, open this course, choose “Save or resume”, and type the same name and email.')}</p><h2 style="margin-top:1.4rem">${tr('Someone else’s turn?')}</h2><p>${tr('Sign out, and the next person can use their own name. Yours stays saved online.')}</p>${planned()?`<p class="eg">${tr('Your <b>Money Plan</b> is only on this device, and signing out removes it. <a href="#s/12.2/2">Open it and print it first</a>.')}</p>`:''}<div id="svn" role="alert"></div><div class="row"><button class="pri" id="svout">${tr(planned()?'Sign out and remove my plan':'Sign out')}</button></div><h2 style="margin-top:1.6rem">${tr('Delete my saved progress')}</h2><p>${tr('This removes it online and from this device. It cannot be undone.')}</p><button id="svdel">${tr('Delete everything')}</button>`);
    on('svout',()=>hold('svout',async()=>{while(busy)await new Promise(r=>setTimeout(r,100));if(!await sync())throw {};wipe();form()}));
    on('svdel',()=>{const b=$('#svdel',app);if(!b.dataset.sure){b.dataset.sure=1;b.textContent=tr('Yes, delete everything');return}hold('svdel',async()=>{await call({do:'delete',key:S.who.key});wipe();location.hash='#home'})})};
  S.who?me():form()};
P.saveStart=redraw=>{if(S.who)sync().then(redraw)};
})();
