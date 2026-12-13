/* Whodunnit game engine. The cases themselves live in data/whodunnit.js. */
{
const GAMES=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(WHODUNNIT_CASES),c=>c.charCodeAt(0))));
const BY={};GAMES.forEach(g=>BY[g.id]=g);
const LIMIT=45*60, HINT=120, REVEAL=480;
const $=s=>document.querySelector(s);
const app=$('#app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const fmt=s=>{s=Math.max(0,Math.round(s));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const nice=d=>{try{const [y,m,dd]=d.split('-').map(Number);return new Date(y,m-1,dd).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})}catch(e){return d}};
function lev(a,b){const m=[];for(let i=0;i<=a.length;i++){m[i]=[i];for(let j=1;j<=b.length;j++)m[i][j]=i?Math.min(m[i-1][j]+1,m[i][j-1]+1,m[i-1][j-1]+(a[i-1]===b[j-1]?0:1)):j}return m[a.length][b.length]}
const ls={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};

/* ---------- art ---------- */
const ART={
 star:'<svg viewBox="0 0 120 150"><path d="M60 8l9 26h27l-22 16 8 27-22-16-22 16 8-27-22-16h27z" fill="#ffe7a3"/><path d="M60 80l-40 62h80z" fill="#1f4a37"/><path d="M60 92l-28 44h56z" fill="#2f6b4f"/><circle cx="48" cy="118" r="4" fill="#d9483b"/><circle cx="72" cy="106" r="4" fill="#ffe7a3"/><circle cx="66" cy="128" r="4" fill="#d9483b"/></svg>',
 lighthouse:'<svg viewBox="0 0 120 150"><path d="M60 22L4 6v30z" fill="#ffe066" opacity=".55"/><path d="M48 40h24l6 96H42z" fill="#e9eef0"/><path d="M45 70h30l1 14H44zM43 104h34l1 14H42z" fill="#c0392b"/><rect x="50" y="20" width="20" height="20" fill="#ffe066"/><path d="M46 20h28l-14-12z" fill="#13323b"/><path d="M0 136q30-10 60 0t60 0v14H0z" fill="#0b2a33"/></svg>',
 bridge:'<svg viewBox="0 0 120 150"><path d="M0 96h120v8H0z" fill="#c9c1b1"/><path d="M10 96q25-50 50-50t50 50" fill="none" stroke="#c9c1b1" stroke-width="5"/><path d="M22 96V74M34 96V60M46 96V51M60 96V46M74 96V51M86 96V60M98 96V74" stroke="#c9c1b1" stroke-width="2"/><path d="M0 112h120v38H0z" fill="#1e2328"/><circle cx="60" cy="100" r="3" fill="#e0533d"/><rect x="57" y="78" width="6" height="18" fill="#111"/></svg>',
 dome:'<svg viewBox="0 0 120 150"><circle cx="20" cy="20" r="1.5" fill="#fff"/><circle cx="98" cy="14" r="1.2" fill="#fff"/><circle cx="80" cy="40" r="1" fill="#fff"/><circle cx="34" cy="48" r="1" fill="#fff"/><circle cx="108" cy="58" r="1.4" fill="#fff"/><path d="M24 100a36 36 0 0172 0z" fill="#d8dcef"/><path d="M56 64h8v36h-8z" fill="#2a2f55"/><path d="M24 100h72v20H24z" fill="#b8bfdc"/><path d="M0 120l30-14 30 8 30-12 30 10v38H0z" fill="#6b4a3a"/></svg>',
 diya:'<svg viewBox="0 0 120 150"><path d="M60 28c10 14 12 26 0 38-12-12-10-24 0-38z" fill="#ffd166"/><path d="M60 40c5 8 5 14 0 20-5-6-5-12 0-20z" fill="#fff3c4"/><path d="M18 74h84c-4 26-22 40-42 40S22 100 18 74z" fill="#c8553d"/><path d="M18 74h84" stroke="#f0a830" stroke-width="5"/><circle cx="40" cy="92" r="4" fill="#f0a830"/><circle cx="60" cy="98" r="4" fill="#f0a830"/><circle cx="80" cy="92" r="4" fill="#f0a830"/><path d="M0 132h120v18H0z" fill="#4a1226"/></svg>',
 reel:'<svg viewBox="0 0 120 150"><circle cx="60" cy="66" r="46" fill="#d8dbe6"/><circle cx="60" cy="66" r="8" fill="#24304f"/><circle cx="60" cy="38" r="12" fill="#24304f"/><circle cx="60" cy="94" r="12" fill="#24304f"/><circle cx="36" cy="52" r="12" fill="#24304f"/><circle cx="84" cy="52" r="12" fill="#24304f"/><circle cx="36" cy="80" r="12" fill="#24304f"/><circle cx="84" cy="80" r="12" fill="#24304f"/><path d="M100 96c14 10 20 24 20 40H86c0-14 6-26 14-40z" fill="#e94f8a"/></svg>',
 chip:'<svg viewBox="0 0 120 150"><rect x="30" y="36" width="60" height="60" rx="6" fill="#2ec4b6"/><rect x="44" y="50" width="32" height="32" rx="3" fill="#1b2a41"/><path d="M40 36V22M52 36V22M64 36V22M76 36V22M40 96v14M52 96v14M64 96v14M76 96v14M30 46H16M30 60H16M30 74H16M30 86H16M90 46h14M90 60h14M90 74h14M90 86h14" stroke="#2ec4b6" stroke-width="4"/><path d="M52 66q8-10 16 0" stroke="#2ec4b6" stroke-width="3" fill="none"/><path d="M47 66q13-18 26 0" stroke="#2ec4b6" stroke-width="2" fill="none" opacity=".6"/></svg>',
 eye:'<svg viewBox="0 0 120 150"><path d="M60 14l52 120H8z" fill="#d9a441"/><path d="M60 14l52 120H60z" fill="#b8862b"/><path d="M34 86q26-22 52 0-26 20-52 0z" fill="#2b1a0c"/><circle cx="60" cy="86" r="8" fill="#d9a441"/><path d="M52 96q-2 14-12 18M66 98l10 14" stroke="#2b1a0c" stroke-width="3" fill="none"/></svg>'
};

/* ---------- data: logbook (kept in this browser only) ---------- */
let run=ls.get('mr-run-v1'), view='home', viewing=null, tick=null;
let localPlays=ls.get('mr-plays-local')||[];
function allPlays(){return localPlays}

/* ---------- run state ---------- */
const save=()=>ls.set('mr-run-v1',run);
const elapsed=()=>run?((run.pauseAt||run.end||Date.now())-run.start-run.paused)/1000:0;
const penalty=()=>run?(run.hints-(run.free||0))*HINT+run.reveals*REVEAL:0;
const lim=()=>run&&run.mode==='new'?60*60:LIMIT;
const left=()=>lim()-elapsed()-penalty();
function steps(g){return g.puzzles.concat([Object.assign({final:true},g.finale)])}

/* ---------- play log ----------
   Sends an anonymous snapshot of the current game to api/whodunnit.py: case, level,
   timings, hints, guesses and result. Never team names, player names, notes or photos.
   The game never waits for it and works the same if it fails. */
function lockDetail(){const g=BY[run.game];return steps(g).map((_,i)=>{const la=run.lockAt||{},prev=i?la[i-1]:0;return{s:la[i]!=null&&prev!=null?la[i]-prev:null,h:run.used[i]||0,w:(run.wrongBy||{})[i]||0,r:!!run.shown[i]}})}
const newId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
function browserId(){let v=ls.get('mr-browser');if(!v){v=newId();ls.set('mr-browser',v)}return v}
function logRun(status){
  if(!run)return;
  if(!run.pid)run.pid=newId();
  run.seq=(run.seq||0)+1;save();
  const now=Date.now();
  const body=JSON.stringify({id:run.pid,browser:browserId(),seq:run.seq,game:run.game,mode:run.mode||'pro',
    status:status||(run.end?(run.solvedAll?'solved':'quit'):'playing'),
    sinceStart:now-run.start,sinceEnd:run.end?now-run.end:0,
    played:Math.round(elapsed()),penalty:penalty(),hints:run.hints,reveals:run.reveals,wrong:run.wrong,
    solved:run.solved.length,detail:lockDetail()});
  try{fetch('/api/whodunnit',{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true}).catch(()=>{})}catch(e){}
}
/* "When did they stop" is the last time we heard from a game, so check in every minute,
   but only while someone is plausibly there: page visible, not paused, touched recently. */
let lastTouch=Date.now();
['pointerdown','pointermove','keydown','scroll'].forEach(t=>addEventListener(t,()=>{lastTouch=Date.now()},{passive:true}));
const playing=()=>run&&!run.end&&!run.pauseAt;
setInterval(()=>{if(playing()&&!document.hidden&&Date.now()-lastTouch<20*60000)logRun()},60000);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing())logRun()});

/* ---------- views ---------- */
function setTabs(){$('#tCases').setAttribute('aria-current',view==='home');$('#tLog').setAttribute('aria-current',view==='log')}
function go(v){view=v;clearInterval(tick);setTabs();
  if(v==='home')renderHome(); else if(v==='log')renderLog(); else if(v==='play')renderPlay(); else if(v==='end')renderEnd();
  window.scrollTo(0,0)}
$('#home').onclick=()=>go(run&&!run.end?'play':'home');
$('#tCases').onclick=()=>go('home');
$('#tLog').onclick=()=>go('log');
$('#tBook').onclick=()=>handbook();

/* ---------- prefs, sound, toasts ---------- */
const prefs=Object.assign({sound:true,big:false},ls.get('mr-prefs')||{});
const savePrefs=()=>ls.set('mr-prefs',prefs);
document.body.classList.toggle('bigtext',prefs.big);
let sctx=null;
function sfx(kind){ if(!prefs.sound)return; try{sctx=sctx||new (window.AudioContext||window.webkitAudioContext)();sctx.resume();
  const notes={good:[[523,0],[659,.12],[784,.24],[1047,.36]],bad:[[160,0],[120,.14]],warn:[[880,0],[880,.3]],win:[[523,0],[659,.15],[784,.3],[1047,.45],[784,.6],[1047,.75]]}[kind]||[];
  notes.forEach(([f,t])=>{const o=sctx.createOscillator(),gn=sctx.createGain();o.type=kind==='bad'?'sawtooth':'triangle';o.frequency.value=f;gn.gain.setValueAtTime(.0001,sctx.currentTime+t);gn.gain.exponentialRampToValueAtTime(kind==='bad'?.08:.16,sctx.currentTime+t+.02);gn.gain.exponentialRampToValueAtTime(.0001,sctx.currentTime+t+.28);o.connect(gn).connect(sctx.destination);o.start(sctx.currentTime+t);o.stop(sctx.currentTime+t+.3)})}catch(e){} }
function toast(t){let el=$('#toast');if(!el){el=document.createElement('div');el.id='toast';el.setAttribute('role','status');document.body.appendChild(el)}el.textContent=t;el.className='show';clearTimeout(el._t);el._t=setTimeout(()=>el.className='',6000)}
function bestFor(id){return allPlays().filter(p=>p.game===id&&p.inTime&&p.mode!=='new').sort((a,b)=>a.seconds-b.seconds)[0]}
const pips=n=>'<span class="pips" aria-label="Difficulty '+n+' of 5">'+[1,2,3,4,5].map(i=>`<i class="${i<=n?'on':''}"></i>`).join('')+'</span>';
const ORDER=GAMES.slice().sort((a,b)=>a.order-b.order);
function rank(solved,tot,hints,reveals){
  if(!solved)return['Cold case','The culprit walks free, this time.'];
  if(tot>lim())return['Constable','You got there, but the clock got there first.'];
  if(!hints&&!reveals)return['Master detective','No hints and inside the time. Insufferable.'];
  if(hints<=4&&!reveals)return['Chief inspector','A clean, quick piece of work.'];
  return['Detective sergeant','Solved inside the time, with a little help.'];
}
const KIT=[['One big screen','A TV or laptop everyone can see. Over video, one person shares their screen. Only that screen runs the game.'],
 ['Paper and pens for everyone','Every case needs notes: grids, letters, sums. Have a notepad each, plus a couple of spare sheets.'],
 ['Sound on','Operation Nightjar has a Morse recording, and correct answers play a chime. You can mute it in the game.'],
 ['A phone','For a calculator and for looking things up (allowed), and for the group photo at the end.'],
 ['3 to 6 players, about an hour','Each case is timed at 45 minutes. Allow extra for the briefing and for arguing over the solution.'],
 ['One keyboard captain','One person types answers. Swap the captain after each lock so everyone has a turn.']];
const TIPS=['Read the briefing aloud with the lights down. It sets the mood.','Nobody should open the page source or the browser\'s developer tools. The answers are in there.','Every lock adds a piece of evidence on the right. The final question always needs it.','Stuck for five minutes? Take a hint. It\'s cheaper than going round in circles.','Use the Notes box in the game for shared working when you\'re playing over a video call.'];

function renderHome(){
  const pl=allPlays();document.documentElement.style.setProperty('--acc','#d9483b');document.documentElement.style.setProperty('--sup','#2f6b4f');
  const resume=run&&!run.end?BY[run.game]:null;
  app.innerHTML=`<div class="wrap hero"><h1>Mystery Room</h1><p>Eight cases for a room full of adults. Each takes about forty-five minutes, and none of them explain themselves. Put one on the big screen, argue over a notepad, and buy hints only if you must, because they cost you time.</p>
  <p class="cta">${resume?`<button class="pri" id="resume">Back to ${esc(resume.short)} (${fmt(left())} left)</button>`:''}<a class="ghostlink" href="#kit">What you need to play</a></p></div>
  <div class="wrap"><div class="cases">${ORDER.map(g=>{const mine=pl.filter(p=>p.game===g.id);const last=mine[0];const best=bestFor(g.id);
    return `<button class="case" data-g="${g.id}" style="--c:${g.accent};--s:${g.support}">
    <div class="art">${ART[g.motif]}<span class="era">${esc(g.era)}</span>${g===ORDER[0]?'<span class="first">Start here</span>':''}</div>
    <div class="txt"><h3>${esc(g.title)}</h3><div class="tag">${esc(g.tagline)}</div>
    <div class="facts"><span>${pips(g.level)} ${['','Gentle','Fair','Tricky','Hard','Brutal'][g.level]}</span><span>${g.skills.map(esc).join(' · ')}</span></div>
    <div class="meta"><span>${esc(g.place)}</span>${last?`<span class="played">Played ${mine.length}× · last ${esc(nice(last.date))}</span>`:'<span>Not played yet</span>'}${best?`<span class="played">Record ${fmt(best.seconds)} · ${esc(best.team)}</span>`:''}</div></div></button>`}).join('')}</div></div>
  <section class="kitband" id="kit"><div class="wrap"><h2>Before you play</h2>
   <div class="kit">${KIT.map(([t,d],i)=>`<div><b><span class="n">${i+1}</span>${t}</b><p>${d}</p></div>`).join('')}</div>
   <div class="rulesrow"><div><h3>The rules</h3><ul><li>Each case has five locks and a final question, solved in order.</li><li>Pick a difficulty when you start. Newcomer gives you a 60:00 clock and a free first hint on every lock. Seasoned gives you 45:00, and every hint costs 2 minutes.</li><li>When the clock reaches zero the game carries on, and the overtime goes in the logbook.</li><li>After the third hint on a lock you can see the solution for 8 minutes.</li><li>The Handbook at the top explains common codes and puzzle types. It's free to open.</li><li>Answers ignore capitals, spaces and punctuation. A wrong guess costs nothing, but the game counts them.</li><li>Searching the internet is allowed. Asking an AI is not.</li></ul></div>
   <div><h3>Host tips</h3><ul>${TIPS.map(t=>`<li>${t}</li>`).join('')}</ul></div></div></div></section>`;
  app.querySelectorAll('.case').forEach(b=>b.onclick=()=>brief(b.dataset.g));
  const r=$('#resume'); if(r) r.onclick=()=>go('play');
}

function brief(id){
  const g=BY[id];view='brief';setTabs();
  document.documentElement.style.setProperty('--acc',g.accent);document.documentElement.style.setProperty('--sup',g.support);
  const busy=run&&!run.end&&run.game!==id, best=bestFor(id), last=ls.get('mr-team')||{};
  app.innerHTML=`<div class="wrap brief"><div><div class="kick">${esc(g.era)} · ${esc(g.place)}</div><h1>${esc(g.title)}</h1><div class="story">${g.intro}</div></div>
  <aside class="rules"><div class="facts"><span>${pips(g.level)} ${['','Gentle','Fair','Tricky','Hard','Brutal'][g.level]}</span><span>${g.skills.map(esc).join(' · ')}</span></div>
  <h3>For this case you need</h3><ul>${g.kit.map(k=>`<li>${esc(k)}</li>`).join('')}</ul>
  ${best?`<p class="small">Record to beat: <b>${fmt(best.seconds)}</b> by ${esc(best.team)}.</p>`:''}
  <label class="fld">Team name<input type="text" id="tn" maxlength="60" value="${esc(last.team||'')}" placeholder="The Usual Suspects"></label>
  <label class="fld">Who's playing<input type="text" id="tp" maxlength="300" value="${esc(last.players||'')}" placeholder="Names, separated by commas"></label>
  <fieldset class="modes"><legend>Difficulty</legend>
  <label><input type="radio" name="md" value="new" ${(last.mode||'new')==='new'?'checked':''}><span><b>Newcomer</b> A 60:00 clock, and the first hint on every lock is free. Best if you're new to ciphers.</span></label>
  <label><input type="radio" name="md" value="pro" ${last.mode==='pro'?'checked':''}><span><b>Seasoned</b> A 45:00 clock, and every hint costs 2:00. Only Seasoned games set records.</span></label></fieldset>
  <p class="small">Five locks and a final question. Seeing a solution costs 8:00. The Handbook at the top explains common codes. <a href="#" id="allrules">All rules</a></p>
  ${busy?`<p class="small warn">You have ${esc(BY[run.game].short)} in progress. Starting this case will abandon it.</p>`:''}
  <button class="pri" id="start">Start the clock</button> <button class="ghost" id="back">Back</button></aside></div>`;
  $('#back').onclick=()=>go('home');
  $('#allrules').onclick=e=>{e.preventDefault();go('home');setTimeout(()=>$('#kit').scrollIntoView(),50)};
  $('#start').onclick=()=>{const team=$('#tn').value.trim().slice(0,60),players=$('#tp').value.trim().slice(0,300);const mode=(document.querySelector('input[name=md]:checked')||{}).value||'new';ls.set('mr-team',{team,players,mode});
    if(run&&!run.end)logRun('switched');
    run={game:id,start:Date.now(),paused:0,pauseAt:null,idx:0,solved:[],hints:0,reveals:0,used:{},shown:{},wrong:0,end:null,solvedAll:false,saved:false,team,players,mode,free:0,lockAt:{},wrongBy:{},notes:'',warned:{}};save();logRun();viewing=0;sfx('warn');go('play')};
}

function renderPlay(){
  if(!run){go('home');return}
  const g=BY[run.game], S=steps(g);
  document.documentElement.style.setProperty('--acc',g.accent);document.documentElement.style.setProperty('--sup',g.support);
  if(viewing==null||viewing>run.idx) viewing=run.idx;
  const p=S[viewing], solved=run.solved.includes(viewing), used=run.used[viewing]||0, shown=run.shown[viewing];
  const ev=g.puzzles.map((q,i)=>run.solved.includes(i)?`<div class="ev"><b>${esc(q.evidence.title)}</b>${esc(q.evidence.body)}</div>`:'').join('');
  app.innerHTML=`<div class="bar"><div class="wrap"><span class="nm">${esc(g.short)}${run.mode==='new'?'<span class="small"> · Newcomer</span>':''}${run.team?`<span class="small"> · ${esc(run.team)}</span>`:''}</span>
   <div class="dots">${S.map((s,i)=>`<button data-i="${i}" class="${run.solved.includes(i)?'done':''} ${i===viewing?'cur':''}" ${i>run.idx?'disabled':''} aria-label="Lock ${i+1}">${s.final?'★':i+1}</button>`).join('')}</div>
   <span class="clock" id="clock">45:00</span>
   <div class="tools"><button class="ghost ic" id="snd" aria-pressed="${prefs.sound}" title="Sound">${prefs.sound?'Sound on':'Sound off'}</button><button class="ghost ic" id="bt" aria-pressed="${prefs.big}" title="Bigger text for a TV">Big text</button><button class="ghost ic" id="fs">Full screen</button><button class="ghost" id="pause">Pause</button></div></div></div>
  <div class="wrap play"><section class="puzzle">
   <div class="kick">${p.final?'Final question':'Lock '+(viewing+1)+' of 5'}${p.where?' · '+esc(p.where):''}</div>
   <h2>${esc(p.title)}</h2><div class="body">${p.body}</div>
   ${solved?`<div class="solved"><b>Solved.</b> ${esc(p.solution)}</div>${p.final?'':`<div class="found"><div class="small">Evidence found</div><h3>${esc(p.evidence.title)}</h3><p>${esc(p.evidence.body)}</p><button class="pri" id="next">${viewing+1<S.length-1?'Go to lock '+(viewing+2):'Go to the final question'}</button></div>`}`
   :`${p.auto?'':`<form class="form" id="f"><label for="ans" class="qlab">${esc(p.q)}</label><input type="text" id="ans" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="pri">Try it</button></form><div class="msg" id="msg" aria-live="polite"></div>`}
   <div class="hints"><div class="row">${[0,1,2].map(i=>i<used?'':`<button class="ghost hb" data-h="${i}" ${i!==used?'disabled':''}>Hint ${i+1} <span class="small">${run.mode==='new'&&i===0?'(free)':'(−2:00)'}</span></button>`).join('')}
   ${used>=3&&!shown?`<button class="ghost" id="rev">Show solution <span class="small">(−8:00)</span></button>`:''}</div>
   ${p.hints.slice(0,used).map((h,i)=>`<div class="hint"><b>Hint ${i+1}.</b> ${esc(h)}</div>`).join('')}
   ${shown?`<div class="hint"><b>Solution.</b> ${esc(p.solution)}${p.auto?'':` <br><span class="small">Type the answer to move on.</span>`}</div>`:''}</div>`}
  </section>
  <aside class="side"><details class="brf"><summary>Case briefing</summary><div>${g.intro}</div></details>
   <h3>Evidence <span class="small">${run.solved.filter(i=>i<5).length} of 5</span></h3>${ev||'<p class="small">Each lock you open adds what you found here. The final question needs all of it.</p>'}
   <h3>Notes</h3><textarea id="notes" rows="5" placeholder="Shared working: letters, guesses, suspects…">${esc(run.notes||'')}</textarea>
   <p><button class="ghost" id="hbo">Codebreaker's handbook</button> <button class="ghost" id="quit">Abandon case</button></p></aside></div>
   ${run.pauseAt?`<div class="paused"><h2>Paused</h2><p class="small">The clock is stopped.</p><button class="pri" id="resume2">Resume</button></div>`:''}`;
  app.querySelectorAll('.dots button').forEach(b=>b.onclick=()=>{viewing=+b.dataset.i;renderPlay()});
  $('#pause').onclick=()=>{run.pauseAt=Date.now();save();logRun();renderPlay()};
  $('#snd').onclick=()=>{prefs.sound=!prefs.sound;savePrefs();renderPlay()};
  $('#bt').onclick=()=>{prefs.big=!prefs.big;savePrefs();document.body.classList.toggle('bigtext',prefs.big);renderPlay()};
  $('#fs').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch(e){toast('Full screen isn\'t allowed here. Open the page in its own tab and try again.')}};
  const nt=$('#notes');let nto;nt.oninput=()=>{clearTimeout(nto);nto=setTimeout(()=>{run.notes=nt.value.slice(0,5000);save()},400)};
  const r2=$('#resume2'); if(r2) r2.onclick=()=>{run.paused+=Date.now()-run.pauseAt;run.pauseAt=null;save();renderPlay()};
  const nx=$('#next'); if(nx) nx.onclick=()=>{viewing=run.idx;renderPlay();window.scrollTo(0,0)};
  app.querySelectorAll('.hb').forEach(b=>b.onclick=()=>{const fr=run.mode==='new'&&!(run.used[viewing]);if(fr){run.free=(run.free||0)+1}else if(!b.dataset.sure){b.dataset.sure=1;b.innerHTML='Spend 2:00? Tap again';setTimeout(()=>{if(b.isConnected){delete b.dataset.sure;b.innerHTML=`Hint ${+b.dataset.h+1} <span class="small">(−2:00)</span>`}},4000);return}
    run.used[viewing]=(run.used[viewing]||0)+1;run.hints++;save();logRun();renderPlay()});
  const rv=$('#rev'); if(rv) rv.onclick=()=>{if(!rv.dataset.sure){rv.dataset.sure=1;rv.textContent='Spend 8:00 to see it? Tap again';return}run.shown[viewing]=true;run.reveals++;save();logRun();renderPlay()};
  $('#hbo').onclick=()=>handbook();
  const q=$('#quit'); q.onclick=()=>{if(q.dataset.sure){run.end=Date.now();run.solvedAll=false;save();logRun();go('end')}else{q.dataset.sure=1;q.textContent='Tap again to give up'}};
  const f=$('#f'); if(f){const inp=$('#ans');if(!matchMedia('(hover:none)').matches)inp.focus({preventScroll:true});f.onsubmit=e=>{e.preventDefault();check(inp.value)}}
  mountWidgets(app.querySelector('.body'));
  const clk=()=>{const c=$('#clock');if(!c)return;const l=left();c.textContent=l>=0?fmt(l):'+'+fmt(-l);c.className='clock'+(l<0?' over':l<300?' low':'');
    if(!run.pauseAt){run.warned=run.warned||{};for(const [m,t] of [[30,'30 minutes left.'],[15,'15 minutes left. Hints are starting to look cheap.'],[5,'5 minutes left!'],[0,'Time\'s up. You can keep going, but the overtime is on the record.']]){if(l<=m*60&&!run.warned[m]&&l>m*60-20){run.warned[m]=1;save();toast(t);sfx('warn')}else if(l<=m*60-20&&!run.warned[m]){run.warned[m]=1;save()}}}};
  clk(); tick=setInterval(clk,500);
}

function check(v){
  const g=BY[run.game],S=steps(g),p=S[viewing],a=norm(v),m=$('#msg');
  if(!a)return;
  if(p.answers.includes(a)){sfx(viewing===S.length-1?'win':'good');solve();return}
  run.wrong++;run.wrongBy=run.wrongBy||{};run.wrongBy[viewing]=(run.wrongBy[viewing]||0)+1;save();sfx('bad');
  const close=a.length>=4&&p.answers.some(x=>lev(a,x)<=1);
  const nudge=p.nudge&&p.nudge[a];
  m.className='msg bad';m.textContent=nudge?nudge:close?'So close. Check the spelling.':['Nothing happens.','Nothing. Try again.','The lock doesn\'t budge.','Not that.'][run.wrong%4];
  const f=$('#f');f.classList.remove('shake');void f.offsetWidth;f.classList.add('shake');
}
function solve(){
  const g=BY[run.game],S=steps(g);
  if(!run.solved.includes(viewing))run.solved.push(viewing);
  run.lockAt=run.lockAt||{};if(run.lockAt[viewing]==null)run.lockAt[viewing]=Math.round(elapsed());
  if(viewing===S.length-1){run.end=Date.now();run.solvedAll=true;save();logRun();go('end');return}
  run.idx=Math.max(run.idx,viewing+1);save();logRun();renderPlay();
  const fd=app.querySelector('.found');if(fd)fd.scrollIntoView({behavior:'smooth',block:'center'});
}

/* ---------- widgets ---------- */
function mountWidgets(root){
  root.querySelectorAll('[data-w]').forEach(el=>{const w=el.dataset.w;
    if(w==='grille')grille(el); else if(w==='morse')morse(el); else if(w==='jugs')jugs(el); else if(w==='trails')trails(el); else if(w==='copy')copyBtn(el);});
}
function grille(el){
  const G=['COHTPH','ELTDOE','BAETAD','DOCFIN','DSFMRR','ECNEOL'], H=[[0,3],[0,5],[1,0],[1,3],[2,2],[2,4],[2,5],[4,0],[4,4]];
  let on=false,r=0;
  const holes=()=>{let h=H.map(x=>x.slice());for(let k=0;k<r;k++)h=h.map(([a,b])=>[b,5-a]);return new Set(h.map(([a,b])=>a*6+b))};
  const draw=()=>{const hs=holes();el.innerHTML=`<div class="grille"><div class="gg ${on?'on':''}">${G.join('').split('').map((c,i)=>`<i class="${hs.has(i)?'h':''}">${c}</i>`).join('')}</div>
  <div class="gctl"><button class="pri" id="lay">${on?'Lift the card':'Lay the card on top'}</button><button id="turn" ${on?'':'disabled'}>Turn a quarter clockwise</button><span class="small">Card position: ${r*90}°</span></div></div>`;
  el.querySelector('#lay').onclick=()=>{on=!on;draw()};el.querySelector('#turn').onclick=()=>{r=(r+1)%4;draw()}};
  draw();
}
let actx=null;
function morse(el){
  const M={A:'.-',B:'-...',C:'-.-.',D:'-..',E:'.',F:'..-.',G:'--.',H:'....',I:'..',J:'.---',K:'-.-',L:'.-..',M:'--',N:'-.',O:'---',P:'.--.',Q:'--.-',R:'.-.',S:'...',T:'-',U:'..-',V:'...-',W:'.--',X:'-..-',Y:'-.--',Z:'--..',0:'-----',1:'.----',2:'..---',3:'...--',4:'....-',5:'.....',6:'-....',7:'--...',8:'---..',9:'----.'};
  const msg=el.dataset.msg;let playing=false,stop=false;
  el.innerHTML=`<div class="morse"><span class="lamp" id="lamp"></span><button class="pri" id="mp">Play the recording</button><button id="ms" class="ghost">Play slowly</button><span class="small" id="mst"></span></div>`;
  const lamp=el.querySelector('#lamp'),st=el.querySelector('#mst');
  const playIt=async(unit)=>{
    if(playing){stop=true;return}
    try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();await actx.resume()}catch(e){actx=null}
    playing=true;stop=false;st.textContent='Playing… tap again to stop';
    const seq=[];msg.split(' ').forEach((w,wi)=>{if(wi)seq.push([0,7*unit]);w.split('').forEach((ch,ci)=>{if(ci)seq.push([0,3*unit]);M[ch].split('').forEach((s,si)=>{if(si)seq.push([0,unit]);seq.push([1,s==='.'?unit:3*unit])})})});
    for(const [on,d] of seq){if(stop)break;let o=null;
      if(on){lamp.classList.add('on');if(actx){o=actx.createOscillator();const gn=actx.createGain();gn.gain.value=.18;o.frequency.value=620;o.connect(gn).connect(actx.destination);o.start()}}
      await new Promise(r=>setTimeout(r,d));
      if(on){lamp.classList.remove('on');if(o)o.stop()}}
    playing=false;st.textContent='';
  };
  el.querySelector('#mp').onclick=()=>playIt(85);
  el.querySelector('#ms').onclick=()=>playIt(170);
}
function jugs(el){
  const cap=[8,5,3];let v=[8,0,0],sel=null,moves=0;
  const draw=()=>{el.innerHTML=`<div class="jugs">${cap.map((c,i)=>`<button class="jug ${sel===i?'sel':''}" data-i="${i}" aria-label="Jar of ${c}, holding ${v[i]}"><span class="lbl">${v[i]} / ${c}</span><span class="v" style="height:${c*20}px"><span class="f" style="height:${v[i]/c*100}%"></span></span><span class="small">${c}-measure jar</span></button>`).join('')}</div>
   <p class="small">${sel===null?'Tap a jar to pour from, then a jar to pour into.':'Now tap the jar to pour into.'} Pours: ${moves}</p><button class="ghost" id="jr">Pour it all back</button>`;
   el.querySelectorAll('.jug').forEach(b=>b.onclick=()=>{const i=+b.dataset.i;
     if(sel===null){if(v[i]>0)sel=i}else if(sel===i){sel=null}else{const amt=Math.min(v[sel],cap[i]-v[i]);if(amt>0){v[sel]-=amt;v[i]+=amt;moves++}sel=null}
     draw(); if(v[0]===4&&v[1]===4){el.querySelectorAll('.jug').forEach(x=>x.disabled=true);setTimeout(solve,700)}});
   el.querySelector('#jr').onclick=()=>{v=[8,0,0];sel=null;moves=0;draw()}};
  draw();
}
function trails(el){
  const cx=220,cy=220,R=200,span=37.5;let s=`<svg viewBox="0 0 440 440" role="img" aria-label="Photographic plate with star trails around the pole and a degree ring">`;
  s+=`<defs><linearGradient id="fog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>`;
  for(let a=0;a<360;a+=2.5){const big=a%5===0,lab=a%30===0,r1=R-(lab?16:big?10:5),t=(a-90)*Math.PI/180;
    s+=`<line x1="${cx+R*Math.cos(t)}" y1="${cy+R*Math.sin(t)}" x2="${cx+r1*Math.cos(t)}" y2="${cy+r1*Math.sin(t)}" stroke="#9aa7a8" stroke-width="${lab?1.6:1}"/>`;
    if(lab)s+=`<text x="${cx+(R-30)*Math.cos(t)}" y="${cy+(R-30)*Math.sin(t)+4}" fill="#9aa7a8" font-size="12" text-anchor="middle" font-family="IBM Plex Mono">${a}°</text>`}
  const T=[[40,95],[58,200],[74,140],[90,265],[104,30],[118,320],[132,170],[146,60],[160,0]];
  T.forEach(([r,a0],i)=>{const p=a=>{const t=(a-90)*Math.PI/180;return[cx+r*Math.cos(t),cy+r*Math.sin(t)]};const[x1,y1]=p(a0),[x2,y2]=p(a0+span);
    s+=`<path d="M${x1} ${y1}A${r} ${r} 0 0 1 ${x2} ${y2}" stroke="#e8eeff" stroke-width="${i%3?1.4:2.2}" fill="none" stroke-linecap="round" opacity=".9"/>`;
    s+=`<line x1="${cx}" y1="${cy}" x2="${x1}" y2="${y1}" stroke="#8fa8ff" stroke-width=".5" stroke-dasharray="2 4" opacity="${a0===0?.6:0}"/>`+(a0===0?`<line x1="${cx}" y1="${cy}" x2="${x2}" y2="${y2}" stroke="#8fa8ff" stroke-width=".5" stroke-dasharray="2 4" opacity=".6"/>`:'')});
  s+=`<circle cx="${cx}" cy="${cy}" r="3" fill="#ffe066"/><text x="${cx+8}" y="${cy-6}" fill="#ffe066" font-size="12" font-family="IBM Plex Mono">pole</text>`;
  s+=`<rect x="0" y="0" width="440" height="440" fill="url(#fog)"/><text x="${cx}" y="92" fill="#cfd6e8" font-size="12" text-anchor="middle" font-family="IBM Plex Mono">N edge</text></svg>`;
  el.innerHTML=`<div class="trails">${s}</div><p class="small">Each trail begins where the star was at 23:10 and stops where the fog wiped the plate. The degree ring is marked every 2.5°.</p>`;
}
function copyBtn(el){
  el.innerHTML='<button class="ghost">Copy the tape</button>';const b=el.firstChild;
  b.onclick=async()=>{try{await navigator.clipboard.writeText(el.dataset.text);b.textContent='Copied'}catch(e){b.textContent='Copy blocked. Select the digits by hand.'}};
}

/* ---------- handbook ---------- */
const HB=[
['How to attack a lock','Read everything on the screen twice, including the small print and the evidence so far. Write down anything odd: numbers, repeated shapes, words in capitals, things that are ticked or circled. Every lock can be solved from what is on the page, though looking things up is allowed. If two of you are stuck on the same idea for five minutes, try a completely different idea.'],
['Number pairs that point at things','When you see pairs or triples of numbers, they are often addresses: a line, then a word, then a letter, or a row and then a column. Look for something on the page with numbered parts, such as a list, a song, a grid or a page of text.'],
['Letter grids','A 5×5 square holds 25 letters (two letters share a box). A pair of numbers, or of dot groups, picks a row and then a column.'],
['Substitution alphabets','Each letter is always swapped for the same other letter. Look for short words: a one-letter word is A or I, and a common three-letter word is often THE. A keyword alphabet starts with a word (repeated letters dropped), then runs through the rest of the alphabet in order. Write it under A–Z.'],
['Shifted letters','A Caesar shift moves every letter the same distance along the alphabet. A keyboard shift moves every letter one key along on a keyboard. Try a shift on a few letters and see if real words appear.'],
['Keyword ciphers with a square of alphabets (Vigenère)','Write the keyword over and over above the coded message, one letter above each coded letter. For each pair, find the keyword letter\'s row in the square and look along it for the coded letter. The letter at the top of that column is the real one.'],
['Binary','Each light, candle or 1 counts as on. Five on/off places are worth 16, 8, 4, 2 and 1, so add up the ones that are on. Then 1 = A, 2 = B … 26 = Z.'],
['Pictures hidden in long strings','A long string of 1s and 0s may be a picture. Count how many there are and find the numbers that multiply to make that count. Those give the rows and columns to write it out in.'],
['Overlays and grilles','A card with holes goes on top of a grid of letters. Read what shows through, turn the card, and read again.'],
['Logic grids','Draw a table with people down the side and the options across the top. Put an X where a clue rules something out and a ✓ when it is certain. When a row has only one gap left, that gap is the answer, and it rules out the rest of its column.'],
['Truth-teller puzzles','Assume each suspect in turn is guilty. For each case, count how many statements would be true, and keep the case that matches the rule you were given.'],
['Reading direction','Some old scripts are read right to left, or towards the way figures are facing. If an answer comes out backwards, it probably is.'],
];
function handbook(){
  let el=$('#hbk');if(el){el.remove();return}
  el=document.createElement('div');el.id='hbk';el.setAttribute('role','dialog');el.setAttribute('aria-label','Codebreaker\'s handbook');
  el.innerHTML=`<div class="hbin"><div class="hbhead"><h2>Codebreaker's handbook</h2><button class="ghost" id="hbx">Close</button></div><p class="small">General techniques. It never tells you which one a lock uses, and the clock keeps running while it's open.</p>${HB.map(([t,d])=>`<details><summary>${t}</summary><p>${d}</p></details>`).join('')}</div>`;
  document.body.appendChild(el);el.querySelector('#hbx').onclick=()=>el.remove();el.onclick=e=>{if(e.target===el)el.remove()};
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'){const h=$('#hbk');if(h)h.remove()}});

/* ---------- end ---------- */
let photo=null, saving=false, saveMsg='';
function renderEnd(){
  if(!run||!run.end){go('home');return}
  const g=BY[run.game],tot=elapsed()+penalty(),win=run.solvedAll&&tot<=lim();
  document.documentElement.style.setProperty('--acc',g.accent);
  const head=run.solvedAll?(win?'Case closed':'Solved, in overtime'):'The case went cold';
  const [rk,rkd]=rank(run.solvedAll,tot,run.hints,run.reveals), best=bestFor(g.id), rec=win&&run.mode!=='new'&&(!best||tot<best.seconds);
  app.innerHTML=`<div class="wrap end"><div><div class="kick">${esc(g.title)}${run.team?' · '+esc(run.team):''}</div><h1>${head}</h1>
   <div class="rank"><span class="small">Your rank</span><b>${rk}</b><span>${rkd}</span></div>
   ${win&&run.mode!=='new'?(rec?`<p class="rec">${best?'New record! The old one was '+fmt(best.seconds)+'.':'First solve of this case. That\'s the record to beat.'}</p>`:`<p class="small">Record for this case: ${fmt(best.seconds)} by ${esc(best.team)}.</p>`):''}
   <div class="stats"><div><b>${fmt(tot)}</b>total time</div><div><b>${run.hints}</b>hints</div><div><b>${run.reveals}</b>solutions shown</div><div><b>${run.solved.length}/6</b>locks</div><div><b>${run.wrong}</b>wrong guesses</div></div>
   ${run.solvedAll?`<div class="story">${g.ending}</div>`:`<p>The final answer was <b>${esc(g.finale.answers[0])}</b>. ${esc(g.finale.solution)}</p>`}</div>
   <aside class="save" id="save"></aside></div>`;
  updateSaveUI();
}
function updateSaveUI(){
  const box=$('#save');if(!box||!run)return;
  if(run.saved){box.innerHTML=`<h3>In the logbook</h3><p>${esc(saveMsg||'Saved.')}</p><button class="pri" id="toLog">Open the logbook</button><button class="ghost" id="again">Choose the next case</button>${(()=>{const n=ORDER.find(x=>x.id!==run.game&&!allPlays().some(p=>p.game===x.id));return n?`<p class="small">Up next, maybe: <b>${esc(n.title)}</b>. ${esc(n.tagline)}</p>`:''})()}`;
    $('#toLog').onclick=()=>go('log');$('#again').onclick=()=>{run=null;ls.del('mr-run-v1');go('home')};return}
  if(box.dataset.built)return; box.dataset.built=1;
  box.innerHTML=`<h3>Sign the logbook</h3>
   <label>Team name<input type="text" id="team" maxlength="60" placeholder="The Usual Suspects" value="${esc(run.team||'')}"></label>
   <label>Who played<textarea id="who" rows="2" maxlength="300" placeholder="Names, separated by commas">${esc(run.players||'')}</textarea></label>
   <div><span class="small">Group photo (optional)</span><div id="pv"></div><label class="filebtn"><input type="file" id="ph" accept="image/*" capture="user">Take or choose a photo</label></div>
   <button class="pri" id="sv">Save to the logbook</button><div class="status" id="st"></div>
   <button class="ghost" id="skip">Skip the logbook</button>`;
  const ph=$('#ph'); if(ph) ph.onchange=async()=>{const f=ph.files[0];if(!f)return;$('#st').textContent='Preparing photo…';try{photo=await shrink(f,1600);$('#pv').innerHTML=`<img class="photo" alt="Group photo preview" src="${URL.createObjectURL(photo)}">`;$('#st').textContent=''}catch(e){$('#st').textContent='That photo could not be read. Try another.'}};
  $('#skip').onclick=()=>{run=null;ls.del('mr-run-v1');go('home')};
  $('#sv').onclick=doSave;
}
function shrink(file,max){return new Promise((res,rej)=>{const img=new Image();img.onload=()=>{const k=Math.min(1,max/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);c.toBlob(b=>b?res(b):rej(),'image/jpeg',.85)};img.onerror=rej;img.src=URL.createObjectURL(file)})}
async function doSave(){
  if(saving)return;saving=true;const st=$('#st'),btn=$('#sv');btn.disabled=true;
  const g=BY[run.game],tot=elapsed()+penalty();
  const rec={game:g.id,title:g.title,date:today(),finishedAt:run.end,team:$('#team').value.trim().slice(0,60)||'Unnamed team',players:$('#who').value.trim().slice(0,300),
    seconds:Math.round(tot),rank:rank(run.solvedAll,tot,run.hints,run.reveals)[0],hints:run.hints,reveals:run.reveals,locks:run.solved.length,solved:!!run.solvedAll,inTime:run.solvedAll&&tot<=lim(),mode:run.mode||'pro',detail:lockDetail()};
  try{
    if(photo){try{const s=await shrink(photo,500);rec.photoLocal=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(s)})}catch(e){}}
    rec.id='l'+run.end;localPlays.unshift(rec);ls.set('mr-plays-local',localPlays);
    if(!ls.get('mr-plays-local')){delete rec.photoLocal;ls.set('mr-plays-local',localPlays)}
    saveMsg='Saved in this browser only.';
    run.saved=true;save();photo=null;updateSaveUI();
  }catch(e){st.textContent='Could not save just now. Try again in a moment.';btn.disabled=false}
  saving=false;
}

/* ---------- logbook ---------- */
function renderLog(){
  const pl=allPlays();
  document.documentElement.style.setProperty('--acc','#d9483b');
  const solvedN=pl.filter(p=>p.solved).length, best=pl.filter(p=>p.inTime).sort((a,b)=>a.seconds-b.seconds)[0];
  app.innerHTML=`<div class="wrap log"><h1>Logbook</h1><p class="small">Saved in this browser only.</p>
   ${pl.length?`<div class="stats"><div><b>${pl.length}</b>games played</div><div><b>${solvedN}</b>cases solved</div>${best?`<div><b>${fmt(best.seconds)}</b>best time (${esc(BY[best.game]?.short||best.title)})</div>`:''}</div>`:''}
   ${pl.length?`<div class="entries">${pl.map(p=>{const g=BY[p.game]||{accent:'#888',short:p.title};const src=p.photoLocal&&String(p.photoLocal).startsWith('data:image/')?p.photoLocal:'';
     return `<article class="entry" style="--c:${g.accent}">${src?`<img alt="Group photo, ${esc(p.team)}" src="${esc(src)}" loading="lazy">`:''}<div class="in">
     <div class="small">${esc(nice(p.date))}</div><h3>${esc(g.short)}</h3>
     ${p.mode==='new'?'<div class="small">Newcomer mode</div>':''}<div class="res ${p.inTime?'win':''}">${p.solved?(p.inTime?'Solved':'Solved in overtime'):'Unsolved'} · ${fmt(p.seconds)} · ${Number(p.hints)||0} hints</div>${p.rank?`<div class="small">${esc(p.rank)}</div>`:''}${Array.isArray(p.detail)&&p.detail.some(d=>d&&d.s!=null)?`<div class="lk" aria-label="Time per lock">${p.detail.map((d,i)=>{const sec=Number(d&&d.s)||0;return `<span title="Lock ${i<5?i+1:'final'}: ${fmt(sec)}, ${Number(d&&d.h)||0} hints"><i style="height:${Math.max(2,Math.min(44,sec/900*44))}px"></i><b>${i<5?i+1:'★'}</b><small>${Math.round(sec/60)}m${Number(d&&d.h)?' · '+Number(d.h)+'h':''}</small></span>`}).join('')}</div>`:''}
     <div class="who"><b>${esc(p.team)}</b>${p.players?' · '+esc(p.players):''}</div>
     <button class="ghost del" data-id="${esc(p.id)}">Delete</button></div></article>`}).join('')}</div>`
   :`<div class="empty">No games yet. Finish a case and sign the logbook, and it will appear here with the date and your photo.</div>`}</div>`;
  app.querySelectorAll('.del').forEach(b=>b.onclick=()=>{
    if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Tap again to delete';return}
    const id=b.dataset.id;
    localPlays=localPlays.filter(p=>p.id!==id);ls.set('mr-plays-local',localPlays);renderLog()
  });
}

if(run)logRun(); // picks up a resumed game, or a result that failed to send
if(run&&!run.end){viewing=run.idx;go('play')} else if(run&&run.end&&!run.saved){go('end')} else go('home');
}
