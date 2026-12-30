{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const M=['tammikuu','helmikuu','maaliskuu','huhtikuu','toukokuu','kesäkuu','heinäkuu','elokuu','syyskuu','lokakuu','marraskuu','joulukuu'];
const nf=new Intl.NumberFormat('fi-FI',{style:'currency',currency:'EUR'}),n0=new Intl.NumberFormat('fi-FI',{maximumFractionDigits:0}),eur=c=>nf.format(c/100);
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`,today=()=>iso(new Date());
const local=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d||1)},fd=(s,y)=>local(s).toLocaleDateString('fi-FI',{weekday:'short',day:'numeric',month:'numeric',...(y&&{year:'numeric'})});
const shift=(ym,n)=>{const d=local(ym+'-01');d.setMonth(d.getMonth()+n);return iso(d).slice(0,7)},dim=ym=>{const[y,m]=ym.split('-').map(Number);return new Date(y,m,0).getDate()},mname=ym=>M[+ym.slice(5)-1],cap=s=>s[0].toUpperCase()+s.slice(1);
const plain=c=>(c/100).toFixed(2).replace('.',','),uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8),clone=o=>JSON.parse(JSON.stringify(o));
const amt=(t,neg)=>{let s=t.replace(/[\s\u00a0€]/g,'').replace('−','-');if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');return(neg?/^-?\d{1,7}(\.\d{1,2})?$/:/^\d{1,7}(\.\d{1,2})?$/).test(s)?Math.round(parseFloat(s)*100):null};
const okDate=d=>/^20\d\d-\d\d-\d\d$/.test(d)&&iso(local(d))===d,pl=(n,a,b)=>`${n} ${n===1?a:b}`;

// --- tallennus: IndexedDB tällä laitteella
let db=null,tx=[],gone={},learn={},cfg={budget:null,cats:CATS,upd:0},last=0,dirty=0;
const openDb=()=>new Promise((y,n)=>{const r=indexedDB.open('kuitit',1);r.onupgradeneeded=()=>['tx','kv','files'].forEach(s=>r.result.createObjectStore(s));r.onsuccess=()=>y(r.result);r.onerror=()=>n(r.error)});
const rd=(s,f)=>new Promise((y,n)=>{const r=f(db.transaction(s).objectStore(s));r.onsuccess=()=>y(r.result);r.onerror=()=>n(r.error)});
// ops: [varasto, avain, arvo | undefined = poista], kaikki tai ei mitään
const wr=ops=>new Promise((y,n)=>{const t=db.transaction(['tx','kv','files'],'readwrite');for(const[s,k,v]of ops)v===undefined?t.objectStore(s).delete(k):t.objectStore(s).put(v,k);t.oncomplete=()=>{ch?.postMessage(1);y()};t.onerror=t.onabort=()=>n(t.error)});
const ch='BroadcastChannel'in self?new BroadcastChannel('kuitit'):null;if(ch)ch.onmessage=()=>pull().then(draw);
async function pull(){const[a,g,l,c,b,d]=await Promise.all([rd('tx',s=>s.getAll()),...['gone','learn','cfg','last','dirty'].map(k=>rd('kv',s=>s.get(k)))]);tx=a;gone=g||{};learn=l||{};cfg=c||{budget:null,cats:CATS,upd:0};last=b||0;dirty=d||0;index()}
let cat={};const index=()=>{cat={};cfg.cats.forEach(m=>m.subs.forEach(s=>cat[s.id]={m,s}))};
async function commit(put=[],del=[],kv={},files=[]){
  const now=Date.now(),g={...gone},ops=[];put=put.map(t=>({...t,upd:now}));
  put.forEach(t=>{delete g[t.id];ops.push(['tx',t.id,t])});del.forEach(id=>{g[id]=now;ops.push(['tx',id,undefined])});
  const k={...kv,gone:g,dirty:dirty||now};Object.entries(k).forEach(([a,b])=>ops.push(['kv',a,b]));files.forEach(f=>ops.push(['files',...f]));
  await wr(ops);const ids=new Set([...put.map(t=>t.id),...del]);tx=[...tx.filter(t=>!ids.has(t.id)),...put];gone=g;dirty=k.dirty;if(kv.learn)learn=kv.learn;if(kv.cfg)cfg=kv.cfg;index();
}
const bad=e=>e?.name==='QuotaExceededError'?'Laitteen tallennustila on täynnä.':'Tallennus ei onnistunut. Yritä uudelleen.';
let tm,un;const toast=(t,fn)=>{clearTimeout(tm);$('tt').textContent=t;un=fn;$('undo').hidden=!fn;$('toast').hidden=false;tm=setTimeout(()=>$('toast').hidden=true,8000)};
$('undo').onclick=async()=>{$('toast').hidden=true;try{await un?.();draw()}catch(e){toast(bad(e))}};

// --- luokittelu
const look=n=>{const k=KEY(n);if(cat[learn[k]?.k])return learn[k].k;
  if(k.length>7)for(const[a,v]of Object.entries(learn))if(cat[v.k]&&Math.abs(a.length-k.length)<2&&a.length>7&&lev(a,k)<=1)return v.k;
  const g=guess(n);return cat[g]?g:null};
const opts=(sel,none='Valitse luokka')=>`<option value="">${none}</option>`+cfg.cats.map(m=>`<optgroup label="${esc(m.name)}">${m.subs.map(s=>`<option value="${esc(s.id)}"${s.id===sel?' selected':''}>${esc(s.name)}</option>`).join('')}</optgroup>`).join('');
const K=i=>cat[i.k]?i.k:null,tsum=t=>sumI(t.items);

// --- näkymä
let ym=today().slice(0,7),fil=null,shown=60,pts=[];
const inF=i=>!fil||(fil.s!==undefined?K(i)===fil.s:cat[i.k]?.m.id===fil.m);
function draw(){
  const now=today(),cur=now.slice(0,7),mine=tx.filter(t=>t.date.startsWith(ym)),tot=mine.reduce((a,t)=>a+tsum(t),0),B=cfg.budget;
  $('month').textContent=cap(mname(ym))+' '+ym.slice(0,4);$('total').textContent=eur(tot);
  let l='';if(B){const r=B-tot;l=r<0?`Budjetti ylittyi ${eur(-r)}`:`Budjetista jäljellä ${eur(r)}`;if(ym===cur&&r>0)l+=`, eli ${eur(Math.floor(r/(dim(ym)-+now.slice(8)+1)))} päivässä`}$('left').textContent=l;
  const pm=shift(ym,-1),lim=ym===cur?now.slice(8):'31',upto=m=>tx.filter(t=>t.date.startsWith(m)&&t.date.slice(8)<=lim).reduce((a,t)=>a+tsum(t),0),df=upto(ym)-upto(pm);
  $('cmp').textContent=ym>cur||!tx.some(t=>t.date.startsWith(pm))?'':(df?`${eur(Math.abs(df))} ${df>0?'enemmän':'vähemmän'} kuin`:'Saman verran kuin')+` ${mname(pm)}ssa${ym===cur?' samaan päivään mennessä':''}`;
  const by={},bm={};mine.forEach(t=>t.items.forEach(i=>{const k=K(i),m=k?cat[k].m.id:'';by[k||'']=(by[k||'']||0)+i.c;bm[m]=(bm[m]||0)+i.c}));
  const mx=Math.max(1,...Object.values(bm)),row=(c,m,s,n,v,on)=>`<button class="cat ${c}" data-m="${esc(m)}"${s!==undefined?` data-s="${esc(s)}"`:''} aria-pressed="${on}"><span>${esc(n)}</span><span>${eur(v)}</span><i style="width:${Math.max(0,v)/mx*100}%"></i></button>`;
  $('bycat').innerHTML=Object.entries(bm).sort((a,b)=>b[1]-a[1]).map(([m,v])=>{if(!m)return row('m','','','Luokittelematta',v,fil?.s===null);const c=cfg.cats.find(c=>c.id===m);
    return row('m',m,undefined,c.name,v,fil?.m===m&&fil.s===undefined)+`<div class="subs">${c.subs.filter(s=>by[s.id]!==undefined).sort((a,b)=>by[b.id]-by[a.id]).map(s=>row('',m,s.id,s.name,by[s.id],fil?.s===s.id)).join('')}</div>`}).join('')||'<p class="empty">Luokat näkyvät täällä, kun lisäät kuukauden ensimmäisen kuitin.</p>';
  const ms=[-5,-4,-3,-2,-1,0].map(n=>shift(ym,n)),vs=ms.map(m=>tx.filter(t=>t.date.startsWith(m)).reduce((a,t)=>a+t.items.filter(inF).reduce((x,i)=>x+i.c,0),0)),mm=Math.max(...vs,1),nz=vs.filter(v=>v);
  const fn=fil?(fil.s===null?'Luokittelematta':fil.s!==undefined?cat[fil.s]?.s.name:cfg.cats.find(c=>c.id===fil.m)?.name):'';
  $('avg').textContent=[fn,nz.length>1?`Keskimäärin ${eur(Math.round(nz.reduce((a,b)=>a+b)/nz.length))} kuukaudessa`:''].filter(Boolean).join('. ');
  $('cols').innerHTML=ms.map((m,i)=>`<button data-m="${m}" aria-current="${m===ym}" aria-label="${mname(m)} ${m.slice(0,4)}, ${eur(vs[i])}">${vs[i]?n0.format(vs[i]/100)+' €':''}<i style="height:${Math.max(0,vs[i])/mm*125}px"></i><b>${mname(m).slice(0,-3).slice(0,5)}</b></button>`).join('');
  queue();list(mine,fn);chart();
  const old=dirty&&Date.now()-dirty>14*864e5;$('note').hidden=!old;$('ntext').textContent=old?'Uusimmista kuluista ei ole varmuuskopiota.':'';
}
function queue(){
  const g=new Map();tx.forEach(t=>t.items.forEach(i=>{if(K(i))return;const k=KEY(i.n),q=g.get(k)||{n:i.n,c:0,z:0};q.c+=i.c;q.z++;g.set(k,q)}));
  const a=[...g].sort((x,y)=>y[1].c-x[1].c);$('queue').hidden=!a.length;
  $('qrows').innerHTML=a.slice(0,12).map(([k,q])=>`<div class="q"><span>${esc(q.n)}${q.z>1?` (${q.z} krt)`:''}</span><b>${eur(q.c)}</b><select data-k="${esc(k)}" aria-label="Luokka: ${esc(q.n)}">${opts()}</select></div>`).join('');$('qmore').textContent=a.length>12?`Ja ${a.length-12} muuta.`:'';
}
$('qrows').onchange=async e=>{const k=e.target.dataset.k,v=e.target.value;if(!v)return;const old=tx.filter(t=>t.items.some(i=>!K(i)&&KEY(i.n)===k)),ol=learn;
  try{await commit(old.map(t=>({...t,items:t.items.map(i=>!K(i)&&KEY(i.n)===k?{...i,k:v}:i)})),[],{learn:{...learn,[k]:{k:v,t:Date.now()}}});draw();toast(`Muistetaan: ${cat[v].s.name}`,()=>commit(old,[],{learn:ol}))}catch(x){toast(bad(x))}};
function list(mine,fn){
  const q=$('q').value.trim().toLowerCase();let a=q?tx:mine,h='';$('unf').hidden=!fil;
  a=[...a].sort((x,y)=>y.date.localeCompare(x.date)||y.at-x.at);
  if(q||fil){ // tuotetaso
    let r=a.flatMap(t=>t.items.filter(i=>(q||inF(i))&&(!q||(i.n+' '+t.shop+' '+(cat[i.k]?.s.name||'')).toLowerCase().includes(q))).map(i=>({t,i})));
    $('ltitle').textContent=(q?`Haku: ${pl(r.length,'rivi','riviä')}, `:fn+', ')+eur(r.reduce((s,x)=>s+x.i.c,0));$('more').hidden=r.length<=shown;
    h=r.slice(0,shown).map(({t,i})=>`<button class="exp" data-id="${esc(t.id)}"><span>${esc(i.n)}<small>${esc(t.shop&&t.shop!==i.n?t.shop+', ':'')}${fd(t.date,q)}${q?', '+esc(cat[i.k]?.s.name||'Luokittelematta'):''}</small></span><b>${eur(i.c)}</b></button>`).join('');
  }else{$('ltitle').textContent='Ostokset';$('more').hidden=a.length<=shown;
    h=a.slice(0,shown).map(t=>`<button class="exp" data-id="${esc(t.id)}"><span>${esc(t.shop||t.items[0]?.n||'Ostos')}<small>${fd(t.date)}, ${t.items.length>1?pl(t.items.length,'tuote','tuotetta'):esc(cat[t.items[0]?.k]?.s.name||'Luokittelematta')}</small></span><b>${eur(tsum(t))}</b></button>`).join('')}
  $('list').innerHTML=h||`<p class="empty">${q?'Haulla ei löytynyt mitään.':'Ei vielä ostoksia tässä kuussa. Aloita lisäämällä kuitti.'}</p>`;
}
function chart(){
  const s=$('svg'),W=s.clientWidth,H=s.clientHeight;if(!W)return;const cur=today().slice(0,7),mine=tx.filter(t=>t.date.startsWith(ym)),N=dim(ym),B=cfg.budget||0,end=Math.max(ym<cur?N:ym===cur?+today().slice(8):0,...mine.map(t=>+t.date.slice(8)));
  const d=Array(N+1).fill(0);mine.forEach(t=>d[+t.date.slice(8)]+=tsum(t));let t=0;const cum=[];for(let i=1;i<=end;i++)cum.push(t+=d[i]);
  const top=Math.max(...cum,B,1)*1.08,y=v=>H-24-Math.max(0,v)/top*(H-48),x=i=>6+(i-1)/(N-1)*(W-12);pts=cum.map((v,i)=>({x:x(i+1),y:y(v),v,i:i+1,d:d[i+1]}));
  const p=pts.map(q=>q.x.toFixed(1)+' '+q.y.toFixed(1)).join('L'),e=pts.at(-1);s.setAttribute('viewBox',`0 0 ${W} ${H}`);s.setAttribute('aria-label',`Kulujen kertymä päivittäin, yhteensä ${eur(t)}${B?`, budjetti ${eur(B)}`:''}`);
  s.innerHTML=`<path d="M0 ${H-24}H${W}" stroke="var(--on)" opacity=".4"/>`+[1,8,15,22,N].map((i,k)=>`<text x="${k===0?0:k===4?W:x(i)}" y="${H-5}" text-anchor="${k===0?'start':k===4?'end':'middle'}">${i}.${+ym.slice(5)}.</text>`).join('')+(B?`<path d="M0 ${y(B)}H${W}" stroke="var(--on)" stroke-width="1.5" stroke-dasharray="6 4"/><text x="0" y="${y(B)-7}">Budjetti ${eur(B)}</text>`:'')
  +(e&&t?`<path d="M${p}L${e.x} ${H-24}L${pts[0].x} ${H-24}Z" fill="var(--on)" opacity=".1"/><path d="M${p}" fill="none" stroke="var(--on)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${e.x}" cy="${e.y}" r="6" fill="var(--acc)" stroke="var(--sky)" stroke-width="2"/>`:'')+`<g id="cross" visibility="hidden"><path d="M0 0V${H-24}" stroke="var(--on)"/><circle r="5" fill="var(--on)" stroke="var(--sky)" stroke-width="2"/></g>`;$('tip').hidden=true;
}
$('svg').onpointermove=$('svg').onpointerdown=ev=>{if(!pts.length)return;const r=$('svg').getBoundingClientRect(),X=ev.clientX-r.left,q=pts.reduce((a,b)=>Math.abs(b.x-X)<Math.abs(a.x-X)?b:a),g=$('cross'),T=$('tip');g.setAttribute('visibility','visible');g.setAttribute('transform',`translate(${q.x} 0)`);g.lastChild.setAttribute('cy',q.y);
  T.textContent=`${q.i}.${+ym.slice(5)}. kulut ${eur(q.d)}, kertynyt ${eur(q.v)}`;T.hidden=false;T.style.left=Math.max(0,Math.min(r.width-T.offsetWidth,q.x-T.offsetWidth/2))+'px'};
$('svg').onpointerleave=()=>{$('tip').hidden=true;$('cross')?.setAttribute('visibility','hidden')};
new ResizeObserver(chart).observe($('svg'));
const go=m=>{ym=m;shown=60;draw()};$('prev').onclick=()=>go(shift(ym,-1));$('next').onclick=()=>go(shift(ym,1));
$('cols').onclick=e=>{const b=e.target.closest('button');if(b)go(b.dataset.m)};
$('bycat').onclick=e=>{const b=e.target.closest('button');if(!b)return;const{m,s}=b.dataset,f=!m?{s:null}:s!==undefined?{m,s}:{m};fil=JSON.stringify(f)===JSON.stringify(fil)?null:f;$('q').value='';shown=60;draw();$('bycat').querySelector('[aria-pressed=true]')?.focus()};
$('unf').onclick=()=>{fil=null;draw()};$('q').oninput=()=>{fil=null;shown=60;draw()};$('more').onclick=()=>{shown+=100;draw()};
$('list').onclick=e=>{const b=e.target.closest('.exp'),t=b&&tx.find(t=>t.id===b.dataset.id);if(t)edit(clone(t),{saved:t})};

// --- käsin lisäys
let touched=false;$('mcat').onchange=()=>touched=true;$('mwhat').oninput=()=>{if(!touched)$('mcat').value=look($('mwhat').value)||''};
$('man').onsubmit=async e=>{e.preventDefault();const c=amt($('mamt').value),n=$('mwhat').value.trim(),k=$('mcat').value,d=$('mdate').value||today(),er=!c?'Kirjoita summa, esimerkiksi 12,50.':!k?'Valitse luokka.':!okDate(d)?'Tarkista päivä.':'';$('merr').textContent=er;$('merr').hidden=!er;if(er)return;
  const id=uid(),t={id,date:d,shop:n||cat[k].s.name,src:'kasin',ref:'',at:Date.now(),items:[{n:n||cat[k].s.name,c,k}]},lk=n&&look(n)!==k?{learn:{...learn,[KEY(n)]:{k,t:Date.now()}}}:{};
  try{await commit([t],[],lk);$('man').reset();touched=false;go(d.slice(0,7));toast(eur(c)+' tallennettu',()=>commit([],[id]))}catch(x){$('merr').textContent=bad(x);$('merr').hidden=false}};

// --- kuittien tuonti
let drafts=[],run=0,files=[];
const isPdf=f=>/\.pdf$/i.test(f.name)||f.type==='application/pdf';
$('bfile').onclick=()=>$('file').click();$('bcam').onclick=()=>$('cam').click();
for(const i of['file','cam'])$(i).onchange=()=>{const f=[...$(i).files];$(i).value='';begin(f)};
function begin(fs){if(!fs.length||document.querySelector('dialog[open]'))return;files=fs;drafts=[];$('idr').innerHTML='';$('isave').hidden=true;$('iclose').textContent='Peruuta';$('dimp').showModal();
  const many=fs.length>1&&fs.every(f=>!isPdf(f));$('iask').hidden=!many;$('iprog').hidden=many;$('icnt').textContent=fs.length;if(!many)read(fs.map(f=>[f]))}
$('isep').onclick=()=>read(files.map(f=>[f]));$('ijoin').onclick=()=>read([files]);
const mkDraft=(p,src)=>({id:uid(),date:p.date||'',shop:p.shop||'',src,ref:p.ref||'',total:p.total,at:Date.now(),items:p.items.map(i=>({...i,k:look(i.n)}))});
async function small(f){try{const c=await imgCanvas(f),k=Math.min(1,1600/Math.max(c.width,c.height)),o=document.createElement('canvas');o.width=c.width*k;o.height=c.height*k;o.getContext('2d').drawImage(c,0,0,o.width,o.height);return await new Promise(y=>o.toBlob(b=>y(b||f),'image/jpeg',.75))}catch{return f}}
async function read(groups){
  const me=++run;$('iask').hidden=true;$('iprog').hidden=false;
  for(const[g,fs]of groups.entries()){const parts=[];let err='';
    for(const[j,f]of fs.entries()){const base=`Luetaan ${f.name}${groups.length>1?` (${g+1}/${groups.length})`:fs.length>1?` (${j+1}/${fs.length})`:''}`;$('ist').textContent=base;$('ibar').max=groups.length*fs.length;$('ibar').value=g*fs.length+j;
      try{if(!isPdf(f)&&!f.type.startsWith('image/'))throw{msg:'tiedosto ei ole PDF tai kuva'};const say=t=>{if(me===run)$('ist').textContent=`${base}, ${t}`};parts.push(await(isPdf(f)?readPdf(f,say):readImage(f,say)))}
      catch(e){console.error(e);err=e?.msg||(e?.name==='PasswordException'?'PDF on suojattu salasanalla':'tiedostoa ei voitu lukea')}
      if(me!==run)return}
    const p=parts.length?joinParts(parts):{items:[],total:null};
    drafts.push({t:mkDraft(p,'kuitti'),files:fs,err,on:false});flag();showDrafts();
  }
  $('ibar').value=$('ibar').max;$('iprog').hidden=true;$('iclose').textContent='Hylkää';showDrafts(true);
}
const twin=t=>tx.find(o=>o.id!==t.id&&((t.ref&&o.ref===t.ref&&o.date===t.date)||(o.date===t.date&&tsum(o)===tsum(t)&&t.items.length>0&&(o.items.length===t.items.length||o.src==='kasin'))));
const sound=t=>t.items.length>0&&t.total!=null&&tsum(t)===t.total&&okDate(t.date)&&t.date<=today();
function flag(){drafts.forEach((d,i)=>{d.dup=twin(d.t)||drafts.slice(0,i).find(o=>o.t.date===d.t.date&&tsum(o.t)===tsum(d.t)&&d.t.items.length&&o.t.items.length===d.t.items.length)?.t;if(!d.set)d.on=sound(d.t)&&!d.dup})}
function showDrafts(done){
  $('idr').innerHTML=drafts.map((d,i)=>{const t=d.t,s=tsum(t),n0=t.items.filter(x=>!K(x)).length,w=d.err&&!t.items.length?cap(d.err)+'.':!t.items.length?'Tuotteita ei löytynyt. Kokeile tarkempaa kuvaa tai täytä itse.':t.total==null?'Loppusummaa ei löytynyt, tarkista.':s!==t.total?`Rivit ${eur(s)}, kuitissa ${eur(t.total)}. Tarkista.`:!okDate(t.date)?'Päivä puuttuu.':t.date>today()?'Päivä on tulevaisuudessa.':'';
    return `<div class="dr" data-i="${i}"><input type="checkbox" aria-label="Tallenna tämä kuitti"${d.on?' checked':''}${t.items.length&&okDate(t.date)?'':' disabled'}><span>${esc(t.shop||d.files[0].name)}<small>${okDate(t.date)?fd(t.date,1)+', ':''}${pl(t.items.length,'tuote','tuotetta')}, ${eur(s)}${n0?`, ${n0} ilman luokkaa`:''}</small>${w?`<small class="w">${esc(w)}</small>`:t.items.length?'<small>Summa täsmää kuittiin.</small>':''}${d.dup?`<small class="w">Tämä näyttää olevan jo tallennettu (${esc(d.dup.shop)}, ${fd(d.dup.date,1)}).</small>`:''}</span><button type="button" class="line">Tarkista</button></div>`}).join('');
  const a=drafts.filter(d=>d.on);$('isave').hidden=!done&&$('isave').hidden;$('isave').disabled=!a.length;$('isave').textContent=`Tallenna ${pl(a.length,'kuitti','kuittia')}`;
}
$('idr').onchange=e=>{const d=drafts[e.target.closest('.dr').dataset.i];d.on=e.target.checked;d.set=true;showDrafts()};
$('idr').onclick=e=>{if(!e.target.closest('button'))return;const d=drafts[e.target.closest('.dr').dataset.i];edit(clone(d.t),{draft:d})};
const closeImp=()=>{run++;drafts=[];files=[];$('dimp').close()};$('iclose').onclick=closeImp;$('dimp').oncancel=e=>{if(drafts.length)e.preventDefault();else run++};
$('isave').onclick=async()=>{const a=drafts.filter(d=>d.on);if(!a.length)return;$('isave').disabled=true;
  try{const f=[];for(const d of a)f.push([d.t.id,await Promise.all(d.files.map(x=>isPdf(x)?new Blob([x],{type:'application/pdf'}):small(x)))]);
    const ts=a.map(({t})=>{const{total,...o}=t;return o});
    try{await commit(ts,[],{},f)}catch(e){if(e?.name!=='QuotaExceededError')throw e;await commit(ts)}
    const rest=drafts.filter(d=>!d.on);navigator.storage?.persist?.();
    if(rest.length){drafts=rest;flag();showDrafts(true)}else closeImp();
    fil=null;$('q').value='';go(ts.map(t=>t.date).sort().at(-1).slice(0,7));toast(`${pl(ts.length,'kuitti','kuittia')} tallennettu`,()=>commit([],ts.map(t=>t.id),{},ts.map(t=>[t.id,undefined])));
  }catch(e){toast(bad(e));showDrafts()}};
let dc=0;const hasF=e=>e.dataTransfer?.types.includes('Files');
addEventListener('dragenter',e=>{if(hasF(e)){dc++;$('over').hidden=false}});addEventListener('dragleave',e=>{if(hasF(e)&&--dc<=0){dc=0;$('over').hidden=true}});addEventListener('dragover',e=>{if(hasF(e))e.preventDefault()});
addEventListener('drop',e=>{dc=0;$('over').hidden=true;if(e.dataTransfer?.files.length){e.preventDefault();begin([...e.dataTransfer.files])}});
addEventListener('paste',e=>{if(e.clipboardData?.files.length){e.preventDefault();begin([...e.clipboardData.files])}});

// --- ostoksen muokkaus (sama ikkuna tuonnille ja tallennetuille)
let E=null,ctx=null,turn=0,urls=[];
function edit(t,c){E=t;ctx=c;turn=0;if(c.saved)E.total=tsum(E);$('eti').textContent=c.saved?'Muokkaa ostosta':'Tarkista kuitti';$('edel').hidden=!c.saved;$('eerr').hidden=true;$('epic').hidden=true;$('epic').innerHTML='';$('ebox').className='ed';
  const im=c.draft&&c.draft.files.every(f=>!isPdf(f));$('eturn').hidden=!(im&&c.draft.files.length===1);$('eorig').hidden=true;fillE();$('ded').showModal();
  if(c.draft)pic(c.draft.files,c);else rd('files',s=>s.get(t.id)).then(f=>{if(f&&ctx===c){$('eorig').hidden=false;$('eorig').onclick=()=>{$('eorig').hidden=true;pic(f,c)}}}).catch(()=>{})}
async function pic(fs,c){const b=$('epic');b.innerHTML='';b.hidden=false;$('ebox').className='ed pic';
  for(const f of fs){try{if(f.type==='application/pdf'||isPdf({name:f.name||'',type:f.type})){const d=await openPdf(f);for(let i=1;i<=d.numPages;i++){const v=await pageCanvas(d,i,900);if(ctx===c)b.append(v)}}else{const m=new Image;m.alt='Kuitin kuva';m.src=URL.createObjectURL(f);urls.push(m.src);if(ctx===c)b.append(m)}}catch{if(ctx===c)b.append('Alkuperäistä ei voitu näyttää.')}}}
function fillE(){$('eshop').value=E.shop;$('edate').value=E.date;$('etot').value=E.total==null?'':plain(E.total);rowsE()}
const rowE=(x,i)=>`<div class="it" data-i="${i}"><input data-f="n" id="en${i}" value="${esc(x.n)}" maxlength="80" aria-label="Tuote"><input class="a" data-f="c" id="ec${i}" inputmode="text" value="${x.c==null?'':plain(x.c)}" aria-label="Hinta"><select data-f="k" id="ek${i}" class="${K(x)?'':'no'}" aria-label="Luokka">${opts(x.k)}</select><button type="button" class="ic" aria-label="Poista rivi"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>`;
const rowsE=()=>{$('eits').innerHTML=E.items.map(rowE).join('');sumE()};
function sumE(){const s=E.items.reduce((a,i)=>a+(i.c||0),0),d=E.total==null?0:E.total-s;$('esum').textContent=E.total==null?`Rivit yhteensä ${eur(s)}. Loppusumma puuttuu.`:d?`Rivit yhteensä ${eur(s)}, erotus loppusummaan ${eur(d)}.`:`Rivit yhteensä ${eur(s)}, täsmää loppusummaan.`;$('esum').className=d||E.total==null?'err':'';$('ediff').hidden=!d}
$('eits').onchange=e=>{const i=E.items[e.target.closest('.it').dataset.i],f=e.target.dataset.f,v=e.target.value;
  if(f==='c'){const c=amt(v,true);if(c!=null)i.c=c;e.target.value=i.c==null?'':plain(i.c)}
  else if(f==='n'){i.n=v.trim();if(!K(i)&&i.n){i.k=look(i.n);const s=e.target.parentNode.querySelector('select');s.value=i.k||'';s.className=i.k?'':'no'}}
  else{i.k=v||null;i.man=true;e.target.className=v?'':'no'}sumE()};
$('eits').onclick=e=>{const b=e.target.closest('button');if(b){E.items.splice(b.parentNode.dataset.i,1);rowsE()}};
$('eshop').onchange=()=>E.shop=$('eshop').value.trim();$('edate').onchange=()=>E.date=$('edate').value;$('etot').onchange=()=>{const v=$('etot').value.trim();E.total=v?amt(v,true)??E.total:null;$('etot').value=E.total==null?'':plain(E.total);sumE()};
const addE=x=>{E.items.push(x);rowsE();$('en'+(E.items.length-1)).focus()};
$('eadd').onclick=()=>addE({n:'',c:null,k:null});$('ediff').onclick=()=>addE({n:'Erotus',c:E.total-E.items.reduce((a,i)=>a+(i.c||0),0),k:null});
$('eturn').onclick=async()=>{const c=ctx;turn=(turn+1)%4;$('eturn').disabled=true;$('eerr').hidden=true;try{const p=await readImage(c.draft.files[0],t=>{if(ctx===c)$('esum').textContent=`Luetaan uudelleen, ${t}`},turn);if(ctx===c){E={...mkDraft(p,'kuitti'),id:E.id};$('epic').innerHTML='';$('epic').append(await imgCanvas(c.draft.files[0],turn));fillE()}}catch{if(ctx===c){$('eerr').textContent='Kuvaa ei voitu lukea.';$('eerr').hidden=false;sumE()}}$('eturn').disabled=false};
const closeE=()=>{ctx=null;urls.splice(0).forEach(u=>URL.revokeObjectURL(u));$('epic').innerHTML='';$('ded').close()};$('ecancel').onclick=closeE;$('ded').oncancel=e=>{e.preventDefault();closeE()};
$('eform').onsubmit=async e=>{e.preventDefault();document.activeElement?.blur();
  E.items=E.items.filter(i=>i.n||i.c);const er=!E.items.length?'Lisää ainakin yksi rivi.':E.items.some(i=>i.c==null)?'Täytä jokaisen rivin hinta.':!okDate(E.date)?'Tarkista päivä.':'';$('eerr').textContent=er;$('eerr').hidden=!er;if(er)return;
  E.items.forEach(i=>i.n||='Tuote');const nl={...learn};E.items.forEach(i=>{if(i.man&&i.k&&i.n!=='Tuote'&&i.n!=='Erotus')nl[KEY(i.n)]={k:i.k,t:Date.now()};delete i.man});
  try{if(ctx.draft){if(JSON.stringify(nl)!==JSON.stringify(learn))await commit([],[],{learn:nl});ctx.draft.t=E;drafts.forEach(d=>d.t.items.forEach(i=>{if(!K(i))i.k=look(i.n)}));ctx.draft.set=true;flag();ctx.draft.on=true;closeE();showDrafts();draw()}
    else{const old=ctx.saved,{total,...t}=E,ol=learn;await commit([t],[],{learn:nl});closeE();draw();toast('Muutokset tallennettu',()=>commit([old],[],{learn:ol}))}}catch(x){$('eerr').textContent=bad(x);$('eerr').hidden=false}};
$('edel').onclick=async()=>{const t=ctx.saved;try{const f=await rd('files',s=>s.get(t.id));await commit([],[t.id],{},[[t.id,undefined]]);closeE();draw();toast('Ostos poistettu',()=>commit([t],[],{},f?[[t.id,f]]:[]))}catch(x){$('eerr').textContent=bad(x);$('eerr').hidden=false}};

// --- asetukset, varmuuskopio
let sc=[];const X='<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const drawS=()=>$('scats').innerHTML=sc.map((m,i)=>`<div class="ce" style="margin-top:16px"><input data-i="${i}" id="sm${i}" value="${esc(m.name)}" maxlength="40" aria-label="Yläluokka" style="font-weight:600"><button type="button" class="ic" data-x="${i}" aria-label="Poista ${esc(m.name)}">${X}</button></div>`+m.subs.map((s,j)=>`<div class="ce s"><input data-i="${i}" data-j="${j}" id="sm${i}-${j}" value="${esc(s.name)}" maxlength="40" aria-label="Alaluokka"><button type="button" class="ic" data-x="${i}" data-y="${j}" aria-label="Poista ${esc(s.name)}">${X}</button></div>`).join('')+`<div class="ce s"><button type="button" class="line" data-a="${i}">Lisää alaluokka</button></div>`).join('');
$('gear').onclick=()=>{sc=clone(cfg.cats);$('sbud').value=cfg.budget?plain(cfg.budget):'';$('serr').hidden=true;$('slast').textContent=last?`Viimeisin varmuuskopio ${new Date(last).toLocaleDateString('fi-FI')}.`:'Varmuuskopiota ei ole vielä tallennettu.';drawS();$('dset').showModal()};
$('scats').onchange=e=>{const{i,j}=e.target.dataset,o=j===undefined?sc[i]:sc[i].subs[j];o.name=e.target.value.trim()||o.name;e.target.value=o.name};
$('scats').onclick=e=>{const b=e.target.closest('button');if(!b)return;const{x,y,a}=b.dataset;if(a!==undefined){sc[a].subs.push({id:'o'+uid(),name:'Uusi luokka'});drawS();$(`sm${a}-${sc[a].subs.length-1}`).select()}else{y===undefined?sc.splice(x,1):sc[x].subs.splice(y,1);drawS()}};
$('caddm').onclick=()=>{sc.push({id:'o'+uid(),name:'Uusi yläluokka',subs:[{id:'o'+uid(),name:'Yleinen'}]});drawS();$('sm'+(sc.length-1)).select()};
$('sclose').onclick=()=>$('dset').close();
$('sform').onsubmit=async e=>{e.preventDefault();document.activeElement?.blur();const v=$('sbud').value.trim(),b=v?amt(v):null,er=v&&b==null?'Kirjoita budjetti numeroina, esimerkiksi 1500.':!sc.some(m=>m.subs.length)?'Jätä ainakin yksi luokka.':'';$('serr').textContent=er;$('serr').hidden=!er;if(er)return;
  try{await commit([],[],{cfg:{budget:b||null,cats:sc,upd:Date.now()}});fil=null;$('dset').close();$('mcat').innerHTML=opts();draw();toast('Asetukset tallennettu')}catch(x){$('serr').textContent=bad(x);$('serr').hidden=false}};
async function give(name,text,type){const f=new File([text],name,{type});
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]});return true}catch(e){if(e.name==='AbortError')return false}}
  const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);return true}
// salaus: PBKDF2 + AES-GCM selaimen omilla työkaluilla
const b64=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)},un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),IT=600000;
const mkKey=async(pw,salt,it)=>crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:it},await crypto.subtle.importKey('raw',new TextEncoder().encode(pw.normalize('NFC')),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
async function lock(text,pw){const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));return JSON.stringify({app:'kuitit',enc:1,it:IT,salt:b64(salt),iv:b64(iv),data:b64(new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await mkKey(pw,salt,IT),new TextEncoder().encode(text))))})}
const unlock=async(o,pw)=>new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(o.iv)},await mkKey(pw,un64(o.salt),Math.min(5e6,+o.it||IT)),un64(o.data)));
// kysy salasana; act(salasana | null) palauttaa virhetekstin tai tyhjän
function askPw(save,act){
  $('pti').textContent=save?'Suojaa varmuuskopio':'Avaa varmuuskopio';$('ptx').textContent=save?'Tarvitset salasanan, kun avaat kopion toisella laitteella. Kirjoita se muistiin: unohtunutta salasanaa ei voi palauttaa.':'Kirjoita salasana, jonka annoit kopiota tallentaessasi.';
  $('pl2').hidden=$('pno').hidden=!save;$('pok').textContent=save?'Tallenna salattuna':'Avaa';$('pw1').autocomplete=save?'new-password':'current-password';$('pw1').value=$('pw2').value='';$('perr').hidden=true;
  const run=async pw=>{$('pok').disabled=$('pno').disabled=true;let e;try{e=await act(pw)}catch(x){console.error(x);e='Ei onnistunut. Yritä uudelleen.'}$('pok').disabled=$('pno').disabled=false;if(e){$('perr').textContent=e;$('perr').hidden=false}else $('dpw').close()};
  $('pform').onsubmit=e=>{e.preventDefault();const a=$('pw1').value,er=save&&a.length<8?'Käytä vähintään 8 merkkiä.':save&&a!==$('pw2').value?'Salasanat eivät ole samat.':!a?'Kirjoita salasana.':'';$('perr').textContent=er;$('perr').hidden=!er;if(!er)run(a)};
  $('pno').onclick=()=>run(null);$('dpw').showModal()}
$('pcancel').onclick=()=>$('dpw').close();$('dpw').onclose=()=>{$('pw1').value=$('pw2').value=''};
async function backup(pw){let text=JSON.stringify({app:'kuitit',v:1,saved:Date.now(),tx,gone,learn,cfg});if(pw!=null)text=await lock(text,pw);const ok=await give(`kulut-varmuuskopio-${today()}.json`,text,'application/json');if(!ok)return;last=Date.now();dirty=0;await wr([['kv','last',last],['kv','dirty',0]]);$('slast').textContent='Varmuuskopio tallennettu juuri nyt.';draw();toast('Varmuuskopio tallennettu')}
$('bsave').onclick=$('nbtn').onclick=()=>askPw(true,backup);
$('bopen').onclick=()=>$('bfilein').click();
$('bfilein').onchange=async()=>{const f=$('bfilein').files[0];$('bfilein').value='';if(!f)return;const fail=t=>{$('serr').textContent=t;$('serr').hidden=false};let d;
  try{d=JSON.parse(await f.text())}catch{return fail('Tiedosto ei ole varmuuskopio.')}
  if(d?.app==='kuitit'&&d.enc)return askPw(false,async pw=>{let o;try{o=JSON.parse(await unlock(d,pw))}catch{return'Väärä salasana tai vioittunut tiedosto.'}await merge(o,fail)});
  await merge(d,fail)};
async function merge(d,fail){
  if(d?.app!=='kuitit'||!Array.isArray(d.tx))return fail('Tiedosto ei ole tämän sovelluksen varmuuskopio.');
  const good=d.tx.filter(t=>typeof t?.id==='string'&&okDate(t.date)&&Array.isArray(t.items)&&t.items.every(i=>Number.isInteger(i?.c))).map(t=>({id:t.id,date:t.date,shop:String(t.shop||''),src:t.src==='kasin'?'kasin':'kuitti',ref:String(t.ref||''),at:+t.at||0,upd:+t.upd||0,items:t.items.map(i=>({n:String(i.n||'Tuote'),c:i.c,k:i.k?String(i.k):null}))}));
  // yhdistä: uusin muutos voittaa, myös poistot
  const all=new Map(tx.map(t=>[t.id,t])),g={...gone};let nw=0;Object.entries(d.gone||{}).forEach(([k,v])=>g[k]=Math.max(g[k]||0,+v||0));
  good.forEach(t=>{const o=all.get(t.id);if(!o)nw++;if(!o||t.upd>o.upd)all.set(t.id,t)});
  const ops=[];for(const[id,t]of all){if((g[id]||0)>=t.upd){all.delete(id);ops.push(['tx',id,undefined],['files',id,undefined])}else{delete g[id];ops.push(['tx',id,t])}}
  const l={...learn};Object.entries(d.learn||{}).forEach(([k,v])=>{if(v?.k&&(!l[k]||v.t>l[k].t))l[k]={k:String(v.k),t:+v.t||0}});
  const okC=Array.isArray(d.cfg?.cats)&&d.cfg.cats.every(m=>m?.id&&Array.isArray(m.subs)),c=okC&&(d.cfg.upd||0)>cfg.upd?{budget:d.cfg.budget>0?d.cfg.budget:null,upd:+d.cfg.upd,cats:d.cfg.cats.map(m=>({id:String(m.id),name:String(m.name),subs:m.subs.map(s=>({id:String(s.id),name:String(s.name)}))}))}:cfg;
  try{await wr([...ops,['kv','gone',g],['kv','learn',l],['kv','cfg',c],['kv','dirty',dirty||Date.now()]]);await pull();$('dset').close();$('mcat').innerHTML=opts();draw();toast(`Varmuuskopio yhdistetty, ${pl(nw,'uusi ostos','uutta ostosta')}`)}catch(x){fail(bad(x))}}
$('bcsv').onclick=()=>{const q=s=>'"'+(/^[=+\-@\t]/.test(s)?"'":'')+String(s).replace(/"/g,'""')+'"';give(`kulut-${today()}.csv`,'\ufeffPäivä;Kauppa;Tuote;Yläluokka;Luokka;Summa\r\n'+[...tx].sort((a,b)=>a.date.localeCompare(b.date)).flatMap(t=>t.items.map(i=>[t.date,q(t.shop),q(i.n),q(cat[i.k]?.m.name||''),q(cat[i.k]?.s.name||'Luokittelematta'),plain(i.c)].join(';'))).join('\r\n'),'text/csv').catch(()=>toast('Lataus ei onnistunut.'))};

document.addEventListener('visibilitychange',()=>{if(!document.hidden&&db)draw()});
(async()=>{try{db=await openDb();db.onversionchange=()=>db.close();await pull()}catch(e){console.error(e);$('note').hidden=false;$('nbtn').hidden=true;$('ntext').textContent='Selain estää tallennuksen. Avaa sovellus tavallisessa ikkunassa, ei yksityisessä selauksessa.';document.querySelectorAll('.add button').forEach(b=>b.disabled=true);return}
  $('mcat').innerHTML=opts();draw()})();
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});
}
