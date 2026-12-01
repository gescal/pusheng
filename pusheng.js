/* 譜聲 簡譜播放器 — asheng.fyi/pusheng/（2026-10-09）
   簡譜文字 → 譜面＋播放。歌曲只存在訪客自己的瀏覽器（localStorage），不上傳任何資料。 */
(function(){
'use strict';
const root=document.getElementById('ps-app'); if(!root) return;
const KEYS=['C','D♭','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
const SC=[0,2,4,5,7,9,11];
// 調名照歌本寫法：C調、♭E調、♯F調
const keyName=k=>{const n=KEYS[(k%12+12)%12]; return (n.length>1?n[1]+n[0]:n)+'調'};
const META=/^\s*(標題|曲名|調號|調|拍號|拍|作者|詞曲|作詞|作詩|作曲|詞|詩|曲|速度|title|key|meter|author|lyricist|composer|tempo)\s*[:：]\s*(.*)$/i;
const META_KEY={'標題':'title','曲名':'title','title':'title','調號':'key','調':'key','key':'key','拍號':'meter','拍':'meter','meter':'meter','作者':'author','詞曲':'author','author':'author','作詞':'lyricist','詞':'lyricist','作詩':'poet','詩':'poet','poet':'poet','lyricist':'lyricist','作曲':'composer','曲':'composer','composer':'composer','速度':'tempo','tempo':'tempo'};
const SAMPLES=[
 {id:'sample-wanfeng',sample:true,src:`標題: 晚風練習
調: C
拍號: 4/4
作詞: 阿生
作曲: 阿生
速度: 72
5,晚 (1_風 2_) 3吹 5過 | 6窗 5前 - - | 0 (1'_慢 6_) (5_慢 3_) 2走 | 3.回 2_ 1家~ - |
1 - 0 5,_遠 6,_方 | 1的 (3_燈 2_) 1火 - | (2_亮 3_) 5了 (2_一 3_) 2整 | 1夜 - - 0 ||`},
];

/* ---------- 解析與輸出 ---------- */
function parseKey(s){
  s=String(s||'C').replace(/^1\s*=\s*/,'').replace(/調$/,'').trim();
  const m=s.match(/^([#♯b♭降升]?)([A-Ga-g])([#♯b♭]?)/); if(!m) return 0;
  let k={C:0,D:2,E:4,F:5,G:7,A:9,B:11}[m[2].toUpperCase()];
  const a=m[1]+m[3]; if(/[#♯升]/.test(a)) k++; if(/[b♭降]/.test(a)) k--;
  return (k+12)%12;
}
function parseTok(t){
  if(/^[-—–]+$/.test(t)) return [...t].map(()=>({k:'dash'}));
  let i=0,ss=0,ac=0; while(t[i]==='('||t[i]==='（'){ss++;i++}
  if(t[i]==='#'||t[i]==='♯'){ac=1;i++} else if(t[i]==='b'||t[i]==='♭'){ac=-1;i++}
  const d=t[i]; if(!d||!/[0-7]/.test(d)) return null; i++;
  const ev={k:'note',d:+d,ac:d==='0'?0:ac,o:0,u:0,dot:false,tie:false,ss,se:0,ly:''};
  while(i<t.length && ",'’_.~)）".includes(t[i])){const c=t[i];
    if(c===',')ev.o--; else if(c==="'"||c==='’')ev.o++; else if(c==='_')ev.u++; else if(c==='.')ev.dot=true; else if(c==='~')ev.tie=true; else ev.se++; i++}
  let ly=t.slice(i); while(ly && /[~)）]$/.test(ly)){const c=ly.slice(-1); if(c==='~')ev.tie=true; else ev.se++; ly=ly.slice(0,-1)}
  ev.ly=ly; ev.u=Math.min(ev.u,3); ev.o=Math.max(-2,Math.min(2,ev.o)); if(ev.d===0)ev.o=0;
  return [ev];
}
function parseSong(src){
  const meta={title:'',key:'C',meter:'4/4',author:'',poet:'',lyricist:'',composer:'',tempo:80}; const body=[];
  for(const line of String(src).split(/\r?\n/)){
    const m=line.match(META);
    if(m){const k=META_KEY[m[1].toLowerCase()],v=m[2].trim();
      if(k==='key') meta.key=v||'C';
      else if(k==='meter') meta.meter=/^\d+\s*\/\s*\d+$/.test(v)?v.replace(/\s/g,''):'4/4';
      else if(k==='tempo') meta.tempo=Math.min(240,Math.max(30,parseInt(v)||80));
      else meta[k]=v;
    } else body.push(line);
  }
  const measures=[],errors=[];
  for(const part of body.join(' ').split('|')){
    const evs=[]; for(const t of part.trim().split(/\s+/).filter(Boolean)){const r=parseTok(t); if(r)evs.push(...r); else errors.push(t)}
    if(evs.length) measures.push(evs);
  }
  return {meta,measures,errors};
}
function tokStr(ev){
  if(ev.k==='dash') return '-';
  return '('.repeat(ev.ss)+(ev.ac>0?'#':ev.ac<0?'b':'')+ev.d+(ev.o>0?"'".repeat(ev.o):','.repeat(-ev.o))+'_'.repeat(ev.u)+(ev.dot?'.':'')+ev.ly+(ev.tie?'~':'')+')'.repeat(ev.se);
}
function serialize(model){
  const m=model.meta;
  const head=`標題: ${m.title}\n調: ${m.key}\n拍號: ${m.meter}\n`+(m.poet?`作詩: ${m.poet}\n`:'')+(m.lyricist?`作詞: ${m.lyricist}\n`:'')+(m.composer?`作曲: ${m.composer}\n`:'')+(m.author||!(m.poet||m.lyricist||m.composer)?`作者: ${m.author||''}\n`:'')+`速度: ${m.tempo}\n`;
  const lines=[]; for(let i=0;i<model.measures.length;i+=4){
    const chunk=model.measures.slice(i,i+4).map(ms=>ms.map(tokStr).join(' '));
    lines.push(chunk.join(' | ')+(i+4>=model.measures.length?' ||':' |'));
  }
  return head+lines.join('\n');
}
const dur=ev=>ev.k==='dash'?1:(1/2**ev.u)*(ev.dot?1.5:1);
function meterLen(){const [a,b]=(S.model.meta.meter||'4/4').split('/').map(Number); return (a||4)*4/(b||4)}
// 1 的位置：C～G 調放在中央 C 那一組，A♭～B 調往下一組，讓常見歌曲大多落在中音區
function baseFor(k){return k<=7?60+k:48+k}
function keyBase(){return baseFor(parseKey(S.model.meta.key))}

/* ---------- 狀態 ---------- */
const S={hist:[],fut:[],lastKind:null,lastAt:0,song:null,model:null,bpm:80,tr:0,loop:'off',range:null,click:false,mix:null,sel:null,playing:false,pausedAt:null,songs:[],tl:[],audio:[],mStart:[0],total:0};
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const newId=()=>'song-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
function lsGet(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}}
function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}

/* ---------- 儲存（只在這個瀏覽器） ---------- */
let saveTimer=null;
function scheduleSave(){
  if(S.song.sample){
    S.song={...S.song,id:newId(),sample:false};
  }
  S.draftPending=true; renderSaveState();
  clearTimeout(saveTimer); saveTimer=setTimeout(doSave,700);
}
function flushSave(){if(saveTimer){clearTimeout(saveTimer);doSave()}}
window.addEventListener('pagehide',flushSave);
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushSave()});
function doSave(){
  saveTimer=null;
  const m=S.model.meta;
  Object.assign(S.song,{title:m.title,key:m.key,meter:m.meter,measures:S.model.measures.length,updatedAt:Date.now()});
  const i=S.songs.findIndex(s=>s.id===S.song.id); const copy={...S.song};
  if(i>=0)S.songs[i]=copy; else S.songs.unshift(copy);
  const ok=lsSet('pusheng.songs',S.songs); lsSet('pusheng.last',S.song.id);
  S.draftPending=false; S.draftFail=!ok; S.draftAt=Date.now(); renderSaveState();
  renderLib();
}

/* ---------- 歌曲 ---------- */
function loadSong(song){
  flushSave();
  stop(); if(typeof cancelCountdown==='function')cancelCountdown(); S.pausedAt=null;
  S.song={...song}; S.model=parseSong(song.src); S.hist=[]; S.fut=[]; S.lastKind=null; if(S.fileSong!==song.id){S.localDirty=false}
  if(!S.model.meta.title)S.model.meta.title=song.title||'未命名歌曲';
  S.bpm=S.model.meta.tempo; S.tr=0; S.range=null; if(S.loop==='range')S.loop='off';
  S.draftPending=false; S.draftFail=false; S.draftAt=null; S.flash=null; if(S.fileSong!==song.id){S.fileName=null; S.fileAt=null; S.fileKind=null} renderSaveState();
  if(!song.sample) lsSet('pusheng.last',song.id);
  if(S.connect) setConnect(false);
  closeSheet(); renderAll(); updateUndo(); $('ps-src').value=S.song.src;
}
function commit(kind){
  if(S.playing)stop();
  const prev=S.song.src, next=serialize(S.model), now=Date.now();
  if(prev!==next){
    const merge=kind&&kind===S.lastKind&&now-S.lastAt<1500;  // 連續打歌詞算同一步
    if(!merge){S.hist.push(prev); if(S.hist.length>100)S.hist.shift()}
    S.fut=[]; S.lastKind=kind||null; S.lastAt=now;
  }
  S.song.src=next; if(prev!==next){S.localDirty=true; updateSaveBtn()}
  if($('ps-src').value===prev)$('ps-src').value=next;
  scheduleSave(); renderHeader(); renderScore(); updateUndo();
}
function updateUndo(){$('ps-undo').disabled=S.locked||!S.hist.length; $('ps-redo').disabled=S.locked||!S.fut.length}
function restoreSrc(src){
  if(S.playing)stop();
  const prev=S.song.src,oldTempo=S.model.meta.tempo;
  S.model=parseSong(src); if(!S.model.meta.title)S.model.meta.title='未命名歌曲';
  S.song.src=src; S.lastKind=null; closeSheet();
  if($('ps-src').value===prev)$('ps-src').value=src;
  if(S.model.meta.tempo!==oldTempo)S.bpm=S.model.meta.tempo;
  S.localDirty=true;updateSaveBtn();updateTransport();
  scheduleSave(); renderHeader(); renderScore(); updateUndo();
}
function undo(){if(S.locked){nudgeLock();return} if(!S.hist.length)return; S.fut.push(S.song.src); restoreSrc(S.hist.pop())}
function redo(){if(S.locked){nudgeLock();return} if(!S.fut.length)return; S.hist.push(S.song.src); restoreSrc(S.fut.pop())}
function renderAll(){renderHeader();renderScore();renderLib();updateTransport()}
function creditLines(m){ // 同一個人的角色合在一起：例如「王小明 詩／曲」
  const out=[], idx={};
  for(const [f,r] of [['poet','詩'],['lyricist','詞'],['composer','曲']]){
    const n=(m[f]||'').trim(); if(!n) continue;
    if(n in idx) out[idx[n]][1]+=r; else {idx[n]=out.length; out.push([n,r])}
  }
  if(!out.length&&(m.author||'').trim()) out.push([m.author.trim(),'']);
  return out;
}
function renderHeader(){
  const m=S.model.meta, cr=creditLines(m);
  $('ps-now').textContent=m.title||'未命名歌曲';
  $('ps-shead').innerHTML=`<div class="ps-sh-l"><span>${keyName(parseKey(m.key))}</span><span>${esc(m.meter)}</span></div>`
    +`<h2 class="ps-sh-c">${esc(m.title||'未命名歌曲')}</h2>`
    +`<div class="ps-sh-r">${cr.length?cr.map(([n,r])=>`<span><b>${esc(n)}</b>${r.length>1?`<i class="stack">${[...r].map(c=>`<span>${c}</span>`).join('')}</i>`:r?`<i>${r}</i>`:''}</span>`).join(''):'<span class="ps-sh-empty">點這裡填詞曲</span>'}</div>`;
  $('ps-shead').setAttribute('aria-label','歌曲資訊：'+(m.title||'未命名歌曲')+'，點一下修改');
}

/* ---------- 譜面 ---------- */
function renderScore(){
  build();
  const staff=$('ps-staff'), ml=meterLen(), M=S.model.measures, bad=[];
  let html='';
  M.forEach((m,mi)=>{
    let pos=0; const items=m.map((ev,ei)=>{const d=dur(ev);const it={ev,ei,d,beat:Math.floor(pos+1e-6)};pos+=d;return it});
    const isBad=Math.abs(pos-ml)>1e-6 && !(mi===0&&pos<ml) && !(mi===M.length-1&&pos<ml);
    if(isBad) bad.push([mi,pos]);
    const inLoop=S.loop==='range'&&S.range&&mi>=S.range.from&&mi<=S.range.to;
    html+=`<div class="ps-measure${mi===M.length-1?' end':''}${isBad?' bad':''}${inLoop?' loop':''}"><span class="ps-mnum">${mi+1}</span>`;
    let i=0; while(i<items.length){
      const b=items[i].beat; html+='<div class="ps-beat">';
      while(i<items.length&&items[i].beat===b){
        const it=items[i], ev=it.ev, nx=items[i+1], pv=items[i-1];
        const w=Math.max(1.35,it.d*2.1)/2.1;
        html+=`<button type="button" class="ps-n" data-id="${mi}-${it.ei}" style="--w:calc(var(--ps-beat)*${w.toFixed(3)})">`;
        if(ev.k==='dash'){html+='<span class="hi"></span><span class="dg"><span class="bar"></span></span><span class="ul"></span><span class="lo"></span><span class="ly"></span>'}
        else{
          const hi=ev.o>0?'<span class="dot"></span>'.repeat(ev.o):'', lo=ev.o<0?'<span class="dot"></span>'.repeat(-ev.o):'';
          let ul=''; for(let L=1;L<=ev.u;L++){
            const jr=nx&&nx.ev.k==='note'&&nx.beat===b&&nx.ev.u>=L, jl=pv&&pv.ev.k==='note'&&pv.beat===b&&pv.ev.u>=L;
            ul+=`<i class="${jr?'jr ':''}${jl?'jl':''}" style="top:${(.06+(L-1)*.22).toFixed(2)}em"></i>`}
          html+=`<span class="hi">${hi}</span><span class="dg">${ev.ac?`<span class="acc">${ev.ac>0?'♯':'♭'}</span>`:''}${ev.d}${ev.dot?'<span class="aug"></span>':''}</span><span class="ul">${ul}</span><span class="lo">${lo}</span><span class="ly">${esc(ev.ly)}</span>`;
        }
        html+='</button>'; i++;
      }
      html+='</div>';
    }
    html+='</div>';
  });
  if(!M.length) html='<p class="ps-empty">這首歌還沒有音符。到「編輯」輸入簡譜就會出現在這裡。</p>';
  staff.innerHTML=html+'<svg class="ps-arcs" id="ps-arcs" aria-hidden="true"></svg>';
  if(S.sel){const c=staff.querySelector(`[data-id="${S.sel}"]`); if(c)c.classList.add('sel')}
  if(S.connect) markPick();
  let notes='';
  if(bad.length) notes+=`<div class="ps-note warn">有 ${bad.length} 個小節拍數不對：${bad.slice(0,8).map(([mi,t])=>`第 ${mi+1} 小節（${+t.toFixed(2)} 拍）`).join('、')}${bad.length>8?'…':''}。點音符修正，每小節應該是 ${ml} 拍。</div>`;
  if(S.model.errors.length) notes+=`<div class="ps-note warn">有看不懂的記號被略過：${S.model.errors.slice(0,10).map(esc).join('　')}</div>`;
  $('ps-notes').innerHTML=notes;
  S.hl=null;
  requestAnimationFrame(drawArcs);
}
function arcPairs(){
  const pairs=[], stack=[], flat=[];
  S.model.measures.forEach((m,mi)=>m.forEach((ev,ei)=>flat.push({ev,id:mi+'-'+ei})));
  flat.forEach((x,i)=>{
    if(x.ev.k!=='note')return;
    for(let k=0;k<x.ev.se;k++){const o=stack.pop(); if(o&&o.id!==x.id)pairs.push({a:o.id,b:x.id,ia:o.i,ib:i,k:'slur'})}
    for(let k=0;k<x.ev.ss;k++)stack.push({id:x.id,i});
    if(x.ev.tie){const j=flat.findIndex((y,jj)=>jj>i&&y.ev.k==='note'); if(j>0)pairs.push({a:x.id,b:flat[j].id,ia:i,ib:j,k:'tie'})}
  });
  // 外層弧線比裡面的高：計算每條弧線裡面包了幾條
  for(const p of pairs) p.lvl=Math.min(3,pairs.filter(q=>q!==p&&q.ia>=p.ia&&q.ib<=p.ib&&!(q.ia===p.ia&&q.ib===p.ib&&q.k===p.k)).length);
  return {pairs,flat};
}
function drawArcs(){
  const staff=$('ps-staff'), svg=$('ps-arcs'); if(!svg||!staff.offsetParent) return;
  const base=staff.getBoundingClientRect(); svg.setAttribute('viewBox',`0 0 ${base.width} ${base.height}`);
  const {pairs}=arcPairs(), u=(S.fs||16)/16;
  const cells=staff.querySelectorAll('.ps-n');
  const positions=new Map();
  function pos(i){
    if(positions.has(i)) return positions.get(i);
    const cell=cells[i];
    const digit=cell.querySelector('.dg').getBoundingClientRect();
    // 線端貼近數字上緣；有上八度點時才為最高的點留白。
    const dots=cell.querySelectorAll('.hi .dot');
    let top=digit.top+2*u;
    for(const dot of dots) top=Math.min(top,dot.getBoundingClientRect().top-2*u);
    const point={x:digit.left+digit.width/2-base.left,y:top-base.top,row:cell.getBoundingClientRect().top};
    positions.set(i,point);
    return point;
  }
  const arc=(x1,y1,x2,y2,h)=>`M${x1.toFixed(1)} ${y1.toFixed(1)} Q${((x1+x2)/2).toFixed(1)} ${(Math.min(y1,y2)-h*2).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  let out='';
  pairs.forEach((p,n)=>{
    const segments=[];
    let first=pos(p.ia), last=first, top=first.y;
    for(let i=p.ia;i<=p.ib;i++){
      const point=pos(i);
      if(point.row!==first.row){
        segments.push({first,last,top});
        first=point; top=point.y;
      }
      last=point; top=Math.min(top,point.y);
    }
    segments.push({first,last,top});
    const d=segments.map(({first,last,top},i)=>{
      const from=i===0, to=i===segments.length-1;
      const x1=from?first.x:Math.min(8*u,first.x-4*u);
      const x2=to?last.x:base.width-2*u;
      const height=Math.min(9*u,2.5*u+(x2-x1)*.09)+p.lvl*4*u;
      return arc(x1,top-(from?0:3*u),x2,top-(to?0:3*u),height);
    }).join(' ');
    out+=`<g class="ps-arc" data-n="${n}"><path class="hit" d="${d}"/><path class="line ${p.k}" d="${d}"/></g>`;
  });
  svg.innerHTML=out; S.arcList=pairs; if(S.sel&&S.panelArcs) focusArcs();
}

/* ---------- 時間軸與聲音 ---------- */
function build(){
  const evs=[],mStart=[]; let t=0;
  S.model.measures.forEach((m,mi)=>{mStart.push(t); m.forEach((ev,ei)=>{const d=dur(ev); evs.push({ev,id:mi+'-'+ei,t,d}); t+=d})});
  mStart.push(t); S.tl=evs; S.mStart=mStart; S.total=t;
  const audio=[],base=keyBase(),downbeats=new Set(mStart); let last=null,tie=null,slur=0;
  for(const x of evs){const ev=x.ev;
    if(ev.k==='dash'){if(last)last.d+=x.d; continue}
    if(ev.d===0){last=null;tie=null;slur=Math.max(0,slur+ev.ss-ev.se);continue}
    const midi=noteMidi(ev,base), legato=slur>0; slur+=ev.ss;
    const velocity=legato?.44:downbeats.has(x.t)?.85:Number.isInteger(x.t)?.66:.44;
    if(tie&&tie.midi===midi){tie.d+=x.d;last=tie} else {last={t:x.t,d:x.d,midi,legato,velocity,id:x.id};audio.push(last)}
    tie=ev.tie?last:null; slur=Math.max(0,slur-ev.se);
  }
  S.audio=audio;
  // 小球落點：譜上每一個印出來的音都要跳到（延音線連起來的音，聲音接著不重唱，但小球仍然一個一個跳）
  S.ballPts=evs.filter(x=>x.ev.k==='note'&&x.ev.d!==0).map(x=>({t:x.t,id:x.id}));
}
function noteMidi(ev,base){return base+SC[ev.d-1]+(ev.ac||0)+12*ev.o}
let ctx=null,master=null,live=[],keepAlive=null;
const livePanners=new Map();
/* iPhone：開著靜音鍵時，網頁聲音預設會被靜音。播放時同時放一段無聲的 <audio>，並把音訊類型設成「播放」，聲音就能出來。 */
function silentWavURL(){
  const n=4000,b=new ArrayBuffer(44+n*2),v=new DataView(b),w=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};
  w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);
  v.setUint32(24,8000,true);v.setUint32(28,16000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);
  return URL.createObjectURL(new Blob([b],{type:'audio/wav'}));
}
function ensureCtx(){
  try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}
  if(!ctx){const AC=window.AudioContext||window.webkitAudioContext; if(!AC){setStatus('這個瀏覽器不支援播放聲音，請改用 Safari 或 Chrome。');return false} ctx=new AC();
    const comp=ctx.createDynamicsCompressor(); master=ctx.createGain(); master.gain.value=.8; master.connect(comp); comp.connect(ctx.destination);
    // 一點點空間殘響，讓取樣聽起來不那麼乾
    try{const len=Math.floor(ctx.sampleRate*.62), ir=ctx.createBuffer(2,len,ctx.sampleRate);
      for(let c=0;c<2;c++){const d=ir.getChannelData(c); for(let i=0;i<len;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/len,3.2)}
      const conv=ctx.createConvolver(); conv.buffer=ir; const wet=ctx.createGain(); wet.gain.value=.085;
      master.connect(conv); conv.connect(wet); wet.connect(comp)}catch(e){}
    try{keepAlive=new Audio(silentWavURL()); keepAlive.loop=true; keepAlive.setAttribute('playsinline','')}catch(e){keepAlive=null}
  }
  if(keepAlive&&keepAlive.paused){const p=keepAlive.play(); if(p&&p.catch)p.catch(()=>{})}
  if(ctx.state!=='running'){const p=ctx.resume(); if(p&&p.catch)p.catch(()=>{})}
  try{const s=ctx.createBufferSource(); s.buffer=ctx.createBuffer(1,1,22050); s.connect(ctx.destination); s.start(0)}catch(e){}
  return true;
}
/* 取樣庫索引列出原始 MIDI 音高。鋼琴按譜面力度選擇錄音層。 */
const INSTR={
  piano:{label:'鋼琴',note:'三段力度',dir:'piano-velocity',rel:.18,layers:true},
  accordion:{label:'手風琴',dir:'accordion',rel:.095,sus:true,recordedLoops:true},
  flute:{label:'長笛',dir:'flute',rel:.14,sus:true},
  tenorRecorder:{label:'次中音直笛',dir:'tenor-recorder',rel:.08,sus:true,loop:[.72,5.42]},
  violin:{label:'小提琴',dir:'violin',rel:.16,sus:true},
  cello:{label:'大提琴',dir:'cello',rel:.2,sus:true},
  harp:{label:'豎琴',dir:'harp',rel:.7,pan:-.16},
  guzheng:{label:'古箏',dir:'guzheng',rel:.46,pan:-.14},
  danTranh:{label:'越南箏',dir:'dan-tranh',rel:.42,pan:.22},
  pipa:{label:'琵琶',dir:'pipa-multisample',rel:.24,pan:.16},
  erhu:{label:'二胡',dir:'erhu',rel:.12,sus:true,pan:.12,loop:[.52,1.40]},
  nylonGuitar:{label:'古典吉他',note:'尼龍弦',dir:'nylon-guitar',rel:.26,pan:-.12},
  oboe:{label:'雙簧管',dir:'oboe',rel:.12,sus:true,pan:.1},
  kalimba:{label:'拇指琴',dir:'kalimba',rel:.35,pan:.15},
  vibraphone:{label:'顫音琴',dir:'vibraphone',rel:.52,pan:.15},
  marimba:{label:'馬林巴',dir:'marimba',rel:.32,pan:-.12},
  synth:{label:'電子琴',synth:'synth'},
  reed:{label:'長音',note:'電子',synth:'reed'}
};
function defaultMix(){const m={}; for(const k in INSTR) m[k]={on:k==='piano',vol:.8}; return m}
function loadMix(){const m=defaultMix(), saved=lsGet('pusheng.mix',null);
  if(saved&&typeof saved==='object') for(const k in m) if(saved[k]){m[k].on=!!saved[k].on; m[k].vol=Math.min(1,Math.max(0,+saved[k].vol||0))}
  return Object.values(m).some(x=>x.on)?m:defaultMix()}
const banks=new Map();
function sampleLayer(ins,velocity=.66){
  return ins.layers?(velocity<.55?'-soft':velocity<.78?'-medium':'-strong'):'';
}
function sampleVersion(dir){
  if(['accordion','tenor-recorder'].includes(dir))return '?v=acoustic1';
  return ['pipa-multisample','erhu','guzheng'].includes(dir)?'?v=single2':'';
}
function instrumentBank(name){
  if(banks.has(name))return banks.get(name);
  const ins=INSTR[name], root='./assets/pusheng/'+ins.dir+'/';
  const bank={ins,root,pitches:[],samples:new Map(),pending:new Map()};
  const getTable=file=>fetch(root+file+sampleVersion(ins.dir)).then(r=>{if(!r.ok)throw Error(r.status);return r.json()});
  bank.index=Promise.all([getTable('index.json'),ins.recordedLoops?getTable('loops.json'):null])
    .then(([notes,loops])=>{
      if(!Array.isArray(notes)||!notes.length||notes.some(n=>!Number.isInteger(n)||n<0||n>127))throw Error('音色索引無效');
      if(ins.recordedLoops){
        for(const note of notes){
          const points=loops?.[note];
          if(!Array.isArray(points)||points.length!==2||!points.every(Number.isFinite)||points[0]<0||points[1]<=points[0])throw Error('長音循環點無效');
        }
        bank.loops=loops;
      }
      bank.pitches=ins.dir==='harp'&&notes.length>1?notes.filter(p=>p!==31):notes;
    }).catch(e=>{banks.delete(name);throw e});
  banks.set(name,bank);
  return bank;
}
function closestPitch(pitches,midi,exclude){
  let best=null, distance=Infinity;
  for(const pitch of pitches){
    const delta=Math.abs(midi-pitch);
    if(pitch!==exclude&&delta<distance){best=pitch;distance=delta}
  }
  return best;
}
function samplePlan(bank,notes,transpose){
  const plan=new Map();
  for(const note of notes){
    const midi=note.midi+transpose;
    const pitch=closestPitch(bank.pitches,midi);
    const layer=sampleLayer(bank.ins,note.velocity);
    const key=pitch+layer;
    if(!plan.has(key))plan.set(key,{pitch,layer,midi});
  }
  return plan;
}
// 取樣的錄製音量差異很大；以起音後最強的短窗校準，保留音色內的自然強弱。
function sampleLevel(buffer){
  const windowSize=Math.max(1,Math.round(buffer.sampleRate*.04));
  const end=Math.min(buffer.length,Math.round(buffer.sampleRate*1.6));
  let strongest=0;
  for(let ch=0;ch<buffer.numberOfChannels;ch++){
    const pcm=buffer.getChannelData(ch);
    for(let start=0;start+windowSize<=end;start+=windowSize){
      let sum=0;
      for(let i=start;i<start+windowSize;i+=4)sum+=pcm[i]*pcm[i];
      strongest=Math.max(strongest,Math.sqrt(4*sum/windowSize));
    }
  }
  return strongest;
}
function fetchSample(bank,pitch,layer){
  const key=pitch+layer;
  if(bank.samples.has(key))return Promise.resolve();
  if(bank.pending.has(key))return bank.pending.get(key);
  const version=sampleVersion(bank.ins.dir);
  const req=fetch(bank.root+key+'.mp3'+version)
    .then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()})
    .then(data=>new Promise((resolve,reject)=>ctx.decodeAudioData(data,resolve,reject)))
    .then(buffer=>{
      const level=sampleLevel(buffer);
      if(level<.0001)throw Error('取樣音量不足');
      const gain=bank.ins.layers?1:Math.min(16,Math.max(.18,.14/level));
      bank.samples.set(key,{pitch,layer,buffer,gain});
    })
    .finally(()=>bank.pending.delete(key));
  bank.pending.set(key,req);
  return req;
}
async function loadInstr(name,notes,transpose){
  const bank=instrumentBank(name);
  await bank.index;
  const errors=await Promise.all([...samplePlan(bank,notes,transpose).values()].map(async ({pitch,layer,midi})=>{
    try{await fetchSample(bank,pitch,layer);return false}catch(e){
      const alternate=closestPitch(bank.pitches,midi,pitch);
      if(alternate!==null)await fetchSample(bank,alternate,layer).catch(()=>{});
      return true;
    }
  }));
  return errors.some(Boolean);
}
function setStatus(t){const el=$('ps-status'); if(!el)return; el.textContent=t||''; el.hidden=!t}
function sampleVoice(bank,midi,t,ds,vol,legato,velocity,graph){
  const ins=bank.ins;
  const layer=sampleLayer(ins,velocity);
  let best=null, distance=Infinity;
  for(const sample of bank.samples.values()){
    const delta=Math.abs(sample.pitch-midi)+(sample.layer===layer?0:4);
    if(delta<distance){best=sample;distance=delta}
  }
  const buf=best.buffer, src=graph.ctx.createBufferSource(), g=graph.ctx.createGain(), end=t+ds;
  src.buffer=buf; src.playbackRate.value=Math.pow(2,(midi-best.pitch)/12);
  // 持續音樂器：圓滑線裡的音跳過起音，聽起來像同一口氣連著；長音超過取樣長度就循環中段
  const offset=ins.sus&&legato?Math.min(.18,buf.duration*.1):0;
  const attack=Math.min(ds*.25,ins.sus?(legato?.025:.012):.003);
  const tail=Math.min(ins.rel,ins.sus?.09:.18,ds*.45);
  if(ins.sus){
    const [start,finish]=bank.loops?.[best.pitch]||ins.loop||[buf.duration*.32,buf.duration*.72];
    if(finish<=buf.duration&&offset+(ds+tail)*src.playbackRate.value>finish){
      src.loop=true;src.loopStart=start;src.loopEnd=finish;
    }
  }
  const level=vol*best.gain;
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(level,t+attack);
  g.gain.setValueAtTime(level,end); g.gain.exponentialRampToValueAtTime(.00001,end+tail);
  let output=graph.master;
  if(ins.pan&&graph.ctx.createStereoPanner){
    if(!graph.panners.has(ins)){
      const panner=graph.ctx.createStereoPanner();
      panner.pan.value=ins.pan; panner.connect(graph.master); graph.panners.set(ins,panner);
    }
    output=graph.panners.get(ins);
  }
  src.connect(g); g.connect(output); src.start(t,offset); src.stop(end+tail+.005); graph.live.push(src);
}
function synthVoice(kind,midi,t,ds,vol,graph){
  const f=440*Math.pow(2,(midi-69)/12), end=t+ds, g=graph.ctx.createGain(); g.connect(graph.master);
  if(kind==='synth'){
    g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(.3*vol+.0001,t+.008);
    g.gain.setTargetAtTime(.0001,t+.01,f<330?.75:.5); g.gain.setTargetAtTime(.00001,end,.023);
    for(const [n,a] of [[1,1],[2,.38],[3,.16],[4,.08],[6,.03]]){
      const o=graph.ctx.createOscillator(),og=graph.ctx.createGain(); o.frequency.value=f*n*(1+.0004*(n-1)); og.gain.value=a;
      o.connect(og); og.connect(g); o.start(t); o.stop(end+.12); graph.live.push(o)}
  } else {
    const lp=graph.ctx.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=Math.min(4000,f*5); lp.connect(g); const pk=.22*vol+.0001;
    g.gain.setValueAtTime(.0001,t); g.gain.linearRampToValueAtTime(pk,t+.04); g.gain.setValueAtTime(pk,Math.max(t+.05,end-.04)); g.gain.linearRampToValueAtTime(.0001,end+.02);
    for(const [type,mul,a] of [['triangle',1,1],['sawtooth',1.002,.22],['sine',2,.12]]){
      const o=graph.ctx.createOscillator(),og=graph.ctx.createGain(); o.type=type; o.frequency.value=f*mul; og.gain.value=a;
      o.connect(og); og.connect(lp); o.start(t); o.stop(end+.1); graph.live.push(o)}
  }
}
/* 所有勾選的音色一起演奏同一段旋律（混音） */
function voice(midi,t,ds,legato,only,velocity,graph={ctx,master,live,mix:S.mix,transpose:S.tr,panners:livePanners}){
  midi+=graph.transpose;
  for(const k in INSTR){
    const mx=graph.mix[k]; if(only?k!==only:!mx.on) continue; if(!only&&mx.vol<=0) continue;
    const vol=only?Math.max(.5,mx.vol):mx.vol, ins=INSTR[k];
    if(ins.synth){synthVoice(ins.synth,midi,t,ds,vol,graph);continue}
    const bank=banks.get(k); if(bank&&bank.samples.size) sampleVoice(bank,midi,t,ds,vol,legato,velocity,graph);

  }
}
function tickSound(t,down){
  const o=ctx.createOscillator(),g=ctx.createGain(); o.type='square'; o.frequency.value=down?1760:1180;
  g.gain.setValueAtTime(.08,t); g.gain.exponentialRampToValueAtTime(.0001,t+.04); o.connect(g); g.connect(master); o.start(t); o.stop(t+.05); live.push(o);
}
/* 只下載這次播放需要的音高和力度。個別取樣失敗時仍使用同樂器的有效錄音。 */
function needLoad(only,notes,mix,transpose){
  if(!notes.length)return [];
  return Object.keys(INSTR).filter(name=>{
    if((only?name!==only:!mix[name].on||!mix[name].vol)||INSTR[name].synth)return false;
    const bank=banks.get(name);
    return !bank||!bank.pitches.length||[...samplePlan(bank,notes,transpose).keys()].some(key=>!bank.samples.has(key));
  });
}
async function prepareMix(only,notes=S.audio,mix=S.mix,transpose=S.tr){
  const want=needLoad(only,notes,mix,transpose); if(!want.length) return;
  setStatus('正在載入'+want.map(k=>INSTR[k].label).join('、')+'音色…');
  const results=await Promise.all(want.map(name=>loadInstr(name,notes,transpose).catch(()=>true)));
  const partial=[], failed=[];
  want.forEach((name,i)=>{
    if(results[i])(banks.get(name)?.samples.size?partial:failed).push(INSTR[name].label);
  });
  setStatus([partial.length?partial.join('、')+'部分取樣載入失敗，暫用相近音高。':'',
    failed.length?failed.join('、')+'音色無法載入，請重新試聽或播放。':''].filter(Boolean).join(' '));
}
// 試聽使用自己的音軌。換樂器、關閉面板或播放譜面時，取消尚未載入和正在發聲的試聽。
let audition=null;
function stopAudition(){
  if(!audition)return;
  const {gain,nodes}=audition;
  audition=null;
  if(!gain)return;
  const now=ctx.currentTime;
  gain.gain.setTargetAtTime(0,now,.004);
  for(const node of nodes){try{node.stop(now+.02)}catch(e){}}
  setTimeout(()=>gain.disconnect(),50);
}
async function auditionNote(midi,only,duration){
  stopAudition();
  if(S.playing||S.counting||!ensureCtx())return;
  const request={nodes:[],gain:null};
  audition=request;
  await prepareMix(only,[{midi}]);
  if(audition!==request)return;
  const gain=ctx.createGain();gain.connect(master);request.gain=gain;
  const graph={ctx,master:gain,live:request.nodes,mix:S.mix,transpose:S.tr,panners:new Map()};
  const now=ctx.currentTime;
  master.gain.cancelScheduledValues(now); master.gain.setValueAtTime(.8,now);
  voice(midi,now+.015,duration,false,only,.66,graph);
}
function preview(ev){
  if(!ev||ev.k!=='note'||ev.d===0){stopAudition();return}
  auditionNote(noteMidi(ev,keyBase()),null,.55);
}
function segment(){
  if(S.loop==='range'&&S.range) return {a:S.mStart[S.range.from],b:S.mStart[Math.min(S.range.to+1,S.mStart.length-1)]};
  return {a:0,b:S.total};
}
function firstIdx(b){const i=S.audio.findIndex(a=>a.t>=b-1e-6);return i<0?S.audio.length:i}
async function play(from){
  if(!ensureCtx()) return; build(); if(!S.tl.length)return;
  stop(true);
  const token=S.playToken=(S.playToken||0)+1;
  if(needLoad(null,S.audio,S.mix,S.tr).length){
    $('ps-play').classList.add('loading'); await prepareMix(); $('ps-play').classList.remove('loading');
    if(token!==S.playToken) return;
  }
  const seg=segment(); if(from==null||from<seg.a-1e-6||from>=seg.b-1e-6)from=seg.a;
  S.seg=seg; S.nextIdx=firstIdx(from); S.clickBeat=Math.ceil(from-1e-6);
  const now=ctx.currentTime; master.gain.cancelScheduledValues(now); master.gain.setValueAtTime(.8,now);
  const c0=now+.08; S.anchors=[{c:c0,b:from}]; S.startCtx=c0; S.startBeat=from; S.stopAt=null; S.hl=null;
  S.playing=true; S.timer=setInterval(tick,25); tick(); requestAnimationFrame(frame); updateTransport();
}
function tick(){
  if(!S.playing)return; const spb=60/S.bpm, horizon=ctx.currentTime+.3, seg=S.seg;
  const downs=new Set(S.mStart.map(x=>Math.round(x*1000)));
  for(let g=0;g<400;g++){
    const segEnd=S.startCtx+(seg.b-S.startBeat)*spb, a=S.audio[S.nextIdx];
    const tn=(a&&a.t<seg.b-1e-6)?S.startCtx+(a.t-S.startBeat)*spb:Infinity;
    const tc=(S.clickBeat<seg.b-1e-6)?S.startCtx+(S.clickBeat-S.startBeat)*spb:Infinity;
    const nt=Math.min(tn,tc,segEnd); if(nt>horizon)break;
    if(nt===tn){voice(a.midi,Math.max(tn,ctx.currentTime),Math.min(a.d,seg.b-a.t)*spb,a.legato,null,a.velocity);S.nextIdx++}
    else if(nt===tc){if(S.click)tickSound(Math.max(tc,ctx.currentTime),downs.has(Math.round(S.clickBeat*1000)));S.clickBeat++}
    else if(S.loop!=='off'){S.startCtx=segEnd;S.startBeat=seg.a;S.nextIdx=firstIdx(seg.a);S.clickBeat=Math.ceil(seg.a-1e-6);S.anchors.push({c:segEnd,b:seg.a})}
    else{S.stopAt=segEnd;clearInterval(S.timer);S.timer=null;break}
  }
}
function beatNow(){
  const now=ctx.currentTime; let an=S.anchors[0];
  for(const x of S.anchors) if(x.c<=now) an=x;
  return an.b+(now-an.c)*S.bpm/60;
}
function frame(){
  if(!S.playing)return;
  if(S.stopAt!=null&&ctx.currentTime>=S.stopAt+.05){stop();S.pausedAt=null;return}
  highlight(beatNow()); updateBall(); requestAnimationFrame(frame);
}
function highlight(b,scroll=true){
  const x=S.tl.find(e=>b>=e.t-1e-6&&b<e.t+e.d-1e-6); const id=x?x.id:null;
  if(id===S.hl)return; const staff=$('ps-staff');
  if(S.hl){const o=staff.querySelector(`[data-id="${S.hl}"]`); if(o)o.classList.remove('on')}
  S.hl=id; if(!id)return;
  const c=staff.querySelector(`[data-id="${id}"]`); if(!c)return; c.classList.add('on');
  const r=c.getBoundingClientRect(), tb=$('ps-transport').getBoundingClientRect().top;
  if(scroll&&(r.bottom>tb-20||r.top<20)) c.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
}
function stop(silent){
  stopAudition();
  if(S.timer){clearInterval(S.timer);S.timer=null}
  const was=S.playing; S.playing=false;
  if(!silent){S.playToken=(S.playToken||0)+1; if(keepAlive&&!keepAlive.paused)keepAlive.pause()}
  if(ctx&&live.length){const now=ctx.currentTime; master.gain.cancelScheduledValues(now); master.gain.setValueAtTime(master.gain.value,now); master.gain.linearRampToValueAtTime(0,now+.04);
    for(const o of live){try{o.stop(now+.05)}catch(e){}} live=[]}
  if(S.hl){const o=$('ps-staff').querySelector(`[data-id="${S.hl}"]`); if(o)o.classList.remove('on'); S.hl=null}
  if(!silent&&!S.counting) hideBall();
  if(!silent||was) updateTransport();
}
function pause(){if(!S.playing)return; S.pausedAt=beatNow(); stop()}
function restartAt(){if(S.playing)play(beatNow())}

/* ---------- 播放列 ---------- */
function updateTransport(){
  const playing=S.playing;
  $('ps-play-icon').innerHTML=playing?'<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>':'<path d="M7 4l13 8-13 8z"/>';
  $('ps-play').setAttribute('aria-label',playing?'暫停':'播放'); $('ps-play').title=(playing?'暫停':'播放')+'（空白鍵）';
  $('ps-play-text').textContent=S.counting?'取消':playing?'暫停':'播放';
  if(S.counting){$('ps-play-icon').innerHTML='<path d="M6 6h12v12H6z"/>'; $('ps-play').setAttribute('aria-label','取消倒數'); $('ps-play').title='取消倒數（空白鍵）'}
  $('ps-bpm').textContent='♩='+S.bpm;
  if(S.model) $('ps-key').textContent=keyName(parseKey(S.model.meta.key)+S.tr);
  $('ps-loop').setAttribute('aria-pressed',S.loop==='all');
  $('ps-click').setAttribute('aria-pressed',S.click);
  const chip=$('ps-loopchip');
  if(S.loop==='range'&&S.range){chip.hidden=false; chip.innerHTML=`循環第 ${S.range.from+1}${S.range.to>S.range.from?'–'+(S.range.to+1):''} 小節 <button class="ps-toggle" id="ps-loopclear" type="button">取消</button>`} else chip.hidden=true;
}

/* ---------- 播放前預備＋跳跳球 ----------
   按播放後先預備：「跟譜小球」打開時，小球在要唱的第一個音上原地跳，一秒一下（每下「嗒」一聲），球裡面顯示 5 4 3 2 1；
   關掉時沒有小球，倒數數字直接放在第一個音的上方。最後一下落地，音樂就開始。
   唱的時候（小球導唱打開才有），小球用拋物線從一個音跳到下一個音，落下的瞬間＝那個音開始。預備秒數預設 5 秒（0＝不預備），記在這台裝置。 */
S.cd=(()=>{const v=lsGet('pusheng.countdown',5); return Number.isInteger(v)&&v>=0&&v<=30?v:5})();
S.ballOn=lsGet('pusheng.ball',true)!==false;
S.counting=null;
const reduceMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function cdLabel(){return S.cd?`預備 ${S.cd} 秒`:'預備：關'}
function updateCdBtn(){const b=$('ps-cdbtn'); if(b){b.textContent=cdLabel(); b.setAttribute('aria-pressed',String(S.cd>0))}}
function ballEl(){
  const staff=$('ps-staff'); let el=$('ps-ball');
  if(!el){el=document.createElement('div'); el.id='ps-ball'; el.className='ps-ball'; el.hidden=true; el.setAttribute('aria-hidden','true'); el.innerHTML='<span class="ps-bn"></span>'}
  if(el.parentNode!==staff) staff.appendChild(el);
  return el;
}
// mode: ''＝唱的時候的小球；'big'＝預備中、數字在球裡面；'num'＝沒開小球導唱、數字直接放在第一個音上方
function ballMode(mode,n){
  const el=ballEl(); const cls='ps-ball'+(mode?' '+mode:'');
  if(el.className!==cls) el.className=cls;
  const sp=el.firstChild, t=mode?String(n):''; if(sp.textContent!==t) sp.textContent=t;
}
function updateBallBtn(){const b=$('ps-ballbtn'); if(b) b.setAttribute('aria-pressed',String(S.ballOn))}
function hideBall(){const el=$('ps-ball'); if(el) el.hidden=true}
function landPos(id){
  const staff=$('ps-staff'), c=id&&staff.querySelector(`[data-id="${id}"]`); if(!c) return null;
  const base=staff.getBoundingClientRect(), dg=c.querySelector('.dg')||c, r=dg.getBoundingClientRect(), rc=c.getBoundingClientRect();
  const fs=parseFloat(getComputedStyle(staff).fontSize)||16;
  return {x:r.left+r.width/2-base.left, y:rc.top-base.top-fs*.42, fs};
}
// p＝0 在 A 點落地，p＝1 在 B 點落地，中間走拋物線；h＝最高點離地多高
function placeBall(A,B,p,h){
  const el=ballEl(); if(!A){el.hidden=true; return}
  B=B||A; const x=A.x+(B.x-A.x)*p, y=A.y+(B.y-A.y)*p-(reduceMotion()?0:h*4*p*(1-p));
  let sx=1, sy=1; const q=Math.min(p,1-p);
  if(!reduceMotion()&&q<.07){const k=q/.07; sy=.72+.28*k; sx=1.18-.18*k}   // 落地時壓扁一點
  el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
  el.hidden=false;
}
function hopHeight(A,B){const fs=A.fs, d=Math.hypot(B.x-A.x,B.y-A.y); return fs*Math.min(3,1.2+d/(fs*5))}
// 唱的時候：找出現在在哪個音、下一個音是誰
function ballDuring(b,seg,loop){
  const A=S.ballPts||[]; let i=-1;
  for(let k=0;k<A.length;k++){const t=A[k].t; if(t>=seg.b-1e-6)break; if(t>=seg.a-1e-6&&t<=b+1e-6)i=k}
  if(i<0){const f=A.find(a=>a.t>=seg.a-1e-6&&a.t<seg.b-1e-6); return f?{a:f.id,b:f.id,p:0}:null}
  const cur=A[i]; let nx=A[i+1], nt;
  if(nx&&nx.t<seg.b-1e-6) nt=nx.t;
  else if(loop){nx=A.find(a=>a.t>=seg.a-1e-6); nt=seg.b}
  else return {a:cur.id,b:cur.id,p:((b-cur.t)%1+1)%1};   // 最後一個音：在原地繼續一拍跳一下，直到結束，才不會看起來像中斷
  return {a:cur.id,b:nx.id,p:Math.min(1,Math.max(0,(b-cur.t)/Math.max(1e-6,nt-cur.t)))};
}
function updateBall(){
  if(!S.playing||!S.ballOn){if(!S.counting)hideBall(); return}
  const w=ballDuring(beatNow(),S.seg,S.loop!=='off'); if(!w){hideBall(); return}
  const A=landPos(w.a), B=w.b===w.a?A:landPos(w.b); if(!A){hideBall(); return}
  ballMode('');
  placeBall(A,B,w.p,B?hopHeight(A,B):0);
}
// 預備：在第一個音上原地跳 n 下，第 n 下落地的瞬間開始唱
function prerollFrame(){
  const c=S.counting; if(!c) return;
  const T=landPos(c.id); if(!T){requestAnimationFrame(prerollFrame); return}
  const e=Math.max(0,ctx.currentTime-c.t0), k=Math.min(c.n-1,Math.floor(e)), p=k>=c.n-1&&e>=c.n?0:e-Math.floor(e), left=c.n-k;
  if(S.ballOn){ballMode('big',left); placeBall(T,T,p,T.fs*2.2)}   // 在第一個音上原地跳，一秒一下，球裡面是剩下幾秒
  else{ballMode('num',left); placeBall(T,T,p,0)}                  // 沒開小球導唱：數字停在第一個音上方
  requestAnimationFrame(prerollFrame);
}
function cancelCountdown(keepBall){
  if(!S.counting) return false;
  clearTimeout(S.counting.to); S.counting=null;
  $('ps-play').classList.remove('counting');
  if(!keepBall){hideBall(); if(ctx&&live.length){const now=ctx.currentTime; for(const o of live){try{o.stop(now)}catch(e){}} live=[]}}
  updateTransport(); return true;
}
function startPlay(from){
  stopAudition();
  if(S.playing||S.counting) return;
  if(!S.cd){play(from); return}
  if(!ensureCtx()) return; build(); if(!S.tl.length) return;
  prepareMix();   // 預備的同時先把音色載好
  const seg=segment(); let f=from; if(f==null||f<seg.a-1e-6||f>=seg.b-1e-6) f=seg.a;
  const target=S.ballPts.find(a=>a.t>=f-1e-6&&a.t<seg.b-1e-6)||S.ballPts[0];
  const n=S.cd, t0=ctx.currentTime+.05;
  master.gain.cancelScheduledValues(t0); master.gain.setValueAtTime(.8,t0);
  for(let i=1;i<n;i++) tickSound(t0+i, false);     // 每次原地落地「嗒」一聲
  S.counting={t0,n,id:target&&target.id,to:setTimeout(()=>{cancelCountdown(true); play(f)}, Math.max(0,(t0+n-ctx.currentTime)*1000))};
  $('ps-play').classList.add('counting'); updateTransport();
  const c=target&&$('ps-staff').querySelector(`[data-id="${target.id}"]`);
  if(c){const r=c.getBoundingClientRect(), tb=$('ps-transport').getBoundingClientRect().top; if(r.bottom>tb-20||r.top<20) c.scrollIntoView({block:'center',behavior:reduceMotion()?'auto':'smooth'})}
  requestAnimationFrame(prerollFrame);
}
function openCountdown(){
  if(S.sel){const o=$('ps-staff').querySelector(`[data-id="${S.sel}"]`); if(o)o.classList.remove('sel'); S.sel=null}
  const quick=[0,3,5,8,10].map(v=>`<button type="button" class="ps-btn ghost" data-cd="${v}" aria-pressed="${S.cd===v}">${v?v+' 秒':'不預備'}</button>`).join('');
  $('ps-panel-in').innerHTML='<div class="ps-ph"><strong>播放前預備</strong><button class="ps-btn ghost" data-act="close" type="button">完成</button></div>'
    +'<p class="ps-hint">按播放後先倒數，每秒「嗒」一聲，最後一下音樂就開始，讓你有時間準備開口。有開「跟譜小球」時，數字在小球裡面；沒開，數字會出現在第一個音的上方。設定會記在這台裝置。</p>'
    +`<div class="ps-cdset"><button type="button" class="ps-btn" data-cdstep="-1" aria-label="少一秒">−</button><b id="ps-cdval">${S.cd?S.cd+' 秒':'不預備'}</b><button type="button" class="ps-btn" data-cdstep="1" aria-label="多一秒">＋</button></div>`
    +`<div class="ps-cdquick">${quick}</div>`;
  $('ps-panel').hidden=false; $('ps-scrim').hidden=false;
}
function setCd(v){
  S.cd=Math.max(0,Math.min(30,v|0)); lsSet('pusheng.countdown',S.cd); updateCdBtn();
  const val=$('ps-cdval'); if(val) val.textContent=S.cd?S.cd+' 秒':'不預備';
  for(const b of $('ps-panel-in').querySelectorAll('[data-cd]')) b.setAttribute('aria-pressed',String(+b.dataset.cd===S.cd));
}
$('ps-panel-in').addEventListener('click',e=>{
  const q=e.target.closest('[data-cd]'); if(q){setCd(+q.dataset.cd); return}
  const st=e.target.closest('[data-cdstep]'); if(st){setCd(S.cd+(+st.dataset.cdstep))}
});
$('ps-ballbtn').onclick=()=>{S.ballOn=!S.ballOn; lsSet('pusheng.ball',S.ballOn); updateBallBtn(); if(!S.ballOn&&!S.counting)hideBall(); else if(S.playing)updateBall()};
updateBallBtn();
$('ps-cdbtn').onclick=openCountdown;
updateCdBtn();
$('ps-play').onclick=()=>{ if(cancelCountdown()) return; if(S.playing)pause(); else startPlay(S.pausedAt) };
$('ps-restart').onclick=()=>{S.pausedAt=null; cancelCountdown(); if(S.playing)play(null)};
$('ps-bpm-down').onclick=()=>{S.bpm=Math.max(30,S.bpm-(S.bpm>120?8:4));updateTransport();restartAt()};
$('ps-bpm-up').onclick=()=>{S.bpm=Math.min(240,S.bpm+(S.bpm>=120?8:4));updateTransport();restartAt()};
$('ps-tr-down').onclick=()=>{S.tr=Math.max(-12,S.tr-1);updateTransport();restartAt()};
$('ps-tr-up').onclick=()=>{S.tr=Math.min(12,S.tr+1);updateTransport();restartAt()};
$('ps-loop').onclick=()=>{S.loop=S.loop==='all'?'off':'all';S.range=null;renderScore();updateTransport();restartAt()};
$('ps-click').onclick=()=>{S.click=!S.click;updateTransport()};
$('ps-mixbtn').onclick=openMix;
$('ps-loopchip').addEventListener('click',e=>{if(e.target.id==='ps-loopclear'){S.loop='off';S.range=null;renderScore();updateTransport();restartAt()}});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    const menu=root.querySelector('.ps-menu[open]');
    if(menu){menu.open=false;menu.querySelector('summary').focus();e.preventDefault();return}
    if(S.connect){cancelConnect();return} if(root.classList.contains('full')&&$('ps-panel').hidden)setFull(false); else closeSheet()}
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='s'){e.preventDefault(); saveLocal(false); return}
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'&&!/INPUT|TEXTAREA/.test(document.activeElement.tagName)){e.preventDefault(); e.shiftKey?redo():undo()}
  if(spaceForPlay(e)){e.preventDefault(); e.stopPropagation(); if(!e.repeat) $('ps-play').click()}
},true);
/* 空白鍵＝播放／暫停：除了正在打字（文字框、下拉選單）以外都有效，也不會順便按到目前選取的按鈕 */
function spaceForPlay(e){
  if(e.code!=='Space'&&e.key!==' ') return false;
  if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing) return false;
  const a=document.activeElement;
  if(a&&(a.matches('input,textarea,select,summary,a[href],button:not(#ps-play)')||a.isContentEditable))return false;
  return true;
}
document.addEventListener('keyup',e=>{if(spaceForPlay(e)){e.preventDefault(); e.stopPropagation()}},true);

/* ---------- 修改音符 ---------- */
$('ps-staff').addEventListener('click',e=>{
  if(S.connect){
    const g=e.target.closest('.ps-arc'); if(g){removeArc(S.arcList[+g.dataset.n]); return}
    const c=e.target.closest('.ps-n'); if(c) pickArc(c.dataset.id); return;
  }
  const c=e.target.closest('.ps-n'); if(c)openSheet(c.dataset.id);
});
/* 畫連線：點第一個音、再點最後一個音。兩個音一樣而且相鄰 → 延音連結線；其他 → 圓滑線。可以疊好幾層。點已經畫好的線就刪除。 */
function setConnect(on,startId){
  if(on&&S.locked){nudgeLock(); return}
  S.connect=on; S.arcStart=null; root.classList.toggle('connect',on);
  $('ps-connect').setAttribute('aria-pressed',on); $('ps-connectbar').hidden=!on;
  if(on){closeSheet(); if(startId)pickArc(startId); else connectMsg('點弧線的<b>第一個音</b>。')}
  markPick(); requestAnimationFrame(drawArcs);
}
function connectMsg(t){$('ps-connectmsg').innerHTML=t}
function markPick(){for(const n of $('ps-staff').querySelectorAll('.ps-n.pick'))n.classList.remove('pick'); if(S.arcStart){const c=$('ps-staff').querySelector(`[data-id="${S.arcStart}"]`); if(c)c.classList.add('pick')}}
function flatIndex(){const f=[]; S.model.measures.forEach((m,mi)=>m.forEach((ev,ei)=>f.push({ev,id:mi+'-'+ei}))); return f}
function pickArc(id){
  const f=flatIndex(), i=f.findIndex(x=>x.id===id); if(i<0)return;
  if(f[i].ev.k!=='note'||f[i].ev.d===0){connectMsg('連線要接在音符上，延長線和休止符不能當起點或終點。'); return}
  if(!S.arcStart){S.arcStart=id; markPick(); connectMsg('已選起點。再點弧線的<b>最後一個音</b>；想重選就按「取消」。'); return}
  if(S.arcStart===id){S.arcStart=null; markPick(); connectMsg('已取消起點。點弧線的<b>第一個音</b>。'); return}
  let ia=f.findIndex(x=>x.id===S.arcStart), ib=i; if(ia>ib)[ia,ib]=[ib,ia];
  const A=f[ia].ev, B=f[ib].ev, nextNote=f.findIndex((y,j)=>j>ia&&y.ev.k==='note');
  let kind;
  if(nextNote===ib&&A.d===B.d&&(A.o||0)===(B.o||0)&&(A.ac||0)===(B.ac||0)){A.tie=true; kind='延音連結線'}
  else{A.ss=(A.ss||0)+1; B.se=(B.se||0)+1; kind='圓滑線'}
  S.arcStart=null; commit('arc'); S.lastKind=null; markPick();
  connectMsg(`已畫好一條${kind}。可以繼續畫下一條，或按「完成」。`);
}
function removeArc(p){
  if(!p)return; const f=flatIndex(), A=f[p.ia]&&f[p.ia].ev, B=f[p.ib]&&f[p.ib].ev; if(!A||!B)return;
  if(p.k==='tie') A.tie=false; else {A.ss=Math.max(0,(A.ss||0)-1); B.se=Math.max(0,(B.se||0)-1)}
  S.arcStart=null; commit('arc'); S.lastKind=null; markPick(); connectMsg('已刪除那條連線。要復原可以按「↶ 復原」。');
}
function removeArcSilently(p){const f=flatIndex(), A=f[p.ia].ev, B=f[p.ib].ev; if(p.k==='tie')A.tie=false; else {A.ss=Math.max(0,(A.ss||0)-1); B.se=Math.max(0,(B.se||0)-1)}}
function cancelConnect(){if(S.arcStart){S.arcStart=null; markPick(); connectMsg('已取消。點弧線的<b>第一個音</b>。')} else setConnect(false)}
$('ps-connect').onclick=()=>setConnect(!S.connect);
$('ps-connect-cancel').onclick=cancelConnect;
$('ps-connect-done').onclick=()=>setConnect(false);
function evAt(id){const [mi,ei]=id.split('-').map(Number);return {mi,ei,ev:S.model.measures[mi]&&S.model.measures[mi][ei]}}

/* ---------- 鎖住樂譜：避免不小心改到 ---------- */
S.editMode='notes';
function setLock(on){
  S.locked=on;
  root.classList.toggle('locked',on);
  $('ps-src').readOnly=on;
  updateUndo();
}
function nudgeLock(){
  const tab=$('ps-edit-toggle');
  tab.classList.remove('nudge'); void tab.offsetWidth; tab.classList.add('nudge');
}
setLock(true);
function openSheet(id){
  if(S.locked){nudgeLock(); return}
  const {mi,ei,ev}=evAt(id); if(!ev)return closeSheet();
  if(S.sel){const o=$('ps-staff').querySelector(`[data-id="${S.sel}"]`); if(o)o.classList.remove('sel')}
  S.sel=id; const c=$('ps-staff').querySelector(`[data-id="${id}"]`); if(c)c.classList.add('sel');
  const isN=ev.k==='note', pr=on=>`aria-pressed="${!!on}"`;
  let p=0; for(let i=0;i<ei;i++)p+=dur(S.model.measures[mi][i]);
  let h=`<div class="ps-ph"><strong>第 ${mi+1} 小節 · 第 ${String(+(p+1).toFixed(2))} 拍${isN?'':'（延長線）'}</strong><button class="ps-btn ghost" data-act="close" type="button">完成</button></div>`;
  h+=`<div class="ps-field"><span class="lbl">音高</span><div class="ps-seg pitch">${[1,2,3,4,5,6,7,0].map(n=>`<button type="button" data-act="d" data-v="${n}" ${pr(isN&&ev.d===n)}>${n}</button>`).join('')}</div></div>`;
  if(isN){
    h+=`<div class="ps-field"><span class="lbl">升降記號</span><div class="ps-seg">${[[-1,'♭ 降'],[0,'無'],[1,'♯ 升']].map(([v,l])=>`<button type="button" data-act="ac" data-v="${v}" ${pr((ev.ac||0)===v)} ${ev.d===0?'disabled':''}>${l}</button>`).join('')}</div></div>`;
    h+=`<div class="ps-field"><span class="lbl">八度</span><div class="ps-seg">${[[-2,'倍低'],[-1,'低'],[0,'中'],[1,'高'],[2,'倍高']].map(([v,l])=>`<button type="button" data-act="o" data-v="${v}" ${pr(ev.o===v)} ${ev.d===0?'disabled':''}>${l}</button>`).join('')}</div></div>`;
    h+=`<div class="ps-field"><span class="lbl">時值</span><div class="ps-seg">${[[0,'四分'],[1,'八分'],[2,'十六分']].map(([v,l])=>`<button type="button" data-act="u" data-v="${v}" ${pr(ev.u===v)}>${l}</button>`).join('')}<button type="button" data-act="dot" ${pr(ev.dot)}>附點</button></div></div>`;
    h+=arcSection(id);
    h+=`<div class="ps-field"><label for="ps-ly">歌詞</label><input type="text" id="ps-ly" value="${esc(ev.ly)}" placeholder="這個音唱的字（拖腔留空）" autocomplete="off"></div>`;
  }
  h+=`<div class="ps-field"><span class="lbl">編輯</span><div class="ps-actions">
    <button class="ps-btn" type="button" data-act="insNote">後面加一個音</button>
    <button class="ps-btn" type="button" data-act="insDash">後面加延長線</button>
    <button class="ps-btn danger" type="button" data-act="del">刪除這個</button>
    <button class="ps-btn" type="button" data-act="insMeasure">後面插入新小節</button>
    <button class="ps-btn danger" type="button" data-act="delMeasure">刪除整個小節</button></div></div>`;
  h+=`<div class="ps-field"><span class="lbl">播放</span><div class="ps-actions">
    <button class="ps-btn primary" type="button" data-act="playHere">從這裡播放</button>
    <button class="ps-btn" type="button" data-act="loopHere">循環這個小節</button>
    ${S.loop==='range'&&S.range&&(mi<S.range.from||mi>S.range.to)?'<button class="ps-btn" type="button" data-act="loopExtend">循環延伸到這小節</button>':''}</div></div>`;
  $('ps-panel-in').innerHTML=h; $('ps-panel').hidden=false; $('ps-scrim').hidden=false;
  focusArcs();
  requestAnimationFrame(()=>{const c=$('ps-staff').querySelector(`[data-id="${id}"]`), pt=$('ps-panel').getBoundingClientRect().top;
    if(c){const r=c.getBoundingClientRect(); if(r.bottom>pt-30||r.top<0) window.scrollBy({top:r.top-Math.max(70,(pt-r.height)/2-40),behavior:'smooth'})}});
  const ly=$('ps-ly'); if(ly) ly.oninput=()=>{const cur=evAt(S.sel).ev; if(!cur)return; cur.ly=ly.value.replace(/[\s|]/g,'').replace(/^[0-7,'’_.~)）(（\-—]+/,''); commit('ly:'+S.sel)};
}
/* 音符面板裡的連線清單：每一條都寫清楚是哪一種、從哪個音到哪個音、這個音在裡面的位置，各自有移除按鈕。
   游標移到某一條（或點它）時，譜面上那條弧線會變色。 */
function noteLabel(ev){ // 小譜面用：八度點畫在數字上下
  if(ev.k!=='note') return '—';
  const o=ev.o||0, cls=o>0?' up'+Math.min(o,2):o<0?' dn'+Math.min(-o,2):'';
  return `<span class="mn${cls}">${ev.ac>0?'♯':ev.ac<0?'♭':''}${ev.d}</span>`;
}
function notePlain(ev){const o=ev.o||0; return (o<-1?'倍低音 ':o<0?'低音 ':o>1?'倍高音 ':o>0?'高音 ':'')+(ev.ac>0?'♯':ev.ac<0?'♭':'')+ev.d}
function posLabel(f,i){ // 第幾小節第幾拍
  const id=f[i].id, [mi,ei]=id.split('-').map(Number); let b=0;
  for(let k=0;k<ei;k++) b+=dur(S.model.measures[mi][k]);
  return `第 ${mi+1} 小節第 ${String(+(b+1).toFixed(2))} 拍`;
}
function arcSection(id){
  const {pairs,flat}=arcPairs(), i=flat.findIndex(x=>x.id===id);
  const mine=pairs.map((p,n)=>({p,n})).filter(({p})=>p.ia<=i&&i<=p.ib);
  S.panelArcs=mine;
  let h=`<div class="ps-field"><span class="lbl">連線（音符上方的弧線）</span>`;
  if(!mine.length) h+=`<p class="ps-arc-none">這個音上面沒有連線。</p>`;
  else{
    h+='<ul class="ps-arclist">';
    mine.forEach(({p,n},k)=>{
      const notes=flat.slice(p.ia,p.ib+1).filter(x=>x.ev.k==='note'&&x.ev.d!==0);
      const snippet=notes.map(x=>`<span class="${x.id===id?'me':''}">${noteLabel(x.ev)}</span>`).join(' ');
      const words=notes.map(x=>x.ev.ly).filter(Boolean).join('');
      const role=p.a===id?'從這個音開始':p.b===id?'到這個音結束':'經過這個音';
      const outer=pairs.filter(q=>q!==p&&q.ia<=p.ia&&q.ib>=p.ib&&!(q.ia===p.ia&&q.ib===p.ib)).length;
      const layer=p.lvl&&outer?'中間層':p.lvl?`外層（裡面包著 ${p.lvl} 條）`:outer?'內層（被外層包住）':'';
      const kind=p.k==='tie'?'延音線':'圓滑線';
      const meaning=p.k==='tie'?`兩個 ${notePlain(flat[p.ia].ev)} 連成一個長音，第二個不重新唱`:`${notes.length} 個音連著唱${words?`（唱「${esc(words)}」）`:'，同一個字拖長'}`;
      h+=`<li class="ps-arcitem" data-k="${k}" data-n="${n}" tabindex="0">`
        +`<div class="ps-arcinfo"><div class="ps-arcmini"><span class="ps-arcnotes">${snippet}</span></div>`
        +`<strong>${kind}</strong><span class="ps-arcrole">${role}${layer?' · '+layer:''}</span>`
        +`<span class="ps-arcmeta">${meaning}</span><span class="ps-arcmeta">${posLabel(flat,p.ia)} → ${posLabel(flat,p.ib)}</span></div>`
        +`<button type="button" class="ps-btn danger" data-act="arcRemove" data-v="${k}">移除這條</button></li>`;
    });
    h+='</ul>';
  }
  h+=`<div class="ps-seg"><button type="button" data-act="arcFrom">⌒ 從這個音開始畫一條新的</button></div></div>`;
  return h;
}
function hotArc(n,on){const g=$('ps-arcs')&&$('ps-arcs').querySelector(`.ps-arc[data-n="${n}"]`); if(g)g.classList.toggle('hot',on)}
function focusArcs(){ // 面板打開時，把這個音上的弧線標出來
  for(const g of $('ps-staff').querySelectorAll('.ps-arc.focus,.ps-arc.hot')) g.classList.remove('focus','hot');
  for(const {n} of (S.sel&&S.panelArcs)||[]){const g=$('ps-arcs').querySelector(`.ps-arc[data-n="${n}"]`); if(g)g.classList.add('focus')}
}
$('ps-panel-in').addEventListener('mouseover',e=>{const li=e.target.closest('.ps-arcitem'); for(const x of $('ps-panel-in').querySelectorAll('.ps-arcitem'))hotArc(+x.dataset.n,x===li)});
$('ps-panel-in').addEventListener('mouseleave',()=>{for(const x of $('ps-panel-in').querySelectorAll('.ps-arcitem'))hotArc(+x.dataset.n,false)});
$('ps-panel-in').addEventListener('focusin',e=>{const li=e.target.closest('.ps-arcitem'); for(const x of $('ps-panel-in').querySelectorAll('.ps-arcitem'))hotArc(+x.dataset.n,x===li)});
$('ps-panel-in').addEventListener('click',e=>{const li=e.target.closest('.ps-arcitem'); if(li&&!e.target.closest('button')) for(const x of $('ps-panel-in').querySelectorAll('.ps-arcitem'))hotArc(+x.dataset.n,x===li)});
function closeSheet(){
  stopAudition();
  S.panelArcs=null; if($('ps-arcs')) for(const g of $('ps-arcs').querySelectorAll('.ps-arc.focus,.ps-arc.hot')) g.classList.remove('focus','hot');
  $('ps-panel').hidden=true; $('ps-scrim').hidden=true;
  if(S.sel){const o=$('ps-staff').querySelector(`[data-id="${S.sel}"]`); if(o)o.classList.remove('sel')} S.sel=null;
}
$('ps-scrim').onclick=closeSheet;
const blank=()=>({k:'note',d:1,o:0,u:0,dot:false,tie:false,ss:0,se:0,ly:''});
function restsFor(len){const out=[];let r=len;while(r>=1-1e-6){out.push({...blank(),d:0});r-=1}while(r>1e-6){out.push({...blank(),d:0,u:1});r-=.5}return out}
$('ps-panel-in').addEventListener('click',e=>{
  const b=e.target.closest('[data-act]'); if(!b||b.disabled)return;
  const act=b.dataset.act, v=+b.dataset.v; if(act==='close')return closeSheet();
  if(!S.sel) return;
  const {mi,ei,ev}=evAt(S.sel); if(!ev)return closeSheet();
  const M=S.model.measures; let next=S.sel;
  switch(act){
    case 'd': if(ev.k==='dash'){M[mi][ei]={...blank(),d:v}} else {ev.d=v; if(v===0){ev.o=0;ev.ac=0;ev.tie=false}} preview(M[mi][ei]); break;
    case 'o': ev.o=v; preview(ev); break;
    case 'ac': ev.ac=v; preview(ev); break;
    case 'u': ev.u=v; break;
    case 'dot': ev.dot=!ev.dot; break;
    case 'tie': ev.tie=!ev.tie; break;
    case 'arcFrom': { const id=S.sel; closeSheet(); setConnect(true,id); return; }
    case 'arcRemove': { const it=(S.panelArcs||[])[v]; if(it) removeArcSilently(it.p); break; }
    case 'ss': ev.ss=ev.ss?0:1; break;
    case 'se': ev.se=ev.se?0:1; break;
    case 'insNote': M[mi].splice(ei+1,0,ev.k==='note'?{...blank(),d:ev.d,o:ev.o,u:ev.u}:blank()); next=mi+'-'+(ei+1); preview(M[mi][ei+1]); break;
    case 'insDash': M[mi].splice(ei+1,0,{k:'dash'}); next=mi+'-'+(ei+1); break;
    case 'del': M[mi].splice(ei,1); if(!M[mi].length){M.splice(mi,1); next=null} else next=mi+'-'+Math.min(ei,M[mi].length-1); break;
    case 'insMeasure': M.splice(mi+1,0,restsFor(meterLen())); next=(mi+1)+'-0'; break;
    case 'delMeasure': M.splice(mi,1); next=null; if(S.loop==='range'){S.loop='off';S.range=null} break;
    case 'playHere': { build(); const x=S.tl.find(t=>t.id===S.sel); closeSheet(); if(S.loop==='range'&&S.range&&(mi<S.range.from||mi>S.range.to)){S.loop='off';S.range=null;renderScore()} stop(); cancelCountdown(); startPlay(x?x.t:0); return; }
    case 'loopHere': S.loop='range'; S.range={from:mi,to:mi}; closeSheet(); renderScore(); if(S.playing)play(S.mStart[mi]); else {cancelCountdown(); startPlay(S.mStart[mi])} return;
    case 'loopExtend': S.range={from:Math.min(S.range.from,mi),to:Math.max(S.range.to,mi)}; closeSheet(); renderScore(); play(S.mStart[S.range.from]); return;
  }
  commit(); if(next) openSheet(next); else closeSheet();
});

/* ---------- 另存 MusicXML（通用樂譜格式，MuseScore／Finale／Sibelius 都能開） ---------- */
function toMusicXML(){
  const m=S.model.meta, x=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const key=String(m.key||'C').replace(/^1\s*=\s*/,'').trim(), mk=key.match(/^([#♯b♭降升]?)([A-Ga-g])([#♯b♭]?)/)||[0,'','C',''];
  const LET='CDEFGAB', LPC=[0,2,4,5,7,9,11], tl=LET.indexOf(mk[2].toUpperCase()), tpc=parseKey(key);
  const FIFTHS={0:0,7:1,2:2,9:3,4:4,11:5,6:6,1:-5,8:-4,3:-3,10:-2,5:-1};
  const fifths=(/[b♭降]/.test(mk[1]+mk[3])&&tpc===6)?-6:FIFTHS[tpc];
  const base=keyBase(), DIV=8;
  const spell=(ev,midi)=>{ // 依調性拼出音名：第 n 級用調名往上數的字母
    const li=(tl+ev.d-1)%7, pc=((midi%12)+12)%12; let alter=pc-LPC[li]; if(alter>6)alter-=12; if(alter<-6)alter+=12;
    const octave=Math.floor((midi-alter-LPC[li])/12)-1; return {step:LET[li],alter,octave};
  };
  const TYPES=[[4,'whole',0],[3,'half',1],[2,'half',0],[1.5,'quarter',1],[1,'quarter',0],[.75,'eighth',1],[.5,'eighth',0],[.375,'16th',1],[.25,'16th',0],[.125,'32nd',0]];
  const split=q=>{const out=[]; let r=q, g=0; while(r>1e-6&&g++<12){const t=TYPES.find(t=>t[0]<=r+1e-6)||TYPES[TYPES.length-1]; out.push(t); r-=t[0]} return out};
  const [beats,beatType]=(m.meter||'4/4').split('/');
  const creators=[['poet',m.poet],['lyricist',m.lyricist],['composer',m.composer]].filter(c=>c[1]).map(([t,v])=>`<creator type="${t}">${x(v)}</creator>`).join('')+(m.author&&!(m.poet||m.lyricist||m.composer)?`<creator type="composer">${x(m.author)}</creator>`:'');
  let xml=`<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">\n<score-partwise version="4.0"><work><work-title>${x(m.title||'')}</work-title></work><identification>${creators}<encoding><software>譜聲 asheng.fyi/pusheng</software></encoding></identification><part-list><score-part id="P1"><part-name>旋律</part-name></score-part></part-list><part id="P1">`;
  let slurN=0, tieOpen=false; const slurStack=[];
  S.model.measures.forEach((ms,mi)=>{
    xml+=`<measure number="${mi+1}">`;
    if(mi===0) xml+=`<attributes><divisions>${DIV}</divisions><key><fifths>${fifths}</fifths><mode>major</mode></key><time><beats>${beats}</beats><beat-type>${beatType}</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes><direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${m.tempo}</per-minute></metronome></direction-type><sound tempo="${m.tempo}"/></direction>`;
    for(let i=0;i<ms.length;i++){
      const ev=ms[i]; if(ev.k==='dash') continue;
      let q=dur(ev); for(let j=i+1;j<ms.length&&ms[j].k==='dash';j++) q+=1; // 延長線併進這個音
      const parts=split(q);
      if(ev.d===0){parts.forEach(t=>{xml+=`<note><rest/><duration>${Math.round(t[0]*DIV)}</duration><voice>1</voice><type>${t[1]}</type>${t[2]?'<dot/>':''}</note>`}); tieOpen=false; continue}
      const midi=noteMidi(ev,base), sp=spell(ev,midi);
      // 圓滑線：先結束、再開始（和譜面一樣）
      const stops=[], starts=[];
      for(let k=0;k<ev.se;k++){const n=slurStack.pop(); if(n)stops.push(n)}
      for(let k=0;k<ev.ss;k++){const n=(slurN%6)+1; slurN++; slurStack.push(n); starts.push(n)}
      parts.forEach((t,pi)=>{
        const first=pi===0, last=pi===parts.length-1;
        const tStop=first?tieOpen:true, tStart=last?ev.tie:true;
        let nt='';
        if(tStop) nt+='<tied type="stop"/>'; if(tStart) nt+='<tied type="start"/>';
        if(first) stops.forEach(n=>nt+=`<slur type="stop" number="${n}"/>`);
        if(first) starts.forEach(n=>nt+=`<slur type="start" number="${n}"/>`);
        xml+=`<note><pitch><step>${sp.step}</step>${sp.alter?`<alter>${sp.alter}</alter>`:''}<octave>${sp.octave}</octave></pitch><duration>${Math.round(t[0]*DIV)}</duration>${tStop?'<tie type="stop"/>':''}${tStart?'<tie type="start"/>':''}<voice>1</voice><type>${t[1]}</type>${t[2]?'<dot/>':''}${sp.alter?`<accidental>${sp.alter>0?'sharp':'flat'}</accidental>`:''}${nt?`<notations>${nt}</notations>`:''}${first&&ev.ly?`<lyric number="1"><syllabic>single</syllabic><text>${x(ev.ly)}</text></lyric>`:''}</note>`;
      });
      tieOpen=!!ev.tie;
    }
    if(mi===S.model.measures.length-1) xml+='<barline location="right"><bar-style>light-heavy</bar-style></barline>';
    xml+='</measure>';
  });
  return xml+'</part></score-partwise>\n';
}
async function saveMusicXML(){
  const name=(S.model.meta.title||'譜聲').replace(/[\\/:*?"<>|]/g,'').trim()+'.musicxml', text=toMusicXML();
  if(canPick){
    try{const h=await window.showSaveFilePicker({suggestedName:name,types:[{description:'MusicXML 樂譜',accept:{'application/vnd.recordare.musicxml+xml':['.musicxml']}}]});
      const w=await h.createWritable(); await w.write(text); await w.close();
      flashState(`已另存 MusicXML<b>「${esc(h.name)}」</b>`); return}
    catch(e){ if(e&&e.name==='AbortError') return; }
  }
  const blob=new Blob([text],{type:'application/vnd.recordare.musicxml+xml'}), a=document.createElement('a');
  a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href); a.remove()},1500);
  flashState(`已下載 MusicXML<b>「${esc(name)}」</b>`);
}
$('ps-savexml').onclick=saveMusicXML;

/* ---------- 看譜：縮放、全螢幕看整首 ---------- */
S.zoom=Math.min(34,Math.max(10,+lsGet('pusheng.zoom',16)||16));
function applyZoom(px){S.fs=px; $('ps-staff').style.setProperty('--ps-fs',px+'px'); $('ps-zoomval').textContent=Math.round(px/16*100)+'%'; requestAnimationFrame(drawArcs)}
function setZoom(px){S.zoom=Math.min(34,Math.max(10,px)); lsSet('pusheng.zoom',S.zoom); if(root.classList.contains('full'))S.fitOff=true; applyZoom(S.zoom)}
function fitWhole(){ // 找出能讓整首放進畫面的最大字級
  const box=$('ps-sheetbox'), avail=box.clientHeight-parseFloat(getComputedStyle(box).paddingTop)-parseFloat(getComputedStyle(box).paddingBottom)-4; let lo=7,hi=34;
  for(let k=0;k<8;k++){const mid=(lo+hi)/2; applyZoom(mid); if($('ps-sheet').scrollHeight<=avail) lo=mid; else hi=mid}
  applyZoom(Math.floor(lo*10)/10);
}
function updateWorkbarHeight(){root.style.setProperty('--ps-workbar-height',$('ps-workbar').offsetHeight+'px')}
if(window.ResizeObserver)new ResizeObserver(()=>{
  if(root.classList.contains('full')){updateWorkbarHeight();if(!S.fitOff)fitWhole()}
}).observe($('ps-workbar'));
function setFull(on){
  root.classList.toggle('full',on); document.documentElement.classList.toggle('ps-lock',on);
  const fullButton=$('ps-full'), fullLabel=on?'結束全螢幕':'全螢幕';
  fullButton.title=fullLabel;
  fullButton.setAttribute('aria-label',fullLabel);
  fullButton.setAttribute('aria-pressed',on);
  const tp=$('ps-transport'); root.style.setProperty('--ps-tph',tp.offsetHeight+'px');
  S.fitOff=false;
  if(on){updateWorkbarHeight();fitWhole(); try{navigator.wakeLock&&navigator.wakeLock.request('screen').then(l=>{S.wake=l}).catch(()=>{})}catch(e){}}
  else{applyZoom(S.zoom); if(S.wake){S.wake.release().catch(()=>{});S.wake=null}}
}
$('ps-zoomout').onclick=()=>setZoom((S.fs||S.zoom)-2);
$('ps-zoomin').onclick=()=>setZoom((S.fs||S.zoom)+2);
$('ps-full').onclick=()=>setFull(!root.classList.contains('full'));
$('ps-fit').onclick=()=>{if(!root.classList.contains('full'))setFull(true); else{S.fitOff=false; fitWhole()}};
$('ps-undo').onclick=undo; $('ps-redo').onclick=redo;
window.addEventListener('resize',()=>{if(root.classList.contains('full')){root.style.setProperty('--ps-tph',$('ps-transport').offsetHeight+'px'); if(!S.fitOff)fitWhole()}});

/* ---------- 歌曲資訊面板（點譜面抬頭） ---------- */
const METERS=['2/4','3/4','4/4','6/8','3/8','2/2','5/4','12/8'];
function openInfo(){
  if(S.locked){nudgeLock(); return}
  if(S.sel){const o=$('ps-staff').querySelector(`[data-id="${S.sel}"]`); if(o)o.classList.remove('sel'); S.sel=null}
  const m=S.model.meta, k=parseKey(m.key), meters=METERS.includes(m.meter)?METERS:[m.meter,...METERS];
  $('ps-panel-in').innerHTML='<div class="ps-ph"><strong>歌曲資訊</strong><button class="ps-btn ghost" data-act="close" type="button">完成</button></div>'
    +'<div class="ps-form">'
    +`<label class="ps-f wide"><span>歌名</span><input type="text" data-info="title" value="${esc(m.title)}" autocomplete="off"></label>`
    +`<label class="ps-f"><span>調性</span><select data-info="key">${KEYS.map((n,i)=>`<option value="${n.replace('♭','b').replace('♯','#')}" ${i===k?'selected':''}>${keyName(i)}</option>`).join('')}</select></label>`
    +`<label class="ps-f"><span>拍子</span><select data-info="meter">${meters.map(x=>`<option ${x===m.meter?'selected':''}>${x}</option>`).join('')}</select></label>`
    +`<label class="ps-f"><span>作詩</span><input type="text" data-info="poet" value="${esc(m.poet||'')}" autocomplete="off"></label>`
    +`<label class="ps-f"><span>作詞</span><input type="text" data-info="lyricist" value="${esc(m.lyricist||'')}" autocomplete="off"></label>`
    +`<label class="ps-f"><span>作曲</span><input type="text" data-info="composer" value="${esc(m.composer||'')}" autocomplete="off"></label>`
    +(m.author?`<label class="ps-f wide"><span>作者（舊欄位，可清空）</span><input type="text" data-info="author" value="${esc(m.author)}" autocomplete="off"></label>`:'')
    +`<label class="ps-f"><span>原始速度（每分鐘拍數）</span><input type="number" min="30" max="240" inputmode="numeric" data-info="tempo" value="${m.tempo}"></label>`
    +'</div><p class="ps-hint">詩、詞、曲各填各的，沒有的留空。同一個人寫了好幾樣，譜面右邊會把字疊在名字旁邊，像歌本上的「詩／曲」。</p>';
  $('ps-panel').hidden=false; $('ps-scrim').hidden=false;
}
$('ps-panel-in').addEventListener('input',e=>{
  const f=e.target.dataset.info; if(!f) return; const m=S.model.meta; let v=e.target.value;
  if(f==='tempo'){v=Math.min(240,Math.max(30,parseInt(v)||m.tempo)); m.tempo=v; S.bpm=v; updateTransport()}
  else if(f==='key'){m.key=v; updateTransport()} else m[f]=v.replace(/[\r\n]/g,'');
  commit('info:'+f);
});
$('ps-info').onclick=openInfo;
$('ps-shead').addEventListener('click',openInfo);
$('ps-shead').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openInfo()}});

/* ---------- 音色混音面板 ---------- */
function updateMixLabel(){
  const on=Object.keys(INSTR).filter(k=>S.mix[k].on);
  $('ps-mixbtn').textContent='音色：'+(on.length>2?INSTR[on[0]].label+' 等 '+on.length+' 種':on.map(k=>INSTR[k].label).join('＋'));
}
function saveMix(){lsSet('pusheng.mix',S.mix); updateMixLabel()}
function openMix(){
  if(S.sel){const o=$('ps-staff').querySelector(`[data-id="${S.sel}"]`); if(o)o.classList.remove('sel'); S.sel=null}
  let h='<div class="ps-ph"><strong>音色混音</strong><button class="ps-btn ghost" data-act="close" type="button">完成</button></div>'
    +'<p class="ps-hint">勾選要一起演奏的樂器，每個可以分別調音量。勾越多，第一次播放要載入的音色就越多。</p><div class="ps-mix">';
  for(const k in INSTR){const ins=INSTR[k], mx=S.mix[k];
    h+=`<div class="ps-mixrow"><label class="ps-check"><input type="checkbox" data-mix="${k}" ${mx.on?'checked':''}><span>${ins.label}${ins.note?`<small>${ins.note}</small>`:''}</span></label>`
      +`<input type="range" min="0" max="100" step="5" value="${Math.round(mx.vol*100)}" data-vol="${k}" aria-label="${ins.label}音量" ${mx.on?'':'disabled'}>`
      +`<button type="button" class="ps-btn ghost ps-try" data-try="${k}">試聽</button></div>`}
  h+='</div>';
  $('ps-panel-in').innerHTML=h; $('ps-panel').hidden=false; $('ps-scrim').hidden=false;
}
$('ps-panel-in').addEventListener('change',e=>{
  const k=e.target.dataset.mix; if(!k) return;
  S.mix[k].on=e.target.checked;
  if(!Object.values(S.mix).some(x=>x.on)){S.mix[k].on=true; e.target.checked=true; setStatus('至少要留一種音色。')}
  const r=$('ps-panel-in').querySelector(`[data-vol="${k}"]`); if(r) r.disabled=!S.mix[k].on;
  saveMix(); if(ensureCtx()) prepareMix(); if(S.playing) restartAt();
});
$('ps-panel-in').addEventListener('input',e=>{
  const k=e.target.dataset.vol; if(!k) return; S.mix[k].vol=(+e.target.value)/100; saveMix()});
$('ps-panel-in').addEventListener('change',e=>{if(e.target.dataset.vol&&S.playing) restartAt()});
$('ps-panel-in').addEventListener('click',e=>{
  const b=e.target.closest('[data-try]'); if(!b||S.playing)return;
  auditionNote(keyBase(),b.dataset.try,.85);
});

/* 播放列高度供全螢幕看譜使用。 */
if(window.ResizeObserver)new ResizeObserver(()=>{
  root.style.setProperty('--ps-tph',$('ps-transport').offsetHeight+'px');
  if(root.classList.contains('full')&&!S.fitOff)fitWhole();
}).observe($('ps-transport'));

/* ---------- 編輯文字 ---------- */
$('ps-apply').onclick=()=>{
  if(S.locked){nudgeLock(); return}
  const model=parseSong($('ps-src').value);
  S.model=model; if(!model.meta.title)model.meta.title='未命名歌曲';
  S.bpm=model.meta.tempo; commit(); updateTransport();
  $('ps-src').value=S.song.src;
  $('ps-editmsg').innerHTML=`<div class="ps-note ${model.errors.length?'warn':'info'}">${model.errors.length?`已套用，但這些記號看不懂所以略過了：${model.errors.slice(0,12).map(esc).join('　')}`:`已套用，共 ${model.measures.length} 個小節。`}</div>`;
};
$('ps-copy').onclick=async()=>{
  const ta=$('ps-src');
  try{await navigator.clipboard.writeText(ta.value); $('ps-editmsg').innerHTML='<div class="ps-note info">已複製。</div>'}
  catch(e){ta.focus();ta.select(); $('ps-editmsg').innerHTML='<div class="ps-note info">已選取全部文字，請按複製。</div>'}
};

/* ---------- 曲庫 ---------- */
function libItem(s,isSample){
  const cur=S.song&&S.song.id===s.id, meta=parseSong(s.src).meta, n=parseSong(s.src).measures.length;
  const when=s.updatedAt?new Date(s.updatedAt).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'';
  return `<div class="ps-item"><button type="button" class="ps-open" data-open="${esc(s.id)}"><strong>${esc(meta.title||'未命名歌曲')}</strong><span>${keyName(parseKey(meta.key))} · ${esc(meta.meter)} · ${n} 小節${when?' · '+when:''}</span></button>${cur?'<span class="ps-cur">開啟中</span>':''}${isSample?'<span class="ps-tag">範例</span>':`<button type="button" class="ps-btn ghost danger" data-del="${esc(s.id)}">刪除</button>`}</div>`;
}
function renderLib(){
  const mine=[...S.songs].sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
  $('ps-mine').innerHTML=mine.length?mine.map(s=>libItem(s,false)).join(''):'<div class="ps-item ps-muted">還沒有自己的歌。按「新增空白歌曲」，或修改範例，就會存在這裡。</div>';
  $('ps-samples').innerHTML=SAMPLES.map(s=>libItem(s,true)).join('');
}
root.addEventListener('click',e=>{
  const o=e.target.closest('[data-open]');
  if(o){const id=o.dataset.open; const s=S.songs.find(x=>x.id===id)||SAMPLES.find(x=>x.id===id); if(s){loadSong(s);showTab('score');root.scrollIntoView({block:'start'})} return}
  const d=e.target.closest('[data-del]');
  if(d){ if(d.dataset.armed){const id=d.dataset.del; S.songs=S.songs.filter(s=>s.id!==id); lsSet('pusheng.songs',S.songs); if(S.song&&S.song.id===id)loadSong(SAMPLES[0]); renderLib()}
    else{d.dataset.armed='1'; d.textContent='確定刪除？'; setTimeout(()=>{if(d.isConnected){delete d.dataset.armed; d.textContent='刪除'}},3000)} }
});
$('ps-new').onclick=()=>{
  loadSong({id:newId(),sample:false,src:'標題: 新的歌\n調: C\n拍號: 4/4\n作者: \n速度: 80\n1 2 3 4 | 5 - - 0 ||'});
  doSave(); showTab('edit','text');
};

/* ---------- 匯入歌譜檔（MusicXML／.mxl／簡譜文字） ---------- */
async function unzipFirstScore(buf){
  const u=new Uint8Array(buf), dv=new DataView(buf); let e=-1;
  for(let i=u.length-22;i>=Math.max(0,u.length-70000);i--) if(dv.getUint32(i,true)===0x06054b50){e=i;break}
  if(e<0) throw new Error('不是有效的 .mxl 壓縮檔');
  const count=dv.getUint16(e+10,true); let p=dv.getUint32(e+16,true); const files={};
  for(let k=0;k<count;k++){
    if(dv.getUint32(p,true)!==0x02014b50) break;
    const method=dv.getUint16(p+10,true), csize=dv.getUint32(p+20,true), nlen=dv.getUint16(p+28,true), xlen=dv.getUint16(p+30,true), clen=dv.getUint16(p+32,true), off=dv.getUint32(p+42,true);
    const name=new TextDecoder().decode(u.subarray(p+46,p+46+nlen)); files[name]={method,csize,off}; p+=46+nlen+xlen+clen;
  }
  const read=async name=>{const f=files[name]; if(!f) return null; const lo=f.off, start=lo+30+dv.getUint16(lo+26,true)+dv.getUint16(lo+28,true);
    const data=u.slice(start,start+f.csize); if(f.method===0) return new TextDecoder().decode(data);
    if(typeof DecompressionStream==='undefined') throw new Error('這個瀏覽器無法打開 .mxl，請改匯入未壓縮的 .musicxml');
    return await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()};
  let root=null; const container=await read('META-INF/container.xml');
  if(container){const m=container.match(/full-path="([^"]+)"/); if(m) root=m[1]}
  if(!root) root=Object.keys(files).find(n=>!n.startsWith('META-INF')&&/\.(musicxml|xml)$/i.test(n));
  const xml=root&&await read(root); if(!xml) throw new Error('壓縮檔裡找不到樂譜');
  return xml;
}
const STEP={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
const DEG={0:[1,0],1:[1,1],2:[2,0],3:[3,-1],4:[3,0],5:[4,0],6:[4,1],7:[5,0],8:[5,1],9:[6,0],10:[7,-1],11:[7,0]};
function pieces(q){ // 把拍數拆成簡譜的「音＋延長線」寫法
  const tab=[[1.5,0,1],[1,0,0],[.75,1,1],[.5,1,0],[.375,2,1],[.25,2,0],[.125,3,0]], out=[];
  let rem=q, guard=0;
  if(Math.abs(rem-1.5)<1e-3) return [{u:0,dot:true,dash:0}];
  if(rem>=1-1e-3){const n=Math.floor(rem+1e-3); out.push({u:0,dot:false,dash:n-1}); rem-=n}
  while(rem>0.06&&guard++<6){const t=tab.find(x=>x[0]<=rem+1e-3)||tab[tab.length-1]; out.push({u:t[1],dot:!!t[2],dash:0}); rem-=t[0]}
  return out.length?out:[{u:3,dot:false,dash:0}];
}
function musicXmlToSong(xml){
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  if(doc.querySelector('parsererror')) throw new Error('檔案不是有效的 MusicXML');
  const txt=(el,sel)=>{const n=el&&el.querySelector(sel); return n?n.textContent.trim():''};
  const part=doc.querySelector('part'); if(!part) throw new Error('樂譜裡沒有任何聲部');
  const title=txt(doc,'work-title')||txt(doc,'movement-title')||'匯入的歌譜';
  const cr=t=>[...doc.querySelectorAll('creator')].filter(c=>(c.getAttribute('type')||'')===t).map(c=>c.textContent.trim()).filter(Boolean).join('、');
  const poet=cr('poet'), lyricist=cr('lyricist'), composer=cr('composer');
  const author=poet||lyricist||composer?'':[...doc.querySelectorAll('creator')].map(c=>c.textContent.trim()).filter(Boolean).join(' / ');
  let divisions=1, fifths=null, beats=4, beatType=4, tempo=0; const measures=[];
  const tonicOf=f=>((f*7)%12+12)%12;
  for(const m of part.querySelectorAll(':scope > measure')){
    const evs=[];
    for(const el of m.children){
      if(el.tagName==='attributes'){
        const d=txt(el,'divisions'); if(d) divisions=+d||1;
        const f=txt(el,'key fifths'); if(f!==''&&fifths===null) fifths=+f;
        const b=txt(el,'time beats'), bt=txt(el,'time beat-type'); if(b&&!measures.length){beats=+b||4; beatType=+bt||4}
      } else if(el.tagName==='direction'||el.tagName==='sound'){
        const s=el.tagName==='sound'?el:el.querySelector('sound'); if(s&&s.getAttribute('tempo')&&!tempo) tempo=Math.round(+s.getAttribute('tempo'));
      } else if(el.tagName==='note'){
        if(el.querySelector('chord')||el.querySelector('grace')) continue;
        const voice=txt(el,'voice'); if(voice&&voice!=='1') continue;
        const q=(+txt(el,'duration')||0)/divisions; if(!q) continue;
        const ev={k:'note',d:0,ac:0,o:0,u:0,dot:false,tie:false,ss:0,se:0,ly:''};
        if(!el.querySelector('rest')){
          const midi=12*((+txt(el,'pitch octave'))+1)+STEP[txt(el,'pitch step')]+(+txt(el,'pitch alter')||0);
          const tonic=tonicOf(fifths||0), ref=baseFor(tonic), rel=midi-ref, o=Math.floor(rel/12), s=rel-12*o;
          ev.d=DEG[s][0]; ev.ac=DEG[s][1]; ev.o=Math.max(-2,Math.min(2,o));
        }
        const lyric=[...el.querySelectorAll('lyric')].find(l=>(l.getAttribute('number')||'1')==='1'); if(lyric) ev.ly=txt(lyric,'text').replace(/[\s|]/g,'').replace(/^[0-7,'’_.~)）(（\-—]+/,'');
        const ties=[...el.querySelectorAll('tie')].map(t=>t.getAttribute('type'));
        const slurs=[...el.querySelectorAll('notations slur')].map(t=>t.getAttribute('type'));
        const ps=pieces(q);
        ps.forEach((p,i)=>{
          if(ev.d===0){ // 休止符不用延長線，整拍寫成多個 0
            for(let k=0;k<=p.dash;k++) evs.push({...ev,u:p.u,dot:p.dot,ly:''});
            return;
          }
          const n={...ev,u:p.u,dot:p.dot,ly:i===0?ev.ly:'',ss:i===0?slurs.filter(x=>x==='start').length:0,se:i===ps.length-1?slurs.filter(x=>x==='stop').length:0,tie:i<ps.length-1||ties.includes('start')};
          evs.push(n); for(let k=0;k<p.dash;k++) evs.push({k:'dash'});
        });
      }
    }
    if(evs.length) measures.push(evs);
  }
  if(!measures.length) throw new Error('樂譜裡沒有讀到音符');
  const meta={title,poet,lyricist,composer,key:KEYS[tonicOf(fifths||0)].replace('♭','b').replace('♯','#'),meter:beats+'/'+beatType,author,tempo:Math.min(240,Math.max(30,tempo||80))};
  return serialize({meta,measures});
}
async function importFile(file){
  const msg=t=>{$('ps-importmsg').innerHTML=t};
  if(!file) return;
  if(file.size>15e6) return msg('<div class="ps-note warn">檔案太大，請選 15MB 以下的歌譜檔。</div>');
  try{
    const buf=await file.arrayBuffer(); const head=new Uint8Array(buf.slice(0,4));
    let src;
    if(head[0]===0x50&&head[1]===0x4b) src=musicXmlToSong(await unzipFirstScore(buf));
    else{const text=new TextDecoder().decode(buf); src=/<score-(partwise|timewise)/.test(text)?musicXmlToSong(text):text}
    if(/<score-timewise/.test(src)) throw new Error('目前只支援 partwise 格式的 MusicXML');
    const model=parseSong(src); if(!model.measures.length) throw new Error('檔案裡沒有讀到簡譜或音符');
    if(!model.meta.title) model.meta.title=file.name.replace(/\.[^.]+$/,'');
    // 同一首歌（歌名相同）再開一次時，更新原本那首，不在曲庫多一份
    const same=S.songs.find(x=>(x.title||'')===model.meta.title&&!x.sample);
    loadSong({id:same?same.id:newId(),sample:false,src:serialize(model)}); doSave(); S.localDirty=false; updateSaveBtn(); showTab('score'); root.scrollIntoView({block:'start'});
    msg('');
    $('ps-file').value=''; return true;
  }catch(e){msg(`<div class="ps-note warn">開啟失敗：${esc(e.message||'檔案格式看不懂')}。可以開啟簡譜文字檔（.txt）或 MusicXML（.musicxml、.xml、.mxl）。</div>`)}
  $('ps-file').value=''; return false;
}
$('ps-file').onchange=e=>importFile(e.target.files[0]);
/* 存到本機：Chrome／Edge 電腦版可以選位置，之後按「存到本機」直接覆蓋同一個檔案；其他瀏覽器改成下載 */
const canPick=typeof window.showSaveFilePicker==='function'&&window.isSecureContext;
function fileMsg(t,warn){$('ps-importmsg').innerHTML=`<div class="ps-note ${warn?'warn':'info'}">${t}</div>`}
async function saveLocal(asNew){
  flushSave();
  const text=S.song.src+'\n', name=(S.model.meta.title||'譜聲').replace(/[\\/:*?"<>|]/g,'').trim()+'.txt';
  if(canPick){
    try{
      let h=!asNew&&S.fileHandle&&S.fileSong===S.song.id?S.fileHandle:null;
      if(!h) h=await window.showSaveFilePicker({suggestedName:name,types:[{description:'簡譜文字檔',accept:{'text/plain':['.txt']}}]});
      const w=await h.createWritable(); await w.write(text); await w.close();
      S.fileHandle=h; S.fileSong=S.song.id; S.fileName=h.name; S.fileAt=Date.now(); S.fileKind='file'; S.localDirty=false; S.flash=null; updateSaveBtn();
      $('ps-importmsg').innerHTML='';
      return;
    }catch(e){ if(e&&e.name==='AbortError') return; }
  }
  const blob=new Blob([text],{type:'text/plain;charset=utf-8'}), a=document.createElement('a');
  a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href); a.remove()},1500);
  S.fileSong=S.song.id; S.fileName=name; S.fileAt=Date.now(); S.fileKind='download'; S.localDirty=false; S.flash=null; updateSaveBtn();
  $('ps-importmsg').innerHTML='';
}
async function openLocal(){
  if(typeof window.showOpenFilePicker==='function'&&window.isSecureContext){
    try{const [h]=await window.showOpenFilePicker({types:[{description:'歌譜檔',accept:{'text/plain':['.txt'],'application/vnd.recordare.musicxml+xml':['.musicxml','.xml'],'application/vnd.recordare.musicxml':['.mxl']}}]});
      const ok=await importFile(await h.getFile()); if(ok&&/\.txt$/i.test(h.name)){S.fileHandle=h; S.fileSong=S.song.id; S.fileName=h.name; S.fileAt=(await h.getFile()).lastModified; S.fileKind='file'; S.localDirty=false; updateSaveBtn()} return}
    catch(e){ if(e&&e.name==='AbortError') return; }
  }
  $('ps-file').click();
}
function updateSaveBtn(){const b=$('ps-save'); if(b){b.textContent=S.localDirty?'儲存變更到本機':'存到本機'; b.title=S.localDirty?'有修改還沒存成檔案':''} renderSaveState()}
function hhmm(t){return new Date(t).toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit'})}
/* 存檔狀態：一行說清楚「現在存在哪裡」 */
function renderSaveState(){
  const el=$('ps-saved'); if(!el||!S.model)return;
  $('ps-file-info').textContent=(S.model.meta.title||'未命名歌曲')+' · '+S.model.measures.length+' 小節';
  $('ps-file-warning').hidden=!S.draftFail;
  let cls='', html='';
  const linked=S.fileName&&S.fileSong===S.song.id;
  if(S.flash&&Date.now()<S.flash.until){cls=S.flash.cls||'ok'; html=S.flash.html}
  else if(S.draftFail){cls='warn'; html='這個瀏覽器不允許暫存，記得按「存到本機」'}
  else if(linked&&!S.localDirty){cls='ok'; html=`${S.fileKind==='download'?'已下載':'已存到'}<b>「${esc(S.fileName)}」</b> · ${hhmm(S.fileAt)}`}
  else if(linked){cls='dirty'; html=`有修改還沒存進<b>「${esc(S.fileName)}」</b>${S.draftAt?' · 瀏覽器已暫存':''}`}
  else if(S.song.sample){html='範例歌曲 · 一修改就會另存到你的曲庫'}
  else if(S.draftPending){html='暫存中…'}
  else if(S.localDirty){cls='dirty'; html=`還沒存成檔案${S.draftAt?' · 瀏覽器已暫存 '+hhmm(S.draftAt):''}`}
  else if(S.draftAt){html=`暫存在這個瀏覽器 · ${hhmm(S.draftAt)}`}
  el.className='ps-saved '+cls; el.innerHTML=html?`<span>${html}</span>`:'';
}
function flashState(html,cls){
  S.flash={html,cls,until:Date.now()+6000}; renderSaveState();
  clearTimeout(S.flashT); S.flashT=setTimeout(()=>{S.flash=null; renderSaveState()},6100);
}
$('ps-filehelp').onclick=()=>{const h=$('ps-filehint'), b=$('ps-filehelp'); h.hidden=!h.hidden; b.setAttribute('aria-expanded',String(!h.hidden))};
$('ps-save').onclick=()=>saveLocal(false);
$('ps-open').onclick=openLocal;

/* ---------- 分頁 ---------- */
function showTab(tab,mode=S.editMode){
  const editing=tab==='edit', text=editing&&mode==='text', score=tab==='score'||(editing&&!text);
  if(!score&&root.classList.contains('full'))setFull(false);
  if(S.connect&&(!editing||text))setConnect(false);
  if(S.sel)closeSheet();
  S.editMode=mode;
  setLock(!editing);
  $('ps-editor').hidden=!editing;
  $('ps-tools').hidden=!score;
  $('ps-note-actions').hidden=text;
  $('ps-text-actions').hidden=!text;
  $('ps-p-score').hidden=!score;
  $('ps-p-edit').hidden=!text;
  $('ps-p-lib').hidden=tab!=='lib';
  $('ps-edit-toggle').setAttribute('aria-expanded',String(editing));
  $('ps-tab-score').setAttribute('aria-controls',text?'ps-p-edit':'ps-p-score');
  for(const button of root.querySelectorAll('[data-edit-mode]'))button.setAttribute('aria-pressed',String(button.dataset.editMode===mode));
  for(const button of root.querySelectorAll('.ps-tabs button')){
    const selected=button.dataset.tab===(editing?'score':tab);
    button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;
  }
  for(const menu of root.querySelectorAll('.ps-menu[open]'))menu.open=false;
  if(score)requestAnimationFrame(drawArcs);
}
$('ps-editor').addEventListener('click',e=>{
  const button=e.target.closest('[data-edit-mode]');
  if(button)showTab('edit',button.dataset.editMode);
});
$('ps-edit-toggle').onclick=()=>showTab(S.locked?'edit':'score');
root.querySelector('.ps-tabs').addEventListener('click',e=>{const b=e.target.closest('[data-tab]'); if(b)showTab(b.dataset.tab)});

// 功能選單可用鍵盤操作；切換選單或執行一次性動作後收起。
document.addEventListener('click',e=>{
  for(const menu of root.querySelectorAll('.ps-menu[open]')){
    if(!menu.contains(e.target)){menu.open=false;continue}
    if(e.target.closest('#ps-open,#ps-save,#ps-savexml,#ps-filehelp,#ps-cdbtn')){
      menu.open=false;
      menu.querySelector('summary').focus();
    }
  }
});
root.querySelector('.ps-tabs').addEventListener('keydown',e=>{
  const tabs=[...e.currentTarget.querySelectorAll('[role="tab"]')], index=tabs.indexOf(e.target);
  if(index<0||!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return;
  e.preventDefault();
  const next=e.key==='Home'?0:e.key==='End'?tabs.length-1:(index+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
  tabs[next].focus();showTab(tabs[next].dataset.tab);
});
/* ---------- 啟動 ---------- */
S.songs=lsGet('pusheng.songs',[]); if(!Array.isArray(S.songs))S.songs=[];
S.mix=loadMix(); updateMixLabel(); applyZoom(S.zoom);
const last=lsGet('pusheng.last',null);loadSong(S.songs.find(s=>s.id===last)||SAMPLES[0]);
root.classList.add('ready');
if(window.ResizeObserver) new ResizeObserver(()=>drawArcs()).observe($('ps-staff'));
if(document.fonts&&document.fonts.ready) document.fonts.ready.then(drawArcs);
})();
