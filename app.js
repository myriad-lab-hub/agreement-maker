const CO=['GTMI','NCHI','NCLI','SVMI'],$=id=>document.getElementById(id);let people=[],sel='GTMI',out=[];
const clean=s=>(s||'').replace(/\s+/g,' ').trim().toLocaleUpperCase();
function person(f,m,l,c){f=clean(f);l=clean(l);m=clean(m).replace(/\./g,'');return{f,m,l,c:clean(c),name:[f,m&&m+'.',l].filter(Boolean).join(' ')}}
const ok=p=>p.f&&p.l&&CO.includes(p.c);
function el(tag,text,fn){const e=document.createElement(tag);e.textContent=text;if(fn)e.onclick=fn;return e}
function draw(){
 $('cos').replaceChildren(...CO.map(c=>{const b=el('button',c,()=>{sel=c;draw()});if(c===sel)b.className='on';return b}));
 $('list').replaceChildren(...people.map((p,i)=>{const r=el('div','');r.className='row'+(ok(p)?'':' bad');
  r.append(el('b',p.name||'(no name)'),el('button',CO.includes(p.c)?p.c:'Set company',()=>{p.c=CO[(CO.indexOf(p.c)+1)%4];reset()}),el('button','✕',()=>{people.splice(i,1);reset()}));return r}));
 $('count').textContent=people.length?CO.map(c=>c+': '+people.filter(p=>p.c===c).length).join('   '):'No names yet';
 const keys=people.map(p=>p.c+'|'+p.name),dup=keys.filter((k,i)=>keys.indexOf(k)!==i),w=[];
 if(!people.every(ok))w.push('Fix the red rows: first name, last name and company are required.');
 if(dup.length)w.push('Listed twice: '+dup.map(k=>k.split('|').reverse().join(' – ')).join(', '));
 $('warn').textContent=w.join(' ');$('gen').disabled=!people.length||!people.every(ok)||people.some(p=>!TPL[p.c]);
 $('tplstat').textContent=CO.map(c=>c+(TPL[c]?' ✓':' missing')).join('   ');
}
function reset(){out=[];$('files').replaceChildren();$('msg').textContent='';draw()}
$('add').onclick=()=>{const p=person($('f').value,$('m').value,$('l').value,sel);if(!p.f||!p.l){$('msg').textContent='Enter first and last name.';return}
 people.push(p);$('f').value=$('m').value=$('l').value='';reset();$('f').focus()};
$('addmany').onclick=()=>{for(const line of $('paste').value.split('\n')){if(!line.trim())continue;
  const a=line.split(line.includes('\t')?'\t':',');
  if(/^\s*first( name)?\s*$/i.test(a[0])&&/^\s*last( name)?\s*$/i.test(a[2]))continue;people.push(person(a[0],a[1],a[2],a[3]))}$('paste').value='';reset()};
$('clear').onclick=()=>{if(confirm('Clear all names?')){people=[];reset()}};
function lines(name,font,size,max){
 const fit=s=>font.widthOfTextAtSize(s,size)<=max;
 for(;;size-=0.25){const L=[''];for(const w of name.split(' ')){const t=(L[L.length-1]+' '+w).trim();if(fit(t))L[L.length-1]=t;else if(L[L.length-1])L.push(w);else L[0]=w}
  if((L.length<=2&&L.every(fit))||size<=5)return{L,size}}
}
async function build(src,co,p){
 const {PDFDocument,rgb}=PDFLib,doc=await PDFDocument.create();
 doc.registerFontkit(fontkit);const font=await doc.embedFont(FONT),P=POS[co];
 const pages=await doc.copyPages(src,src.getPageIndices());pages.forEach(x=>doc.addPage(x));
 const {L,size}=lines(p.name,font,P.size,P.w);
 L.forEach((t,i)=>pages[0].drawText(t,{x:P.x,y:P.y-i*P.lh,size,font,color:rgb(0,0,0)}));
 return doc;
}
function fileName(p,used){
 const base=(p.c+'_'+p.f+' '+p.l+'_Employment Agreement').replace(/[\\/:*?"<>|]/g,'');let n=base,k=2;
 while(used.has(n))n=base+' ('+k+++')';used.add(n);return n+'.pdf';
}
const lock=on=>{for(const s of document.querySelectorAll('section'))s.inert=on};
$('gen').onclick=async()=>{reset();$('gen').disabled=true;lock(true);
 try{const used=new Set(),srcs={};
   for(const [i,p] of people.entries()){$('msg').textContent='Generating '+(i+1)+' of '+people.length+'…';
    srcs[p.c]=srcs[p.c]||await PDFLib.PDFDocument.load(TPL[p.c]);
    out.push({name:fileName(p,used),data:await(await build(srcs[p.c],p.c,p)).saveAsBase64()})}
  $('msg').textContent=out.length+' PDF(s) ready.';
  const all=el('button',out.length>1?'Download all (ZIP)':'Download PDF',downloadAll);all.className='main';
  $('files').replaceChildren(all,...out.map(o=>{const b=el('button','Save '+o.name,()=>download(o.name,bytes(o.data)));b.style.cssText='width:100%;margin-top:8px';return b}));
 }catch(e){$('msg').textContent='Error: '+e.message}
 $('gen').disabled=false;lock(false)};
const TPL={};
const bytes=d=>Uint8Array.from(atob(d),c=>c.charCodeAt(0));
function download(name,data){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:name.endsWith('.zip')?'application/zip':'application/pdf'}));a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
async function downloadAll(){if(out.length===1)return download(out[0].name,bytes(out[0].data));
 const z=new JSZip();for(const o of out)z.file(o.name,o.data,{base64:true});download('Employment Agreements.zip',await z.generateAsync({type:'uint8array'}))}
function db(){return new Promise((ok,no)=>{const r=indexedDB.open('agreement',1);r.onupgradeneeded=()=>r.result.createObjectStore('tpl');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
async function loadSaved(){try{const s=(await db()).transaction('tpl').objectStore('tpl');for(const c of CO){const r=s.get(c);r.onsuccess=()=>{if(r.result){TPL[c]=r.result;draw()}}}}catch(e){}}
async function keep(name,data,bad){const base=name.split('/').pop(),c=CO.find(c=>base.toUpperCase().includes(c));
 if(!c||String.fromCharCode(...data.slice(0,5))!=='%PDF-'){bad.push(base);return}
 TPL[c]=data;try{(await db()).transaction('tpl','readwrite').objectStore('tpl').put(data,c)}catch(x){}}
$('tpl').onchange=async e=>{const bad=[];for(const f of e.target.files){
  try{const data=new Uint8Array(await f.arrayBuffer());
   if(!f.name.toLowerCase().endsWith('.zip')){await keep(f.name,data,bad);continue}
   const z=await JSZip.loadAsync(data);
   for(const x of Object.values(z.files))if(!x.dir&&!x.name.startsWith('__MACOSX')&&x.name.toLowerCase().endsWith('.pdf'))await keep(x.name,await x.async('uint8array'),bad);
  }catch(x){bad.push(f.name)}}
 e.target.value='';reset();$('msg').textContent=bad.length?'Not loaded: '+bad.join(', '):''};
draw();loadSaved();
function theme(t){document.documentElement.dataset.theme=t;try{localStorage.setItem('theme',t)}catch(e){}
 for(const b of document.querySelectorAll('#modes button'))b.className=b.dataset.mode===t?'on':'';}
for(const b of document.querySelectorAll('#modes button'))b.onclick=()=>theme(b.dataset.mode);
let saved_t='light';try{saved_t=localStorage.getItem('theme')||'light'}catch(e){}theme(saved_t);
$('splash').addEventListener('animationend',e=>{if(e.animationName==='out')e.currentTarget.remove()});
