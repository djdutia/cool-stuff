/* Whodunnit game engine. The cases themselves live in data/whodunnit.js. */
{
const unpack=b=>JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b),c=>c.charCodeAt(0))));
const GAMES=unpack(WHODUNNIT_CASES).concat(unpack(WHODUNNIT_MORE));
const BY={};GAMES.forEach(g=>BY[g.id]=g);
const HINT=120, REVEAL=480, GUESS=60, PICK=120, ACCUSE=300, FREE_GUESSES=2;
/* Lock cases are solved in order against a clock. Open cases (leads, questions) have neither. */
const isOpen=g=>g.type==='leads'||g.type==='ask';
const $=s=>document.querySelector(s);
const app=$('#app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const fmt=s=>{s=Math.max(0,Math.round(s));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const nice=d=>{try{const [y,m,dd]=d.split('-').map(Number);return new Date(y,m-1,dd).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})}catch(e){return d}};
function lev(a,b){const m=[];for(let i=0;i<=a.length;i++){m[i]=[i];for(let j=1;j<=b.length;j++)m[i][j]=i?Math.min(m[i-1][j]+1,m[i][j-1]+1,m[i-1][j-1]+(a[i-1]===b[j-1]?0:1),i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1]?m[i-2][j-2]+1:99):j}return m[a.length][b.length]}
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
 train:'<svg viewBox="0 0 120 150"><rect x="14" y="34" width="92" height="78" rx="14" fill="#d8dbe6"/><rect x="24" y="48" width="20" height="24" rx="3" fill="#f4b942"/><rect x="50" y="48" width="20" height="24" rx="3" fill="#f4b942"/><rect x="76" y="48" width="20" height="24" rx="3" fill="#111a30"/><path d="M14 86h92v10H14z" fill="#b23a48"/><circle cx="36" cy="116" r="10" fill="#111"/><circle cx="84" cy="116" r="10" fill="#111"/><path d="M0 128h120v4H0z" fill="#9aa7a8"/><circle cx="96" cy="16" r="8" fill="#ffe7a3"/></svg>',
 lock:'<svg viewBox="0 0 120 150"><path d="M38 70V50a22 22 0 0144 0v20" fill="none" stroke="#d8dbe6" stroke-width="10"/><rect x="24" y="66" width="72" height="60" rx="10" fill="#d9a441"/><circle cx="60" cy="90" r="8" fill="#2a1d0c"/><path d="M56 92h8l3 20H53z" fill="#2a1d0c"/></svg>',
 file:'<svg viewBox="0 0 120 150"><path d="M14 34h34l10 12h48v82H14z" fill="#b8925a"/><path d="M24 52h72v60H24z" fill="#efe8d8"/><path d="M32 64h52M32 76h56M32 88h40" stroke="#5d564b" stroke-width="3"/><path d="M14 62h92v66H14z" fill="#d2ab6c" opacity=".92"/><rect x="32" y="82" width="56" height="20" fill="none" stroke="#9b2c2c" stroke-width="3" transform="rotate(-8 60 92)"/></svg>',
 bread:'<svg viewBox="0 0 120 150"><path d="M34 48h52v12l8 14v54a8 8 0 01-8 8H34a8 8 0 01-8-8V74l8-14z" fill="#e9eef0" opacity=".35"/><path d="M30 92q10-10 20 0t20 0t20 0v38a6 6 0 01-6 6H36a6 6 0 01-6-6z" fill="#ead9b0"/><circle cx="48" cy="108" r="4" fill="#cbb581"/><circle cx="68" cy="120" r="5" fill="#cbb581"/><circle cx="76" cy="104" r="3" fill="#cbb581"/><rect x="32" y="38" width="56" height="10" rx="3" fill="#e8875b"/><path d="M48 26q-6-8 0-16M70 26q-6-8 0-16" stroke="#fff" stroke-width="3" fill="none" opacity=".6"/></svg>',
 eye:'<svg viewBox="0 0 120 150"><path d="M60 14l52 120H8z" fill="#d9a441"/><path d="M60 14l52 120H60z" fill="#b8862b"/><path d="M34 86q26-22 52 0-26 20-52 0z" fill="#2b1a0c"/><circle cx="60" cy="86" r="8" fill="#d9a441"/><path d="M52 96q-2 14-12 18M66 98l10 14" stroke="#2b1a0c" stroke-width="3" fill="none"/></svg>'
};

/* ---------- data: the logbook ----------
   Signed entries are shared through api/logbook.py, so every screen sees who else has played.
   localStorage only holds entries still waiting to be sent, and ones signed before the
   logbook was shared, which were promised to stay on their device and are never uploaded. */
let run=ls.get('mr-run-v1'), view='home', viewing=null, tick=null;
let localPlays=ls.get('mr-plays-local')||[], shared=[], logState='loading';
const isShared=id=>shared.some(p=>p.id===id);
const mineIds=()=>ls.get('mr-mine')||[];
function allPlays(){return shared.concat(localPlays.filter(p=>!isShared(p.id))).sort((a,b)=>(b.finishedAt||0)-(a.finishedAt||0))}
function dropLocal(id){localPlays=localPlays.filter(p=>p.id!==id);ls.set('mr-plays-local',localPlays)}
async function postLogbook(body){const res=await fetch('/api/logbook',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});if(!res.ok)throw new Error(res.status)}
async function share(rec){
  const{pending,...entry}=rec;
  await postLogbook(Object.assign({action:'add',browser:browserId()},entry));
  ls.set('mr-mine',mineIds().concat(entry.id));
  shared=[entry].concat(shared.filter(p=>p.id!==entry.id));
  dropLocal(entry.id);
}
async function loadLogbook(){
  try{
    for(const p of localPlays.filter(p=>p.pending))await share(p).catch(()=>{});
    const res=await fetch('/api/logbook',{cache:'no-store'});if(!res.ok)throw new Error(res.status);
    shared=(await res.json()).entries.filter(p=>Object.prototype.hasOwnProperty.call(BY,p.game));logState='ok';
  }catch(e){logState='off'}
  if(view==='log')renderLog(); else if(view==='home')renderHome();
}

/* ---------- run state ---------- */
const save=()=>ls.set('mr-run-v1',run);
const elapsed=()=>run?((run.pauseAt||run.end||Date.now())-run.start-run.paused)/1000:0;
const penalty=()=>run?(run.hints-(run.free||0))*HINT+run.reveals*REVEAL+(run.fine||0):0;
const minutes=(g,mode)=>(g.mins||45)+(mode==='new'?15:0);
const lim=()=>run?minutes(BY[run.game],run.mode)*60:45*60;
const left=()=>lim()-elapsed()-penalty();
/* Anyone who has got anywhere in a case knows some answers, so a second go is a replay. */
const markSeen=()=>{const seen=ls.get('mr-seen')||{};if(!seen[run.game]){seen[run.game]=1;ls.set('mr-seen',seen)}};
const hasSeen=id=>!!(ls.get('mr-seen')||{})[id]||localPlays.some(p=>p.game===id)||shared.some(p=>p.game===id&&mineIds().includes(p.id));
/* A closed page or sleeping laptop stops the clock, as Pause would. */
const AWAY=5*60000;
function noticeAway(){
  if(!run||run.end||run.pauseAt)return;
  const now=Date.now(),gap=run.seen?now-run.seen:0;
  if(gap>AWAY){run.paused+=gap;toast('Welcome back. The clock stopped while this page was closed or asleep.')}
  if(gap>10000||!run.seen){run.seen=now;save()}
}
setInterval(noticeAway,5000); // on every screen, or looking at another page would stop the clock
function steps(g){return g.puzzles.concat([Object.assign({final:true},g.finale)])}

/* ---------- play log ----------
   Sends an anonymous snapshot of the current game to api/whodunnit.py: case, level,
   timings, hints, guesses and result. Never team names, player names or notes.
   The game never waits for it and works the same if it fails. */
function lockDetail(){const g=BY[run.game];if(isOpen(g))return[];return steps(g).map((_,i)=>{const la=run.lockAt||{},prev=i?la[i-1]:0;return{s:la[i]!=null&&prev!=null?la[i]-prev:null,h:run.used[i]||0,w:(run.wrongBy||{})[i]||0,r:!!run.shown[i]}})}
const newId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
let bid=null; // kept here too, for browsers that store nothing
function browserId(){bid=bid||ls.get('mr-browser');if(!bid){bid=newId();ls.set('mr-browser',bid)}return bid}
function logRun(status){
  if(!run)return;
  if(!run.pid)run.pid=newId();
  run.seq=(run.seq||0)+1;save();
  const now=Date.now();
  const body=JSON.stringify({kind:BY[run.game].type||'locks',path:run.path||[],id:run.pid,browser:browserId(),seq:run.seq,game:run.game,mode:run.mode||'pro',
    status:status||(run.end?(run.solvedAll?'solved':run.failed?'failed':'quit'):'playing'),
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
function go(v){closePicker();view=v;clearInterval(tick);setTabs();
  if(v==='home')renderHome(); else if(v==='log')renderLog(); else if(v==='play')renderPlay(); else if(v==='end')renderEnd();
  window.scrollTo(0,0);
  if(v==='home'||v==='log')loadLogbook()}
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
function bestFor(id){return allPlays().filter(p=>p.game===id&&p.inTime&&!p.replay&&p.mode!=='new').sort((a,b)=>(a.used||0)-(b.used||0)||a.seconds-b.seconds)[0]}
const unit=g=>g.type==='ask'?'question':'lead';
const count=(n,w)=>n+' '+w+(n===1?'':'s');
const bestText=(g,b)=>isOpen(g)?count(b.used,unit(g)):fmt(b.seconds);
const pips=n=>'<span class="pips" aria-label="Difficulty '+n+' of 5">'+[1,2,3,4,5].map(i=>`<i class="${i<=n?'on':''}"></i>`).join('')+'</span>';
const ORDER=GAMES.slice().sort((a,b)=>a.order-b.order);
function rank(solved,tot,hints,reveals){
  const g=BY[run.game];
  if(isOpen(g)){const n=run.path.length,par=g.par||5;
    if(!solved)return['Cold case','The culprit walks free, this time.'];
    if(run.lucky)return['Constable','The right answer, but you never found the proof.'];
    if(n<=par)return['Master detective','Not one '+unit(g)+' wasted. Insufferable.'];
    if(n<=par+2)return['Chief inspector','A clean, quick piece of work.'];
    return['Detective sergeant','Got there, the long way round.'];}
  if(!solved)return['Cold case','The culprit walks free, this time.'];
  if(tot>lim())return['Constable','You got there, but the clock got there first.'];
  if(!hints&&!reveals&&!run.fine)return['Master detective','No hints, no wild guesses, inside the time. Insufferable.'];
  if(hints<=4&&!reveals&&(run.fine||0)<ACCUSE)return['Chief inspector','A clean, quick piece of work.'];
  return['Detective sergeant','Solved inside the time, with a little help.'];
}
const KIT=[['One big screen','A TV or laptop everyone can see. Over video, one person shares their screen. Only that screen runs the game.'],
 ['Paper and pens for everyone','Every case needs notes: grids, letters, sums. Have a notepad each, plus a couple of spare sheets.'],
 ['A phone each, for The Night Train','2 to 5 players scan a QR code, and each phone gets different clues. The other cases need only the big screen.'],
 ['Sound on','Operation Nightjar has a Morse recording, and correct answers play a chime. You can mute it in the game.'],
 ['A phone','For a calculator and for looking things up (allowed).'],
 ['2 to 6 players, about an hour','Lock cases are timed at 30 or 45 minutes. Allow extra for the briefing and for arguing over the solution.'],
 ['One keyboard captain','One person types and taps. Swap the captain often so everyone has a turn.']];
const TIPS=['Read the briefing aloud with the lights down. It sets the mood.','Nobody should open the page source or the browser\'s developer tools. The answers are in there.','In lock cases, every lock adds a piece of evidence on the right. The final question always needs it.','Stuck for five minutes? Take a hint. It\'s cheaper than going round in circles.','Use the Notes box in the game for shared working when you\'re playing over a video call.'];

/* ---------- ways to play ---------- */
const WAYS=[
  {id:'screen',name:'One screen, all together',short:'One screen',blurb:'Put the case on a TV or laptop and solve it as a group. Playing apart? One of you shares their screen on a video call.'},
  {id:'phones',name:'Your own phone, plus one big screen',short:'Phones + screen',blurb:'The big screen runs the case. Each of 2 to 5 players gets different clues on their own phone, so nobody can solve it alone. Works over a video call too.'}
];
const wayOf=g=>g.type==='split'?WAYS[1]:WAYS[0];
/* What you choose between on the front page. Each opens its cases, easiest first. */
const LEVELS=['','Gentle','Fair','Tricky','Hard','Brutal'];
const KINDS=[
  {id:'locks',way:'screen',art:'lock',name:'Crack the locks',note:'Codes, ciphers and logic puzzles, solved one after another against the clock. Then name the culprit.',has:g=>!isOpen(g)&&g.type!=='split'},
  {id:'open',way:'screen',art:'file',name:'Run the investigation',note:'No locks and no clock. Choose which leads to chase and who to question, then make one accusation.',has:isOpen},
  {id:'split',way:'phones',art:'train',name:'Start a game',go:'Start and get a code',note:'Do this on the big screen. You get a QR code and a game code for the others to join with.',has:g=>g.type==='split'}
];
const casesOf=k=>GAMES.filter(k.has).sort((a,b)=>a.level-b.level||a.order-b.order);
const badge=g=>`<span class="badge ${wayOf(g).id}">${wayOf(g).short}</span>`;
const HOWTO={
  locks:['Put this page on a screen everyone can see.','Crack each lock together. One person types.','Beat the clock. Hints help, but cost time.'],
  split:['Put this page on a screen everyone can see.','Everyone scans the QR code with their phone and types their name.','Each phone gets different clues. Say yours out loud, but don\'t show your screen.'],
  leads:['Put this page on a screen everyone can see.','Agree which lead to open next. Fewer is better.','Make one accusation: who, how and why. Find the proof first.'],
  ask:['Put this page on a screen everyone can see.','Agree who to question and what to ask.','Mark the one answer that cannot be true. Find the proof first.']
};

function renderHome(){
  document.documentElement.style.setProperty('--acc','#d9483b');document.documentElement.style.setProperty('--sup','#2f6b4f');
  const resume=run&&!run.end?BY[run.game]:null;
  app.innerHTML=`<div class="wrap hero"><h1>Mystery Room</h1><p>Get your friends together, pick a case and work out who did it. <button class="linkish" id="tokit">What you need</button></p>
  ${resume?`<p class="cta"><button class="pri" id="resume">Back to ${esc(resume.short)}${isOpen(resume)?'':` (${fmt(left())} left)`}</button></p>`:''}
  </div>
  ${WAYS.map(w=>`<section class="wrap way"><h2>${w.name}</h2><p class="small">${w.blurb}</p>
   <div class="ways">${KINDS.filter(k=>k.way===w.id).map(k=>{const n=casesOf(k).length;return `<button data-kind="${k.id}"><i class="art">${ART[k.art]}</i><b>${k.name}</b><span>${k.note}</span><em>${k.go||'Choose from '+n+' cases'}</em></button>`}).join('')}
   ${w.id==='phones'?'<button class="joincard" id="tojoin"><b>Join a game</b><span>Do this on your phone. Scan the QR code on the big screen, or type the game code shown next to it.</span><em>Enter a code</em></button>':''}</div></section>`).join('')}
  <section class="kitband" id="kit"><div class="wrap"><h2>Before you play</h2>
   <div class="kit">${KIT.map(([t,d],i)=>`<div><b><span class="n">${i+1}</span>${t}</b><p>${d}</p></div>`).join('')}</div>
   <div class="rulesrow"><div><h3>The rules</h3><ul><li>Lock cases are solved in order: a few locks, then a final question. The Closed File and the Mother Dough have no locks and no clock limit, and each briefing gives its own rules.</li><li>Pick a difficulty when you start a lock case. Newcomer adds 15 minutes to the clock and gives a free first hint on every lock. With Seasoned, every hint costs 2 minutes.</li><li>When the clock reaches zero the game carries on, and the overtime goes in the logbook.</li><li>After the third hint on a lock you can see the solution for 8 minutes.</li><li>The Handbook at the top explains common codes and puzzle types. It's free to open.</li><li>Answers ignore capitals, spaces and punctuation. When you type an answer, the first two wrong guesses on a lock are free and each one after that costs 1 minute.</li><li>When you choose from a list, a wrong choice costs 2 minutes. A wrong answer to the final question costs 5.</li><li>Played a case before? It counts as a replay, so it never sets a record.</li><li>Searching the internet is allowed. Asking an AI is not.</li></ul></div>
   <div><h3>Host tips</h3><ul>${TIPS.map(t=>`<li>${t}</li>`).join('')}</ul></div></div></div></section>`;
  const r=$('#resume'); if(r) r.onclick=()=>go('play');
  app.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>openPicker(b.dataset.kind));
  if($('#pick'))drawPicker(); // the logbook has just arrived, with records to show
  $('#tojoin').onclick=()=>{location.hash='join'};
  $('#tokit').onclick=()=>$('#kit').scrollIntoView({behavior:'smooth'});
}

/* The cases of one kind, as a carousel in a pop-up. */
let picked=null; // {kind, level}: also where Back returns to
const closePicker=()=>{const d=$('#pick');if(d)d.remove()};
function openPicker(kind,level){
  const k=KINDS.find(x=>x.id===kind),all=casesOf(k);
  picked={kind,level:level||0};
  if(all.length===1){brief(all[0].id);return}
  closePicker();
  const d=document.createElement('dialog');d.id='pick';d.setAttribute('aria-labelledby','pickt');
  const levels=[...new Set(all.map(g=>g.level))];
  d.innerHTML=`<div class="pickhead"><h2 id="pickt">${k.name}</h2><button class="ghost" id="pickx">Close</button></div>
   ${levels.length>1?`<div class="levels" role="group" aria-label="Difficulty">${[0,...levels].map(l=>`<button data-l="${l}">${l?LEVELS[l]:'All'} <span>${l?all.filter(g=>g.level===l).length:all.length}</span></button>`).join('')}</div>`:''}
   <div class="reel" id="reel"></div>
   <div class="reelnav"><button class="ghost" id="prev" aria-label="Previous case">←</button><span class="small" id="where" aria-live="polite"></span><button class="ghost" id="next1" aria-label="Next case">→</button></div>`;
  document.body.appendChild(d);
  const reel=$('#reel');
  $('#pickx').onclick=closePicker;d.onclose=closePicker;
  d.onclick=e=>{if(e.target===d){const b=d.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closePicker()}};
  d.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{picked.level=+b.dataset.l;drawPicker();reel.scrollLeft=0;reelNav()});
  $('#prev').onclick=()=>slide(-1);$('#next1').onclick=()=>slide(1);
  // Left and right walk through the cases, for keyboards and TV remotes.
  d.onkeydown=e=>{const way={ArrowLeft:-1,ArrowRight:1}[e.key],c=e.target.closest('.case');if(!way||!c)return;e.preventDefault();const to=way<0?c.previousElementSibling:c.nextElementSibling;if(to){to.focus({preventScroll:true});to.scrollIntoView({behavior:'smooth',inline:'start',block:'nearest'})}};
  reel.onscroll=reelNav;
  drawPicker();d.showModal();
  reel.firstElementChild.focus({preventScroll:true});reelNav();
}
function drawPicker(){
  const reel=$('#reel'),pl=allPlays(),k=KINDS.find(x=>x.id===picked.kind),all=casesOf(k),show=all.filter(g=>!picked.level||g.level===picked.level);
  const at=reel.scrollLeft,on=document.activeElement&&document.activeElement.dataset.g;
  $('#pick').querySelectorAll('[data-l]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.l===picked.level));
  reel.innerHTML=show.map(g=>{const mine=pl.filter(p=>p.game===g.id),last=mine[0],best=bestFor(g.id);
    return `<button class="case" data-g="${g.id}" style="--c:${g.accent};--s:${g.support}">
    <div class="art">${ART[g.motif]}<span class="era">${esc(g.era)}</span>${g===all[0]?'<span class="first">Start here</span>':''}</div>
    <div class="txt"><div class="facts"><span>${pips(g.level)} ${LEVELS[g.level]}</span><span>${isOpen(g)?'No time limit':minutes(g,'pro')+' min'}</span></div><h3>${esc(g.title)}</h3><div class="tag">${esc(g.tagline)}</div>
    <div class="facts"><span>${g.skills.map(esc).join(' · ')}</span></div>
    <div class="meta">${last?`<span class="played">Played ${mine.length}× · last ${esc(nice(last.date))}</span>`:'<span>Not played yet</span>'}${best?`<span class="played">Record ${bestText(g,best)} · ${esc(best.team)}</span>`:''}</div></div></button>`}).join('');
  reel.querySelectorAll('.case').forEach(b=>b.onclick=()=>brief(b.dataset.g));
  reel.scrollLeft=at;const f=on&&reel.querySelector(`[data-g="${on}"]`);if(f)f.focus({preventScroll:true});
  reelNav();
}
addEventListener('resize',()=>reelNav());
const reelStep=()=>{const c=$('#reel').children;return c.length>1?c[1].offsetLeft-c[0].offsetLeft:1};
function slide(way){const reel=$('#reel');reel.scrollBy({left:way*reelStep()*Math.max(1,Math.floor(reel.clientWidth/reelStep())),behavior:'smooth'})}
function reelNav(){
  const reel=$('#reel');if(!reel)return;
  const n=reel.children.length,step=reelStep(),fits=n>1?Math.max(1,Math.floor((reel.clientWidth+20)/step)):1,max=reel.scrollWidth-reel.clientWidth,end=reel.scrollLeft>=max-4;
  const first=end&&max>4?n-fits+1:Math.round(reel.scrollLeft/step)+1,last=Math.min(n,first+fits-1);
  $('#where').textContent=n===1?'1 case':(first===last?first:first+'–'+last)+' of '+n;
  $('#prev').disabled=reel.scrollLeft<4;$('#next1').disabled=end;
}

function brief(id){
  closePicker();
  const g=BY[id];view='brief';setTabs();
  document.documentElement.style.setProperty('--acc',g.accent);document.documentElement.style.setProperty('--sup',g.support);
  const busy=run&&!run.end&&run.game!==id, mine=run&&!run.end&&run.game===id, best=bestFor(id), last=ls.get('mr-team')||{};
  app.innerHTML=`<div class="wrap brief"><div><div class="kick">${esc(g.era)} · ${esc(g.place)}</div><h1>${esc(g.title)}</h1>
  <div class="howto">${badge(g)}<ol>${HOWTO[g.type||'locks'].map(t=>`<li>${t}</li>`).join('')}</ol></div>${g.type==='split'&&!mine?'<div class="seats" id="seats"></div>':''}<div class="story">${g.intro}</div></div>
  <aside class="rules"><div class="facts"><span>${pips(g.level)} ${LEVELS[g.level]}</span><span>${g.skills.map(esc).join(' · ')}</span></div>
  <h3>For this case you need</h3><ul>${g.kit.map(k=>`<li>${esc(k)}</li>`).join('')}</ul>
  ${best?`<p class="small">Record to beat: <b>${bestText(g,best)}</b> by ${esc(best.team)}.</p>`:''}
  <label class="fld">Team name<input type="text" id="tn" maxlength="60" value="${esc(last.team||'')}" placeholder="The Usual Suspects"></label>
  <label class="fld">Who's playing<input type="text" id="tp" maxlength="300" value="${esc(last.players||'')}" placeholder="Names, separated by commas"></label>
  ${isOpen(g)?`<p class="small">${g.type==='leads'?`${g.leads.length} leads and <b>one accusation</b>. There is no time limit. The fewer leads you open, the higher your rank, but accuse before you have found the proof and it is only a lucky guess.`:`${g.budget} questions and <b>one accusation</b>. There is no time limit. The fewer questions you use, the higher your rank, but accuse before you have heard the proof and it is only a lucky guess.`}</p>`
  :`<fieldset class="modes"><legend>Difficulty</legend>
  <label><input type="radio" name="md" value="new" ${(last.mode||'new')==='new'?'checked':''}><span><b>Newcomer</b> A ${minutes(g,'new')}:00 clock, and the first hint on every lock is free.</span></label>
  <label><input type="radio" name="md" value="pro" ${last.mode==='pro'?'checked':''}><span><b>Seasoned</b> A ${minutes(g,'pro')}:00 clock, and every hint costs 2:00. Only Seasoned games set records.</span></label></fieldset>
  <p class="small">${g.puzzles.length} locks and a final question. Seeing a solution costs 8:00. The Handbook at the top explains common codes. <a href="#" id="allrules">All rules</a></p>`}
  ${busy?`<p class="small warn">You have ${esc(BY[run.game].short)} in progress. Starting this case will abandon it.</p>`:''}
  <label class="chk"><input type="checkbox" id="rp" ${hasSeen(id)?'checked':''}><span>Someone here has played this case before <span class="small">Then it's a replay, and doesn't set a record.</span></span></label>
  ${mine?`<button class="pri" id="cont">Back to your game</button> <button class="ghost" id="start">Start over</button>`:`<button class="pri" id="start">${g.type==='leads'?'Open the file':g.type==='ask'?'Start questioning':'Start the clock'}</button>`} <button class="ghost" id="back">Back</button></aside></div>`;
  $('#back').onclick=()=>{go('home');if(picked&&casesOf(KINDS.find(k=>k.id===picked.kind)).length>1)openPicker(picked.kind,picked.level)};
  if(mine)$('#cont').onclick=()=>go('play');
  else if(g.type==='split')openTable();
  const ar=$('#allrules');if(ar)ar.onclick=e=>{e.preventDefault();go('home');setTimeout(()=>$('#kit').scrollIntoView(),50)};
  const begin=table=>{const team=$('#tn').value.trim().slice(0,60),players=$('#tp').value.trim().slice(0,300);const mode=isOpen(g)?'pro':(document.querySelector('input[name=md]:checked')||{}).value||'new';ls.set('mr-team',{team,players,mode:isOpen(g)?last.mode:mode});
    if(run&&!run.end){logRun('switched');closeTable()}
    run={game:id,start:Date.now(),paused:0,pauseAt:null,idx:0,solved:[],hints:0,reveals:0,used:{},shown:{},wrong:0,end:null,solvedAll:false,saved:false,team,players,mode,free:0,lockAt:{},wrongBy:{},notes:'',warned:{},path:[],failed:false,fine:0,tried:{},draft:{},wid:{},seen:Date.now(),replay:$('#rp').checked};if(table){run.table=table;if(!players)run.players=seated.players.map(p=>p.name).filter(Boolean).join(', ')}save();nextTable=null;ls.del('mr-table');logRun();viewing=0;sfx('warn');go('play')};
  if(mine)sure($('#start'),'Lose this game and start over? Tap again',()=>{if(g.type==='split'){logRun('switched');closeTable();run=null;ls.del('mr-run-v1');brief(id)}else begin()});
  else $('#start').onclick=g.type==='split'?async()=>{
    const b=$('#start');b.disabled=true;
    try{seated=await tableCall('start',myTable());begin(myTable())}
    catch(e){toast(e.message==='too few'?'You need at least 2 players on their phones.':'Could not start. Check the connection and try again.');b.disabled=false}
  }:()=>begin();
}

function renderPlay(){
  if(!run){go('home');return}
  clearInterval(tick); // it redraws itself, and each screen has its own kind of clock
  const g=BY[run.game];
  document.documentElement.style.setProperty('--acc',g.accent);document.documentElement.style.setProperty('--sup',g.support);
  if(isOpen(g)){renderOpen(g);return}
  if(run.pauseAt){renderPaused(g);return}
  const S=steps(g);
  if(viewing==null||viewing>run.idx) viewing=run.idx;
  const p=S[viewing], tried=(run.tried||{})[viewing]||[], solved=run.solved.includes(viewing), used=run.used[viewing]||0, shown=run.shown[viewing];
  const ev=g.puzzles.map((q,i)=>run.solved.includes(i)?`<div class="ev"><b>${esc(q.evidence.title)}</b>${esc(q.evidence.body)}</div>`:'').join('');
  app.innerHTML=`<div class="bar"><div class="wrap"><span class="nm">${esc(g.short)}${run.mode==='new'?'<span class="small"> · Newcomer</span>':''}${run.team?`<span class="small"> · ${esc(run.team)}</span>`:''}</span>
   <div class="dots">${S.map((s,i)=>`<button data-i="${i}" class="${run.solved.includes(i)?'done':''} ${i===viewing?'cur':''}" ${i>run.idx?'disabled':''} aria-label="Lock ${i+1}">${s.final?'★':i+1}</button>`).join('')}</div>
   <span class="clock" id="clock">45:00</span>
   ${toolsHtml()}</div></div>
  <div class="wrap play"><section class="puzzle">
   <div class="kick">${p.final?'Final question':'Lock '+(viewing+1)+' of '+g.puzzles.length}${p.where?' · '+esc(p.where):''}</div>
   <h2>${esc(p.title)}</h2><div class="body">${p.body}</div>
   ${solved?`<div class="solved"><b>Solved.</b> ${esc(p.solution)}</div>${p.final?'':`<div class="found"><div class="small">Evidence found</div><h3>${esc(p.evidence.title)}</h3><p>${esc(p.evidence.body)}</p><button class="pri" id="next">${viewing+1<S.length-1?'Go to lock '+(viewing+2):'Go to the final question'}</button></div>`}`
   :`${p.auto?'':(p.pick?`<div class="form"><span class="qlab">${esc(p.q)}</span><div class="choices">${p.pick.map((l,i)=>`<button data-c="${i}" ${tried.includes(norm(l))?'disabled class="struck"':''}>${esc(l)}</button>`).join('')}</div></div>
   <p class="small">${p.final?'A wrong answer here costs 5:00.':'A wrong choice costs 2:00.'} Work it out first.</p>`
   :`<form class="form" id="f"><label for="ans" class="qlab">${esc(p.q)}</label><input type="text" id="ans" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc((run.draft||{})[viewing]||'')}"><button class="pri">Try it</button></form>`)+`<div class="msg" id="msg" aria-live="polite"></div>`}
   <div class="hints"><div class="row">${[0,1,2].map(i=>i<used?'':`<button class="ghost hb" data-h="${i}" ${i!==used?'disabled':''}>Hint ${i+1} <span class="small">${run.mode==='new'&&i===0?'(free)':'(−2:00)'}</span></button>`).join('')}
   ${used>=3&&!shown?`<button class="ghost" id="rev">Show solution <span class="small">(−8:00)</span></button>`:''}</div>
   ${p.hints.slice(0,used).map((h,i)=>`<div class="hint"><b>Hint ${i+1}.</b> ${esc(h)}</div>`).join('')}
   ${shown?`<div class="hint"><b>Solution.</b> ${esc(p.solution)}${p.auto?'':` <br><span class="small">Enter the answer to move on.</span>`}</div>`:''}</div>`}
  </section>
  <aside class="side">${g.type==='split'?'<div class="seats" id="seats"></div>':''}<details class="brf"><summary>Case briefing</summary><div>${g.intro}</div></details>
   <h3>Evidence <span class="small">${run.solved.filter(i=>i<g.puzzles.length).length} of ${g.puzzles.length}</span></h3>${ev||'<p class="small">Each lock you open adds what you found here. The final question needs all of it.</p>'}
   <h3>Notes</h3><textarea id="notes" rows="5" placeholder="Shared working: letters, guesses, suspects…">${esc(run.notes||'')}</textarea>
   <p><button class="ghost" id="hbo">Codebreaker's handbook</button> <button class="ghost" id="quit">Abandon case</button></p></aside></div>`;
  app.querySelectorAll('.dots button').forEach(b=>b.onclick=()=>{viewing=+b.dataset.i;renderPlay()});
  bindTools(renderPlay);
  const nx=$('#next'); if(nx) nx.onclick=()=>{viewing=run.idx;renderPlay();window.scrollTo(0,0)};
  app.querySelectorAll('.hb').forEach(b=>b.onclick=()=>{const fr=run.mode==='new'&&!(run.used[viewing]);if(fr){run.free=(run.free||0)+1}else if(!b.dataset.sure){b.dataset.sure=1;b.innerHTML='Spend 2:00? Tap again';setTimeout(()=>{if(b.isConnected){delete b.dataset.sure;b.innerHTML=`Hint ${+b.dataset.h+1} <span class="small">(−2:00)</span>`}},4000);return}
    run.used[viewing]=(run.used[viewing]||0)+1;run.hints++;markSeen();save();logRun();renderPlay()});
  const rv=$('#rev'); if(rv) sure(rv,'Spend 8:00 to see it? Tap again',()=>{run.shown[viewing]=true;run.reveals++;save();logRun();renderPlay()});
  $('#hbo').onclick=()=>handbook();
  bindQuit();
  const f=$('#f'); if(f){const inp=$('#ans');if(!matchMedia('(hover:none)').matches)inp.focus({preventScroll:true});inp.oninput=()=>{run.draft=run.draft||{};run.draft[viewing]=inp.value.slice(0,100);save()};f.onsubmit=e=>{e.preventDefault();check(inp.value)}}
  app.querySelectorAll('[data-c]').forEach(b=>{const l=p.pick[+b.dataset.c];sure(b,(p.final&&/^Who/.test(p.q)?'Accuse ':'Choose ')+l+'? Tap again',()=>choose(l))});
  if(g.type==='split')drawTable();
  mountWidgets(app.querySelector('.body'));
  const clk=()=>{const c=$('#clock');if(!c)return;const l=left();c.textContent=l>=0?fmt(l):'+'+fmt(-l);c.className='clock'+(l<0?' over':l<300?' low':'');
    {run.warned=run.warned||{};for(const [m,t] of [[30,'30 minutes left.'],[15,'15 minutes left. Hints are starting to look cheap.'],[5,'5 minutes left!'],[0,'Time\'s up. You can keep going, but the overtime is on the record.']].filter(w=>w[0]*60<lim())){if(l<=m*60&&!run.warned[m]&&l>m*60-20){run.warned[m]=1;save();toast(t);sfx('warn')}else if(l<=m*60-20&&!run.warned[m]){run.warned[m]=1;save()}}}};
  clk(); tick=setInterval(clk,500);
}

/* Typed answers forgive capitals, punctuation, small words in front and, in long words, one slip. */
const FILLER=/^(?:the|a|an|it'?s|it is|he is|she is|in|at|on|under|inside|to)\s+/i;
function readings(v){const out=[norm(v)];let t=v.trim(),u;while((u=t.replace(FILLER,''))!==t){t=u;out.push(norm(t))}return out.filter(Boolean)}
function check(v){
  const g=BY[run.game],p=steps(g)[viewing],all=readings(v),a=all[all.length-1],decoy=(p.decoys||[]).includes(a);
  if(!a)return;
  const letters=/^[A-Z]+$/.test(a), near=n=>!decoy&&letters&&a.length>=n&&p.answers.some(x=>/^[A-Z]+$/.test(x)&&lev(a,x)<=1);
  if(all.some(x=>p.answers.includes(x))||near(8)){right();return}
  run.tried=run.tried||{};const tried=run.tried[viewing]=run.tried[viewing]||[];
  if(tried.includes(a)){wrong('You have tried that already.');return}
  if(near(4)){wrong('So close. Check the spelling.');return}
  tried.push(a);
  const cost=decoy?PICK:tried.length>FREE_GUESSES?GUESS:0;
  miss(cost,(p.nudge&&p.nudge[a])||['Nothing happens.','Nothing. Try again.','The lock doesn\'t budge.','Not that.'][run.wrong%4],
    !cost&&tried.length===FREE_GUESSES?'From here, each wrong guess on this lock costs 1:00.':'');
}
function choose(label){
  const p=steps(BY[run.game])[viewing],a=norm(label);
  if(p.answers.includes(a)){right();return}
  run.tried=run.tried||{};(run.tried[viewing]=run.tried[viewing]||[]).push(a);
  const cost=p.final?ACCUSE:PICK;
  miss(cost,(p.nudge&&p.nudge[a])||'That doesn\'t fit every clue.','',true);
}
function right(){sfx(steps(BY[run.game])[viewing].final?'win':'good');solve()}
function miss(cost,text,after,redraw){
  run.wrong++;run.wrongBy=run.wrongBy||{};run.wrongBy[viewing]=(run.wrongBy[viewing]||0)+1;run.fine=(run.fine||0)+cost;markSeen();save();logRun();
  if(redraw)renderPlay();
  wrong(text+(cost?` That cost ${fmt(cost).replace(/^0/,'')}.`:'')+(after?' '+after:''));
}
function wrong(text){
  sfx('bad');const m=$('#msg');m.className='msg bad';m.textContent=text;
  const f=app.querySelector('.form');f.classList.remove('shake');void f.offsetWidth;f.classList.add('shake');
}
function solve(){
  const g=BY[run.game],S=steps(g);
  if(!run.solved.includes(viewing))run.solved.push(viewing);
  markSeen();
  run.lockAt=run.lockAt||{};if(run.lockAt[viewing]==null)run.lockAt[viewing]=Math.round(elapsed());
  if(viewing===S.length-1){run.end=Date.now();run.solvedAll=true;save();logRun();closeTable();go('end');return}
  run.idx=Math.max(run.idx,viewing+1);save();logRun();renderPlay();if(run.table)tellTable();
  const fd=app.querySelector('.found');if(fd)fd.scrollIntoView({behavior:'smooth',block:'center'});
}

/* ---------- shared by every play screen ---------- */
function toolsHtml(){return `<div class="tools"><button class="ghost ic" id="snd" aria-pressed="${prefs.sound}" title="Sound">${prefs.sound?'Sound on':'Sound off'}</button><button class="ghost ic" id="bt" aria-pressed="${prefs.big}" title="Bigger text for a TV">Big text</button><button class="ghost ic" id="fs">Full screen</button><button class="ghost" id="pause">Pause</button></div>`}
/* Nothing of the case stays on show, or a pause would be free thinking time. */
function renderPaused(g){
  app.innerHTML=`<div class="wrap paused"><div class="kick">${esc(g.short)}</div><h1>Paused</h1><p>The clock is stopped and the case is covered up.</p><button class="pri" id="resume2">Resume</button></div>`;
  $('#resume2').onclick=()=>{run.paused+=Date.now()-run.pauseAt;run.pauseAt=null;run.seen=Date.now();save();logRun();renderPlay();if(run.table)tellTable()};
  if(run.table)tellTable();
}
function bindTools(redraw){
  $('#pause').onclick=()=>{run.pauseAt=Date.now();save();logRun();redraw()};
  $('#snd').onclick=()=>{prefs.sound=!prefs.sound;savePrefs();redraw()};
  $('#bt').onclick=()=>{prefs.big=!prefs.big;savePrefs();document.body.classList.toggle('bigtext',prefs.big);redraw()};
  $('#fs').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch(e){toast('Full screen isn\'t allowed here. Open the page in its own tab and try again.')}};
  const nt=$('#notes');let nto;nt.oninput=()=>{clearTimeout(nto);nto=setTimeout(()=>{run.notes=nt.value.slice(0,5000);save()},400)};
}
function bindQuit(){sure($('#quit'),'Tap again to give up',()=>{run.end=Date.now();run.solvedAll=false;save();logRun();closeTable();go('end')})}
/* A two-tap button for anything that costs something. */
function sure(b,ask,fn){b.onclick=()=>{if(b.dataset.sure){fn();return}b.dataset.sure=1;const was=b.innerHTML;b.textContent=ask;setTimeout(()=>{if(b.isConnected){delete b.dataset.sure;b.innerHTML=was}},4000)}}

/* ---------- open cases: follow leads, or question suspects ---------- */
function finishOpen(right){markSeen();run.lucky=right&&!(BY[run.game].proof||[]).every(x=>run.path.includes(x));run.end=Date.now();run.solvedAll=right;run.failed=!right;sfx(right?'win':'bad');save();logRun();go('end')}
function renderOpen(g){
  if(run.pauseAt){renderPaused(g);return}
  const path=run.path, asking=g.type==='ask';
  let main,side;
  if(!asking){
    const lead=id=>g.leads.find(l=>l.id===id);
    main=`<div class="kick">Choose a lead · ${esc(g.place)}</div><h2>${esc(g.title)}</h2>
     <div class="leads">${g.leads.map(l=>`<button data-l="${l.id}" class="${path.includes(l.id)?'seen':''}" ${path.includes(l.id)?'data-seen':''}>${esc(l.title)}</button>`).join('')}</div>
     <div id="opened">${path.slice().reverse().map(id=>`<article class="lead" id="ld-${id}"><h3>${esc(lead(id).title)}</h3>${lead(id).body}</article>`).join('')||'<p class="small">Nothing opened yet.</p>'}</div>`;
    side=`<p class="tally"><b>${path.length}</b> of ${g.leads.length} leads opened<br><span class="small">A sharp detective needs ${g.par}.</span></p>
     <h3>Your accusation</h3><p class="small">One only. All three must be right, and backed by leads you have opened.</p>
     <form id="acc">${g.accuse.map(f=>`<label class="fld">${esc(f.label)}<select data-a="${f.id}"><option value="">Choose…</option>${f.options.map(o=>`<option value="${o[0]}" ${(run.pick||{})[f.id]===o[0]?'selected':''}>${esc(o[1])}</option>`).join('')}</select></label>`).join('')}
     <button type="button" class="pri" id="accuse">Make the accusation</button></form>`;
  }else{
    const left=g.budget-path.length, who=g.suspects.find(x=>x.id===run.sel)||g.suspects[0];
    const avail=x=>x.qs.filter(q=>!path.includes(q.id)&&(!q.after||path.includes(q.after)));
    const said=who.qs.filter(q=>path.includes(q.id)).sort((a,b)=>path.indexOf(a.id)-path.indexOf(b.id));
    main=`<div class="kick">Question them · ${esc(g.place)}</div><h2>${esc(g.title)}</h2>
     <div class="people">${g.suspects.map(x=>`<button data-p="${x.id}" aria-pressed="${x===who}"><b>${esc(x.name)}</b><span>${esc(x.role)}</span></button>`).join('')}</div>
     <p><b>${esc(who.name)}.</b> ${esc(who.about)}</p>
     ${said.map(q=>`<div class="qa"><p class="q">${esc(q.q)}</p><p>“${esc(q.a)}”</p><button class="ghost lie" data-q="${q.id}">This cannot be true</button></div>`).join('')}
     <div class="asks">${left>0?avail(who).map(q=>`<button class="ghost ask" data-q="${q.id}">${esc(q.q)}${q.after?' <span class="small">(new)</span>':''}</button>`).join('')||'<p class="small">Nothing more to ask, for now.</p>':'<p class="small">No questions left. Find the answer that cannot be true and mark it.</p>'}</div>`;
    side=`<p class="tally"><b>${left}</b> of ${g.budget} questions left</p><p class="small">When you know who is lying, tap “This cannot be true” under that answer. You get one accusation, so hear the proof first.</p>`;
  }
  app.innerHTML=`<div class="bar"><div class="wrap"><span class="nm">${esc(g.short)}${run.team?`<span class="small"> · ${esc(run.team)}</span>`:''}</span><span class="clock" id="clock">00:00</span>${toolsHtml()}</div></div>
  <div class="wrap play"><section class="puzzle">${main}</section>
   <aside class="side">${side}<details class="brf" ${asking?'open':''}><summary>Case briefing</summary><div>${g.intro}</div></details>
   <h3>Notes</h3><textarea id="notes" rows="5" placeholder="Shared working: times, names, doubts…">${esc(run.notes||'')}</textarea>
   <p><button class="ghost" id="quit">Abandon case</button></p></aside></div>`;
  bindTools(renderPlay);bindQuit();
  app.querySelectorAll('.leads button').forEach(b=>{const id=b.dataset.l;
    const open=()=>{path.push(id);markSeen();save();logRun();renderPlay();$('#ld-'+id).scrollIntoView({behavior:'smooth',block:'center'})};
    if(b.hasAttribute('data-seen'))b.onclick=()=>$('#ld-'+id).scrollIntoView({behavior:'smooth',block:'center'});else sure(b,'Open it? Tap again',open)});
  app.querySelectorAll('[data-a]').forEach(sel=>sel.onchange=()=>{run.pick=run.pick||{};run.pick[sel.dataset.a]=sel.value;save()});
  const ac=$('#accuse');if(ac)sure(ac,'Sure? Tap again',()=>{const pick=run.pick||{};if(g.accuse.some(f=>!pick[f.id])){toast('Answer all three first.');renderPlay();return}finishOpen(g.accuse.every(f=>pick[f.id]===f.answer))});
  app.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{run.sel=b.dataset.p;save();renderPlay()});
  app.querySelectorAll('.ask').forEach(b=>b.onclick=()=>{const before=path.length;if(before>=g.budget)return;const id=b.dataset.q;path.push(id);markSeen();
    const unlocked=g.suspects.filter(x=>x.qs.some(q=>q.after===id)).map(x=>x.name);save();logRun();renderPlay();if(unlocked.length)toast('A new question for '+unlocked.join(' and ')+'.')});
  app.querySelectorAll('.lie').forEach(b=>sure(b,'Accuse them of this lie? Tap again',()=>finishOpen(b.dataset.q===g.lie)));
  const clk=()=>{const c=$('#clock');if(!c)return;c.textContent=fmt(elapsed())};clk();tick=setInterval(clk,500);
}

/* ---------- split clues: one table, a private notebook on each phone ----------
   api/table.py deals the notebooks and sends each phone only its own, only as far as the
   big screen has got. This page never holds the clues at all. */
async function tableCall(action,extra){
  const res=await fetch('/api/table',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.assign({action},extra))});
  const body=await res.json().catch(()=>({}));
  if(!res.ok)throw new Error(body.error||'offline');
  return body;
}
/* 'The waiter', 'The student' -> 'The waiter and the student' */
const listOf=a=>a.map((x,i)=>i?x.replace(/^The /,'the '):x).join(', ').replace(/, ([^,]*)$/,' and $1');
let seated={started:false,players:[]}, tableUp=true, nextTable=null; // the table on a briefing page, before a game owns it
const myTable=()=>view==='play'&&run&&run.table||nextTable;
const joinUrl=code=>location.origin+location.pathname+'#join-'+code;
/* Reports where the game is and gets back who is seated. */
async function tellTable(){
  const t=myTable();if(!t)return;
  const playing=run&&run.table===t;
  try{const got=await tableCall('host',{code:t.code,host:t.host,stage:playing?run.idx+1:1,paused:!!(playing&&run.pauseAt),over:false});if(myTable()===t){seated=got;tableUp=true}}
  catch(e){if(myTable()===t){tableUp=false;if(e.message==='unknown'&&!playing){nextTable=null;ls.del('mr-table');openTable();return}}}
  drawTable();
}
function closeTable(){const t=run&&run.table;if(t)tableCall('host',{code:t.code,host:t.host,stage:4,paused:false,over:true}).catch(()=>{})}
async function openTable(){
  seated={started:false,players:[]};nextTable=nextTable||ls.get('mr-table');drawTable();
  if(!nextTable){
    const host=newId();
    try{nextTable={code:(await tableCall('new',{host})).code,host};ls.set('mr-table',nextTable);tableUp=true}
    catch(e){tableUp=false;drawTable();return}
  }
  tellTable();
}
let drawn='';
function drawTable(){
  const el=$('#seats');if(!el)return;
  const t=myTable(),begun=view==='play',list=seated.players,start=begun?null:$('#start');
  if(start)start.disabled=!t||!tableUp||list.length<2;
  const html=!t?(tableUp?'<b>Setting the table…</b>':'<b>No connection</b><span>The Night Train deals its clues over the internet, and it could not be reached.</span><button class="ghost" id="retry">Try again</button>')
   :`<b>${begun?'Who has which clues':'Your game is ready. Scan to join'}</b>
   <div class="join"><div class="qr">${qrSvg(joinUrl(t.code),'QR code for players to join')}</div>
   <div><span class="small">Or go to ${esc(location.host+location.pathname.replace(/\.html$/,''))}, tap “Join a game” and type</span><div class="code">${t.code}</div></div></div>
   ${list.length?`<ul class="in">${list.map(p=>`<li>${p.name?`<b>${esc(p.name)}</b>`:'<b class="empty-seat">Empty seat: scan to take it</b>'}${p.holds.length?`<span class="small">${esc(listOf(p.holds))}</span>`:''}<span class="seatdo">${p.name?`<button class="linkish small" data-drop="${p.seat}">${begun?'Changing phone':'Remove'}</button>`:''}${begun&&list.some(x=>x.name&&x!==p)?`<button class="linkish small" data-leave="${p.seat}">${p.name?'Left the game':'Share out these clues'}</button>`:''}</span></li>`).join('')}</ul>`:'<span>Nobody has joined yet.</span>'}
   ${begun&&list.length===1?'<span class="small">Only one player is left, so that phone now has every clue.</span>':''}
   ${begun?'':`<span class="small">${list.length<2?'You need 2 to 5 players.':count(list.length,'player')+' in. Start when everyone is here: nobody new can join after that.'} More than five? Share a phone.</span>`}
   ${tableUp?'':'<span class="small warn">Connection lost. Trying again…</span>'}`;
  if(html===drawn&&el.firstChild)return; // leave a half-tapped button alone
  drawn=html;el.innerHTML=html;
  const rt=$('#retry');if(rt)rt.onclick=()=>{tableUp=true;openTable()};
  el.querySelectorAll('[data-drop]').forEach(b=>sure(b,'Sure? Tap again',async()=>{try{seated=await tableCall('drop',{code:t.code,host:t.host,seat:b.dataset.drop})}catch(e){toast('Could not do that just now. Try again.')}drawTable()}));
  el.querySelectorAll('[data-leave]').forEach(b=>sure(b,'Pass on their clues? Tap again',()=>leaveTable(t,b.dataset.leave)));
}
/* Someone has gone home: whoever is left gets their clues. One at a time, so none are lost. */
let leaving=false;
async function leaveTable(t,seat){
  if(leaving)return;leaving=true;
  const had={};seated.players.forEach(p=>had[p.seat]=p.holds.length);
  try{seated=await tableCall('leave',{code:t.code,host:t.host,seat});const to=seated.players.filter(p=>p.name&&p.holds.length>had[p.seat]).map(p=>p.name);if(to.length)toast('Those clues are now on '+listOf(to)+(to.length>1?"'s phones.":"'s phone."))}
  catch(e){toast('Could not do that just now. Try again.')}
  leaving=false;drawTable();
}
setInterval(()=>{if(!document.hidden&&$('#seats')&&myTable())tellTable()},3000);

/* The phone side. */
let phone=null, phoneTimer=null, holding=null, passed=[]; // passed: clues that came from someone who left
function renderJoin(){
  const g=GAMES.find(x=>x.type==='split'), code=(location.hash.match(/^#join-([A-Za-z0-9]{4})$/)||[])[1];
  document.documentElement.style.setProperty('--acc',g.accent);document.documentElement.style.setProperty('--sup',g.support);
  $('.top').hidden=true;
  const page=body=>{app.innerHTML=`<div class="wrap notebook"><div class="kick">${esc(g.title)}</div>${body}</div>`};
  if(!code){
    page(`<h1>Join a game</h1><form id="cf"><label class="fld">Game code<input type="text" id="gc" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="4 letters or numbers"></label><button class="pri">Next</button></form><div class="msg bad" id="msg"></div><p><a href="whodunnit.html">Back to the cases</a></p>`);
    $('#cf').onsubmit=e=>{e.preventDefault();const c=norm($('#gc').value);if(c.length===4)location.hash='join-'+c;else $('#msg').textContent='The code is 4 letters or numbers. It is next to the QR code.'};
    return;
  }
  const me={code:code.toUpperCase(),browser:browserId()};
  const WHY={unknown:'That code isn\'t in use. Check the big screen.',started:'This game has already started and every seat is taken. Changing phones? Tap “Changing phone” next to your name on the big screen, then try again.',full:'All five seats are taken. Share a phone with someone.',over:'That game is over.'};
  const ask=msg=>{phone=null;holding=null;passed=[];
    page(`<h1>Join the game</h1><form id="jf"><label class="fld">Your name<input type="text" id="jn" maxlength="20" autocomplete="given-name" value="${esc(ls.get('mr-name')||'')}"></label><button class="pri">Join</button></form><div class="msg bad" id="msg">${esc(msg||'')}</div><p class="small">Code ${esc(me.code)}. Your name shows on the big screen, and is wiped within a day unless your team signs the logbook.</p><p><a href="#join">Use a different code</a></p>`);
    $('#jf').onsubmit=async e=>{e.preventDefault();const name=$('#jn').value.trim(),b=app.querySelector('.pri');if(!name){$('#msg').textContent='Type your name first.';return}
      ls.set('mr-name',name);b.disabled=true;
      try{show(await tableCall('join',Object.assign({name},me)))}catch(err){$('#msg').textContent=WHY[err.message]||'Could not reach the game. Try again.';b.disabled=false}};
  };
  const show=v=>{
    const was=phone,now=JSON.stringify(v);if(was===now)return;phone=now;
    const top=`<h1>${esc(v.name)}'s notebook</h1>`;
    if(v.over){page(`<h1>That's the end</h1><p>Look at the big screen, ${esc(v.name)}.</p><p><a href="whodunnit.html">See all the cases</a></p>`);return}
    if(!v.started){page(`<h1>You're in, ${esc(v.name)}</h1><p>Keep this page open. Your clues appear here when the game starts on the big screen.</p>`);return}
    if(v.paused){page(top+'<p>The game is paused.</p>');return}
    const mine=v.notebooks.map(b=>b.who),fresh=holding?mine.filter(w=>!holding.includes(w)):[];holding=mine;passed=passed.concat(fresh);
    const n=v.notebooks[0].notes.length,names=g.puzzles.map((p,i)=>'Lock '+(i+1)+': '+p.title).concat('Final question');
    page(top+`<p class="small">Only you have these. Say them in your own words, and don't show your screen.</p>${passed.length?`<p class="passed">Someone left the game, so their clues are now yours. You also have ${esc(listOf(passed).replace(/^The /,'the '))}.</p>`:''}
     <section class="now"><h2>${esc(names[n-1])}</h2>${v.notebooks.map(b=>`<div class="clue"><div class="kick">${esc(b.who)}</div><div>${b.notes[n-1]}</div></div>`).join('')}</section>
     ${n>1?`<h3>Earlier clues</h3>${names.slice(0,n-1).map((t,i)=>`<details><summary>${esc(t)}</summary>${v.notebooks.map(b=>`<div><b>${esc(b.who)}.</b> ${b.notes[i]}</div>`).join('')}</details>`).join('')}`:''}
     ${n<names.length?'<p class="small">The next clue appears here when your team opens this lock.</p>':''}`);
    if(was){window.scrollTo(0,0);if(fresh.length)toast('You have more clues.');else if(n>1&&!JSON.parse(was).paused)toast('New clue.')}
  };
  const look=async first=>{
    try{const v=await tableCall('look',me);if(v.gone){if(phone||first)ask(phone?'You were taken out of this game on the big screen.':'')}else show(v)}
    catch(e){if(e.message==='unknown'){if(phone||first)ask(WHY.unknown)}else if(first){ask('');$('#msg').textContent='Could not reach the game. Trying again…'}}
  };
  page('<h1>Joining…</h1>');look(true);
  clearInterval(phoneTimer);phoneTimer=setInterval(()=>{if(!document.hidden&&phone&&!JSON.parse(phone).over)look()},4000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&phone)look()});
}

/* ---------- widgets ---------- */
function mountWidgets(root){
  root.querySelectorAll('[data-w]').forEach(el=>{const w=el.dataset.w;
    if(w==='grille')grille(el); else if(w==='morse')morse(el); else if(w==='jugs')jugs(el); else if(w==='trails')trails(el); else if(w==='copy')copyBtn(el);});
}
const kept=()=>{run.wid=run.wid||{};return run.wid};
function grille(el){
  const G=['COHTPH','ELTDOE','BAETAD','DOCFIN','DSFMRR','ECNEOL'], H=[[0,3],[0,5],[1,0],[1,3],[2,2],[2,4],[2,5],[4,0],[4,4]];
  let [on,r]=kept().grille||[false,0];
  const holes=()=>{let h=H.map(x=>x.slice());for(let k=0;k<r;k++)h=h.map(([a,b])=>[b,5-a]);return new Set(h.map(([a,b])=>a*6+b))};
  const draw=()=>{kept().grille=[on,r];save();const hs=holes();el.innerHTML=`<div class="grille"><div class="gg ${on?'on':''}">${G.join('').split('').map((c,i)=>`<i class="${hs.has(i)?'h':''}">${c}</i>`).join('')}</div>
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
  const cap=[8,5,3];const lock=viewing;let {v,moves}=kept().jugs||{v:[8,0,0],moves:0},sel=null;
  const draw=()=>{kept().jugs={v,moves};save();el.innerHTML=`<div class="jugs">${cap.map((c,i)=>`<button class="jug ${sel===i?'sel':''}" data-i="${i}" aria-label="Jar of ${c}, holding ${v[i]}"><span class="lbl">${v[i]} / ${c}</span><span class="v" style="height:${c*20}px"><span class="f" style="height:${v[i]/c*100}%"></span></span><span class="small">${c}-measure jar</span></button>`).join('')}</div>
   <p class="small">${sel===null?'Tap a jar to pour from, then a jar to pour into.':'Now tap the jar to pour into.'} Pours: ${moves}</p><button class="ghost" id="jr">Pour it all back</button>`;
   el.querySelectorAll('.jug').forEach(b=>b.onclick=()=>{const i=+b.dataset.i;
     if(sel===null){if(v[i]>0)sel=i}else if(sel===i){sel=null}else{const amt=Math.min(v[sel],cap[i]-v[i]);if(amt>0){v[sel]-=amt;v[i]+=amt;moves++}sel=null}
     draw(); if(v[0]===4&&v[1]===4){el.querySelectorAll('.jug').forEach(x=>x.disabled=true);setTimeout(()=>{if(view==='play'&&viewing===lock&&!run.end&&!run.solved.includes(lock))right()},700)}});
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
let saving=false, saveMsg='';
function renderEnd(){
  if(!run||!run.end){go('home');return}
  const g=BY[run.game],tot=elapsed()+penalty(),win=run.solvedAll&&tot<=lim();
  document.documentElement.style.setProperty('--acc',g.accent);
  const open=isOpen(g),counts=win&&!run.replay&&run.mode!=='new',sealed=!run.solvedAll&&!run.peek,steps_=open?0:steps(g).length;
  const head=run.solvedAll?(run.lucky?'Right, but unproven':open||win?'Case closed':'Solved, in overtime'):run.failed?'The wrong answer':'The case went cold';
  const [rk,rkd]=rank(run.solvedAll,tot,run.hints,run.reveals), best=bestFor(g.id), rec=counts&&(!best||tot<best.seconds);
  app.innerHTML=`<div class="wrap end"><div><div class="kick">${esc(g.title)}${run.team?' · '+esc(run.team):''}</div><h1>${head}</h1>
   <div class="rank"><span class="small">Your rank</span><b>${rk}</b><span>${rkd}</span></div>
   ${run.replay&&run.solvedAll?'<p class="small">A replay, so it doesn\'t set a record.</p>':''}${run.lucky&&open&&g.leads?`<p>You never opened: <b>${g.proof.filter(x=>!run.path.includes(x)).map(x=>esc(g.leads.find(l=>l.id===x).title)).join('</b>, <b>')}</b>.</p>`:''}
   ${!open&&counts?(rec?`<p class="rec">${best?'New record! The old one was '+fmt(best.seconds)+'.':'First solve of this case. That\'s the record to beat.'}</p>`:`<p class="small">Record for this case: ${fmt(best.seconds)} by ${esc(best.team)}.</p>`):''}
   <div class="stats"><div><b>${fmt(tot)}</b>total time</div>${open?`<div><b>${run.path.length}/${g.type==='ask'?g.budget:g.leads.length}</b>${unit(g)}s</div>`:`<div><b>${run.hints}</b>hints</div><div><b>${run.reveals}</b>solutions shown</div><div><b>${run.solved.length}/${steps_}</b>locks</div><div><b>${run.wrong}</b>wrong guesses</div>`}</div>
   ${run.solvedAll?`<div class="story">${g.ending}</div>`:sealed?`<p>The answer is still sealed. Leave it that way and you can come back for another try.</p><p><button class="ghost" id="peek">Show me the answer</button></p>`:open?`<p>${esc(g.solution)}</p>`:`<p>${esc(g.finale.solution)}</p>`}</div>
   <aside class="save" id="save"></aside></div>`;
  const pk=$('#peek');if(pk)sure(pk,'Spoil it? Tap again',()=>{run.peek=true;markSeen();save();renderEnd()});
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
   <p class="small">The logbook is shared. Anyone who visits this page can see these names and your result.</p>
   <button class="pri" id="sv">Save to the logbook</button><div class="status" id="st"></div>
   <button class="ghost" id="skip">Skip the logbook</button>`;
  $('#skip').onclick=()=>{run=null;ls.del('mr-run-v1');go('home')};
  $('#sv').onclick=doSave;
}
async function doSave(){
  if(saving)return;saving=true;$('#sv').disabled=true;$('#skip').disabled=true;$('#st').textContent='Saving…';
  const g=BY[run.game],tot=elapsed()+penalty();
  const rec={id:run.pid||newId(),pending:true,game:g.id,title:g.title,date:today(),finishedAt:run.end,team:$('#team').value.trim().slice(0,60)||'Unnamed team',players:$('#who').value.trim().slice(0,300),
    seconds:Math.round(tot),rank:rank(run.solvedAll,tot,run.hints,run.reveals)[0],hints:run.hints,reveals:run.reveals,locks:run.solved.length,used:isOpen(g)?run.path.length:null,solved:!!run.solvedAll,inTime:!!run.solvedAll&&!run.lucky&&(isOpen(g)||tot<=lim()),replay:!!run.replay,mode:run.mode||'pro',detail:lockDetail()};
  // Keep a copy here first, so a dropped connection loses nothing.
  dropLocal(rec.id);localPlays.unshift(rec);ls.set('mr-plays-local',localPlays);
  run.saved=true;save();
  try{await share(rec);saveMsg='Saved. It now shows in the logbook on every screen.'}
  catch(e){
    // Some TV and private-window browsers refuse to keep anything. Say so rather than claim it saved.
    const kept=(ls.get('mr-plays-local')||[]).some(p=>p.id===rec.id);
    saveMsg=kept?'The shared logbook could not be reached. It is saved on this device and will be sent the next time this page opens.':'The shared logbook could not be reached, and this browser would not keep a copy, so this entry may be lost.';
  }
  saving=false;updateSaveUI();
}

/* ---------- logbook ---------- */
function renderLog(){
  const pl=allPlays();
  document.documentElement.style.setProperty('--acc','#d9483b');
  const solvedN=pl.filter(p=>p.solved).length, best=pl.filter(p=>p.inTime&&!p.replay&&p.mode!=='new'&&p.used==null).sort((a,b)=>a.seconds-b.seconds)[0];
  app.innerHTML=`<div class="wrap log"><h1>Logbook</h1><p class="small">${logState==='ok'?'Everyone who has signed it, on any screen.':logState==='off'?'The shared logbook could not be reached. Showing only what is on this device.':'Loading…'}</p>
   ${pl.length?`<div class="stats"><div><b>${pl.length}</b>games played</div><div><b>${solvedN}</b>cases solved</div>${best?`<div><b>${fmt(best.seconds)}</b>best time (${esc(BY[best.game]?.short||best.title)})</div>`:''}</div>`:''}
   ${pl.length?`<div class="entries">${pl.map(p=>{const g=BY[p.game]||{accent:'#888',short:p.title};
     return `<article class="entry" style="--c:${g.accent}"><div class="in">
     <div class="small">${esc(nice(p.date))}</div><h3>${esc(g.short)}</h3>
     ${p.mode==='new'||p.replay?`<div class="small">${[p.mode==='new'&&'Newcomer mode',p.replay&&'Replay'].filter(Boolean).join(' · ')}</div>`:''}<div class="res ${p.inTime?'win':''}">${p.solved?(p.inTime?'Solved':p.used!=null?'Solved without proof':'Solved in overtime'):'Unsolved'} · ${fmt(p.seconds)} · ${p.used!=null?count(Number(p.used)||0,unit(g)):`${Number(p.hints)||0} hints`}</div>${p.rank?`<div class="small">${esc(p.rank)}</div>`:''}${Array.isArray(p.detail)&&p.detail.some(d=>d&&d.s!=null)?`<div class="lk" aria-label="Time per lock">${p.detail.map((d,i)=>{const sec=Number(d&&d.s)||0;return `<span title="Lock ${i<p.detail.length-1?i+1:'final'}: ${fmt(sec)}, ${Number(d&&d.h)||0} hints"><i style="height:${Math.max(2,Math.min(44,sec/900*44))}px"></i><b>${i<p.detail.length-1?i+1:'★'}</b><small>${Math.round(sec/60)}m${Number(d&&d.h)?' · '+Number(d.h)+'h':''}</small></span>`}).join('')}</div>`:''}
     <div class="who"><b>${esc(p.team)}</b>${p.players?' · '+esc(p.players):''}</div>
     ${isShared(p.id)?'':'<div class="small">Only on this device</div>'}
     ${!isShared(p.id)||mineIds().includes(p.id)?`<button class="ghost del" data-id="${esc(p.id)}">Delete</button>`:''}</div></article>`}).join('')}</div>`
   :`<div class="empty">No games yet. Finish a case and sign the logbook, and it will appear here with the date and your result.</div>`}</div>`;
  app.querySelectorAll('.del').forEach(b=>sure(b,'Tap again to delete',async()=>{
    const id=b.dataset.id;
    if(isShared(id)){try{await postLogbook({action:'delete',id,browser:browserId()});shared=shared.filter(p=>p.id!==id)}catch(e){toast('Could not delete just now. Try again in a moment.');return}}
    dropLocal(id);renderLog();
  }));
}

addEventListener('hashchange',e=>{if([e.oldURL,e.newURL].some(u=>/#join(-|$)/.test(u)))location.reload()});
if(location.hash.startsWith('#join')){run=null;view='join';renderJoin()} // a player's phone: notebooks only, never touches a game
else{
  noticeAway();
  if(run)logRun(); // picks up a resumed game, or a result that failed to send
  if(run&&!run.end){viewing=run.idx;go('play')} else if(run&&run.end&&!run.saved){go('end')} else go('home');
  if(view!=='home')loadLogbook(); // records to beat, on screens that don't ask for them
}
}
