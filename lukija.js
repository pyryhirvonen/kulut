// Kuitin lukeminen: rivit [{cells:[{s,x,r}]}] -> kauppa, päivä, tuotteet, summa
const cents=s=>{const m=String(s).replace(/[\s\u00a0]/g,'').replace(/[−–—]/g,'-').match(/^(-?)(\d{1,5})[,.](\d\d)(-?)$/);return m?(m[1]||m[4]?-1:1)*(+m[2]*100+ +m[3]):null};
const PR=/(?:^|\s)([-−–—]?\s?\d{1,5}\s?[,.]\s?\d\d\s?[-−–—]?)(?:\s?€|\s?EUR)?(?:\s[A-D*])?$/;
const isoD=(y,m,d)=>{const D=new Date(y,m-1,d);return D.getMonth()===m-1&&D.getDate()===+d&&y>2009&&y<2100?`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`:null};
const SHOP=/PRISMA|S-MARKET|\bSALE\b|ALEPA|SOKOS|K-?\s?SUPERMARKET|K-?\s?MARKET|CITYMARKET|K-?\s?RAUTA|LIDL|TOKMANNI|MINIMANI|HALPA-HALLI|\bABC\b|NESTE|\bST1\b|SHELL|TEBOIL|SEO|APTEEKKI|MOTONET|PUUILO|CLAS OHLSON|IKEA|R-KIOSKI|H&M|GIGANTTI|POWER|VERKKOKAUPPA|JYSK|NORMAL|RUSTA|BILTEMA/i;
function parseLines(lines){
  const L=lines.map(l=>{
    const c=l.cells.filter(c=>/[\p{L}\d-]/u.test(c.s)||/€/.test(c.s)),t=c.map(c=>c.s.trim()).join(' ').replace(/\s+/g,' ').trim(),m=t.match(PR);
    const right=c.length?Math.max(...c.map(c=>c.r)):0;return{t,right,p:m?cents(m[1]):null,n:m?t.slice(0,m.index).trim():t};
  }).filter(l=>l.t);
  let date=null,di=-1;
  L.forEach((l,i)=>{if(date)return;let m=l.t.match(/(?<!\d)(\d{1,2})[.,/]\s?(\d{1,2})[.,/]\s?(20\d\d)(?!\d)/);if(m)date=isoD(+m[3],+m[2],+m[1]);else if((m=l.t.match(/(20\d\d)-(\d\d)-(\d\d)/)))date=isoD(+m[1],+m[2],+m[3]);if(date)di=i});
  const isT=l=>/^\W*(YHT[E3]?[E3]?NS[AÄ4]|YHTEENS|LOPPUSUMMA|MAKSETTAVA|SUMMA\b|TOTAL\b)/i.test(l.t);
  let ti=L.findIndex((l,i)=>isT(l)&&l.p!=null&&(i>di||di<0||L.slice(0,i).some(x=>x.p!=null&&x.p<1e5)));
  const total=ti>=0?L[ti].p:null;
  const end=ti>=0?ti:(e=>e<0?L.length:e)(L.findIndex(l=>/^\W*(KORTTITAPAHTUMA|KORTTI:|YHTEENS|BONUSTA|KANTA-ASIAKAS|ALV\b)/i.test(l.t))),start=di>=0&&di<end?di+1:0;
  const W=Math.max(1,...L.map(l=>l.right)),rs=L.slice(start,end).filter(l=>l.p!=null).map(l=>l.right).sort((a,b)=>a-b);
  const col=ti>=0?L[ti].right:rs[Math.floor(rs.length*.8)]??0;
  const items=[];
  for(const l of L.slice(start,end)){
    if(l.p==null||l.right<col-W*.06)continue;
    if(/€\s?\/|^\W*[\d.,]+\s?(KPL|KG)\b|^\W*(NORM\.?|V[ÄA]LISUMMA)\b/i.test(l.t))continue;
    const n=l.n.replace(/^[^\p{L}\d]+|[^\p{L}\d%)]+$/gu,'');
    if(l.p<0&&items.length&&!/PULLO|PANTTI|PALAUTUS/i.test(n)){items.at(-1).c+=l.p;continue}
    if(!n||!/\p{L}{2}/u.test(n)&&!/95|98/.test(n))continue;
    items.push({n,c:l.p});
  }
  const head=L.slice(0,Math.max(di>0?di:0,6)),sl=head.find(l=>SHOP.test(l.t))||head.find(l=>/\p{L}{4}/u.test(l.t));
  const rm=(di>=0?L[di].t:'').match(/K\s?[O0-9]{3}\W+M[O0-9]+\/\d+/i);
  return{shop:(sl?.t||'').replace(/,.*$/,'').replace(/^[^\p{L}]+|[^\p{L}\d]+$/gu,'').slice(0,60),date,total,items,ref:rm?rm[0].toUpperCase().replace(/O/g,'0').replace(/\W+/g,' '):''};
}
const sumI=a=>a.reduce((t,i)=>t+i.c,0);
const fits=p=>p.items.length>0&&p.total!=null&&sumI(p.items)===p.total;
const lev=(a,b)=>{let p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const q=[i];for(let j=1;j<=b.length;j++)q[j]=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));p=q}return p[b.length]};
const same=(a,b)=>a.c===b.c&&lev(a.n.toUpperCase(),b.n.toUpperCase())<=Math.max(2,a.n.length*.3);
// saman pitkän kuitin kuvat peräkkäin: poista päällekkäiset rivit
function joinParts(ps){
  const o={...ps[0],items:[...ps[0].items]};
  for(const p of ps.slice(1)){let k=Math.min(o.items.length,p.items.length);while(k&&!p.items.slice(0,k).every((x,i)=>same(o.items[o.items.length-k+i],x)))k--;
    o.items.push(...p.items.slice(k));o.total=p.total??o.total;o.date??=p.date;o.shop||=p.shop;o.ref||=p.ref}
  return o;
}
// --- raskaat kirjastot ladataan vasta tarvittaessa
const LIB=self.LIB={},loaded={};
const load=s=>loaded[s]??=new Promise((y,n)=>{const e=document.createElement('script');e.src='lib/'+s;e.onload=y;e.onerror=()=>{delete loaded[s];n({msg:'lukuohjelman lataus epäonnistui, tarkista verkkoyhteys'})};document.head.append(e)});
async function openPdf(blob){
  await Promise.all([load('pdf.js'),load('pdf-worker.js')]);
  pdfjsLib.GlobalWorkerOptions.workerSrc||=URL.createObjectURL(new Blob([LIB.pdfw],{type:'text/javascript'}));
  return pdfjsLib.getDocument({data:await blob.arrayBuffer(),isEvalSupported:false,verbosity:0}).promise;
}
async function pageCanvas(d,i,w){const g=await d.getPage(i),v=g.getViewport({scale:1}),q=g.getViewport({scale:w/v.width}),c=document.createElement('canvas');c.width=q.width;c.height=q.height;await g.render({canvasContext:c.getContext('2d'),viewport:q}).promise;return c}
async function readPdf(blob,say){
  const d=await openPdf(blob),lines=[];
  for(let i=1;i<=d.numPages;i++){const ls=[];
    for(const it of(await(await d.getPage(i)).getTextContent()).items){if(!it.str.trim())continue;const x=it.transform[4],y=it.transform[5];let l=ls.find(l=>Math.abs(l.y-y)<3);if(!l)ls.push(l={y,cells:[]});l.cells.push({s:it.str,x,r:x+it.width*(it.str.trimEnd().length/it.str.length)})}
    ls.sort((a,b)=>b.y-a.y).forEach(l=>l.cells.sort((a,b)=>a.x-b.x));lines.push(...ls)}
  if(lines.length>3)return parseLines(lines);
  const ps=[];for(let i=1;i<=d.numPages;i++)ps.push(await readCanvas(await pageCanvas(d,i,1300),say));return joinParts(ps);
}
let ocr=null,busy=()=>{};
const getOcr=()=>ocr??=(async()=>{
  await Promise.all([load('tesseract.js'),load('tess-worker.js'),load('fin.js')]);
  const b=atob(LIB.fin),data=new Uint8Array(b.length);for(let i=0;i<b.length;i++)data[i]=b.charCodeAt(i);
  return Tesseract.createWorker([{code:'fin',data}],1,{workerPath:URL.createObjectURL(new Blob([LIB.tessw],{type:'text/javascript'})),workerBlobURL:false,cacheMethod:'none',logger:m=>m.status==='recognizing text'&&busy(m.progress)});
})().catch(e=>{ocr=null;throw e});
// oikaise vinosti kuvattu paperi neljän kulman avulla
function warp(src,q){
  const D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);let W=Math.max(D(q[0],q[1]),D(q[3],q[2])),H=Math.max(D(q[0],q[3]),D(q[1],q[2]));const z=Math.min(1200/W,Math.sqrt(8e6/(W*H)));W=Math.round(W*z);H=Math.round(H*z);
  const[[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=q,a=x1-x2,b=x3-x2,c=x0-x1+x2-x3,d=y1-y2,e=y3-y2,f=y0-y1+y2-y3,t=a*e-b*d,g=(c*e-b*f)/t,h=(a*f-c*d)/t,A=x1-x0+g*x1,B=x3-x0+h*x3,E=y1-y0+g*y1,F=y3-y0+h*y3;
  const S=src.getContext('2d').getImageData(0,0,src.width,src.height).data,sw=src.width,sh=src.height,o=document.createElement('canvas');o.width=W;o.height=H;const x=o.getContext('2d',{willReadFrequently:true}),im=x.createImageData(W,H);
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){const u=i/W,v=j/H,w=g*u+h*v+1,X=Math.min(sw-1.01,Math.max(0,(A*u+B*v+x0)/w)),Y=Math.min(sh-1.01,Math.max(0,(E*u+F*v+y0)/w)),xi=X|0,yi=Y|0,tx=X-xi,ty=Y-yi,p=(yi*sw+xi)*4,r=p+sw*4,n=(j*W+i)*4;
    for(let k=0;k<3;k++)im.data[n+k]=(S[p+k]*(1-tx)+S[p+4+k]*tx)*(1-ty)+(S[r+k]*(1-tx)+S[r+4+k]*tx)*ty;im.data[n+3]=255}
  x.putImageData(im,0,0);return o;
}
// kuvan esikäsittely: rajaa paperi, tasaa varjot, suorista
function prep(src,crop){
  const mk=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c},cx=c=>c.getContext('2d',{willReadFrequently:true});
  const gray=(c)=>{const d=cx(c).getImageData(0,0,c.width,c.height).data,g=new Uint8ClampedArray(c.width*c.height);for(let i=0;i<g.length;i++)g[i]=d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11;return g};
  let box=[0,0,src.width,src.height];
  if(crop){
    const k=160/Math.max(src.width,src.height),s=mk(src.width*k,src.height*k),x=cx(s);x.filter='blur(1.5px)';x.drawImage(src,0,0,s.width,s.height);
    const g=gray(s),w=s.width,h=s.height,hist=Array(256).fill(0);g.forEach(v=>hist[v]++);
    let sum=0;hist.forEach((n,i)=>sum+=n*i);let wb=0,sb=0,bv=0,th=0,mb=0,mf=0;
    for(let i=0;i<256;i++){wb+=hist[i];if(!wb||wb===g.length)continue;sb+=i*hist[i];const a=sb/wb,b=(sum-sb)/(g.length-wb),v=wb*(g.length-wb)*(a-b)**2;if(v>bv){bv=v;th=i;mb=a;mf=b}}
    if(mf-mb>45){const seen=new Uint8Array(g.length);let best=null;
      for(let i=0;i<g.length;i++){if(seen[i]||g[i]<=th)continue;const st=[i];seen[i]=1;let n=0,x0=w,x1=0,y0=h,y1=0;const k4=[[1e9],[-1e9],[-1e9],[1e9]];
        while(st.length){const p=st.pop(),X=p%w,Y=(p-X)/w;n++;if(X+Y<k4[0][0])k4[0]=[X+Y,X,Y];if(X-Y>k4[1][0])k4[1]=[X-Y,X+1,Y];if(X+Y>k4[2][0])k4[2]=[X+Y,X+1,Y+1];if(X-Y<k4[3][0])k4[3]=[X-Y,X,Y+1];if(X<x0)x0=X;if(X>x1)x1=X;if(Y<y0)y0=Y;if(Y>y1)y1=Y;
          for(const q of[X?p-1:-1,X<w-1?p+1:-1,p-w,p+w])if(q>=0&&q<g.length&&!seen[q]&&g[q]>th){seen[q]=1;st.push(q)}}
        if(!best||n>best.n)best={n,x0,x1,y0,y1,k4}}
      const A=best&&(best.x1-best.x0+1)*(best.y1-best.y0+1);
      if(best&&best.n>g.length*.08&&best.n>A*.45){const q=best.k4.map(p=>[p[1]/k,p[2]/k]);let ar=0;q.forEach((p,i)=>{const o=q[(i+1)%4];ar+=p[0]*o[1]-o[0]*p[1]});ar=Math.abs(ar)/2*k*k;
        if(crop==='quad'){if(ar<best.n*.85||ar>best.n*1.15)return null;return prep(warp(src,q),false)}
        const m=1;box=[Math.max(0,best.x0-m)/k,Math.max(0,best.y0-m)/k,Math.min(w,best.x1+1+m)/k,Math.min(h,best.y1+1+m)/k].map((v,i)=>Math.min(v,i%2?src.height:src.width))}}
  }
  if(crop==='quad')return null;
  const bw=box[2]-box[0],bh=box[3]-box[1];let z=Math.min(1200/bw,2.5);z=Math.min(z,Math.sqrt(9e6/(bw*bh)));
  const c=mk(bw*z,bh*z),x=cx(c);x.imageSmoothingQuality='high';x.drawImage(src,box[0],box[1],bw,bh,0,0,c.width,c.height);
  const w=c.width,h=c.height,g=gray(c),B=Math.max(8,Math.round(w/50)),gw=Math.ceil(w/B),gh=Math.ceil(h/B),bg=new Float32Array(gw*gh);
  for(let j=0;j<gh;j++)for(let i=0;i<gw;i++){const v=[];for(let y=j*B;y<Math.min(h,(j+1)*B);y+=2)for(let X=i*B;X<Math.min(w,(i+1)*B);X+=2)v.push(g[y*w+X]);v.sort((a,b)=>a-b);bg[j*gw+i]=v[Math.floor(v.length*.85)]||1}
  const sm=new Float32Array(bg.length);
  for(let j=0;j<gh;j++)for(let i=0;i<gw;i++){const v=[];for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){const J=j+a,I=i+b;if(J>=0&&J<gh&&I>=0&&I<gw)v.push(bg[J*gw+I])}v.sort((a,b)=>a-b);sm[j*gw+i]=Math.max(20,v[Math.floor(v.length*.6)])}
  const im=x.createImageData(w,h),H=Array(256).fill(0),nv=new Uint8ClampedArray(w*h);
  for(let y=0;y<h;y++){const fy=Math.min(gh-1,Math.max(0,y/B-.5)),j=Math.floor(fy),J=Math.min(gh-1,j+1),ty=fy-j;
    for(let X=0;X<w;X++){const fx=Math.min(gw-1,Math.max(0,X/B-.5)),i=Math.floor(fx),I=Math.min(gw-1,i+1),tx=fx-i;
      const b=(sm[j*gw+i]*(1-tx)+sm[j*gw+I]*tx)*(1-ty)+(sm[J*gw+i]*(1-tx)+sm[J*gw+I]*tx)*ty,v=nv[y*w+X]=g[y*w+X]/b*235;H[Math.min(255,Math.max(0,Math.round(v)))]++}}
  let a=0,lo=0;while(a<w*h*.01)a+=H[lo++];let hi=lo;while(a<w*h*.55)a+=H[hi++];hi=Math.max(hi,lo+40);
  for(let i=0;i<nv.length;i++){const v=(nv[i]-lo)/(hi-lo)*255;im.data[i*4]=im.data[i*4+1]=im.data[i*4+2]=v;im.data[i*4+3]=255}
  x.putImageData(im,0,0);
  const t=mk(w/3,h/3);cx(t).drawImage(c,0,0,t.width,t.height);const r=mk(t.width,t.height),rx=cx(r);let top=-1,ang=0;
  for(let d=-8;d<=8;d+=.5){rx.setTransform(1,0,0,1,0,0);rx.fillStyle='#fff';rx.fillRect(0,0,r.width,r.height);rx.translate(r.width/2,r.height/2);rx.rotate(d*Math.PI/180);rx.drawImage(t,-t.width/2,-t.height/2);
    const q=rx.getImageData(0,0,r.width,r.height).data,rows=[];for(let y=0;y<r.height;y++){let s=0;for(let X=Math.floor(r.width*.15);X<r.width*.85;X++)s+=q[(y*r.width+X)*4];rows.push(s/r.width)}
    let v=0;for(let y=1;y<rows.length;y++)v+=(rows[y]-rows[y-1])**2;if(v>top){top=v;ang=d}}
  const o=mk(w,h),ox=cx(o);ox.fillStyle='#fff';ox.fillRect(0,0,w,h);ox.translate(w/2,h/2);ox.rotate(ang*Math.PI/180);ox.drawImage(c,-w/2,-h/2);return o;
}
async function readCanvas(c,say=()=>{}){
  const w=await getOcr();let best=null;
  // jos summa ei täsmää, kokeile toista asetusta ennen kuin kysytään käyttäjältä
  let i=-1;
  for(const[crop,psm]of[['quad','6'],[true,'6'],['quad','4'],[true,'4'],[false,'6']]){
    const pic=prep(c,crop);if(!pic)continue;i++;
    busy=p=>say((i?`tarkistusluku ${i}, `:'')+Math.round(p*100)+' %');
    await w.setParameters({tessedit_pageseg_mode:psm,preserve_interword_spaces:'1'});
    const{data}=await w.recognize(pic);
    const p=parseLines(data.lines.map(l=>({cells:l.words.map(w=>({s:w.text,x:w.bbox.x0,r:w.bbox.x1}))})));
    if(fits(p))return p;
    const q=p.items.length*2+(p.total!=null?5:0)+(p.date?3:0)-(p.total!=null?Math.min(5,Math.abs(sumI(p.items)-p.total)/200):0);if(!best||q>best.q)best={...p,q};
  }
  return best;
}
async function imgCanvas(blob,turn=0){
  const b=await createImageBitmap(blob).catch(()=>{throw{msg:'kuvaa ei voitu avata, käytä JPEG- tai PNG-kuvaa'}}),k=Math.min(1,3200/Math.max(b.width,b.height)),W=b.width*k,H=b.height*k,c=document.createElement('canvas');
  c.width=turn%2?H:W;c.height=turn%2?W:H;const x=c.getContext('2d');x.translate(c.width/2,c.height/2);x.rotate(turn*Math.PI/2);x.drawImage(b,-W/2,-H/2,W,H);b.close();return c;
}
const readImage=async(blob,say,turn)=>readCanvas(await imgCanvas(blob,turn),say);
