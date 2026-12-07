// v2.8.0 — Vista previa de Word, Excel, PowerPoint y OpenDocument, leídos en el celular sin librerías:
// estos archivos son ZIP con XML adentro; se descomprimen con DecompressionStream del navegador.
// El contenido del archivo nunca se mete como HTML: todo se pone con textContent.

// --- ZIP: directorio central y descompresión de una entrada (con tope de tamaño contra "bombas zip") ---
async function zipOpen(b){const tail=new Uint8Array(await b.slice(Math.max(0,b.size-66000)).arrayBuffer()),dv=new DataView(tail.buffer);let e=-1;
 for(let i=tail.length-22;i>=0;i--)if(dv.getUint32(i,true)==0x06054b50){e=i;break}if(e<0)throw new Error('no es zip');
 const n=dv.getUint16(e+10,true),cdSize=dv.getUint32(e+12,true),cdOff=dv.getUint32(e+16,true);if(cdSize>2e7||cdOff+cdSize>b.size)throw new Error('zip dañado');const cd=new DataView(await b.slice(cdOff,cdOff+cdSize).arrayBuffer()),td=new TextDecoder(),M=new Map();
 for(let p=0,i=0;i<n&&p+46<=cd.byteLength&&cd.getUint32(p,true)==0x02014b50;i++){const nl=cd.getUint16(p+28,true),xl=cd.getUint16(p+30,true),cl=cd.getUint16(p+32,true);
  M.set(td.decode(new Uint8Array(cd.buffer,p+46,nl)),{m:cd.getUint16(p+10,true),crc:cd.getUint32(p+16,true),cs:cd.getUint32(p+20,true),us:cd.getUint32(p+24,true),off:cd.getUint32(p+42,true)});p+=46+nl+xl+cl}
 return{b,M}}
// max = tope de cada archivo interno; z.used = presupuesto total por documento (40 MB), aunque el ZIP mienta sobre los tamaños
const ZBUDGET=4e7;
async function zipGet(z,name,max=8e6){const e=z.M.get(name);z.used=z.used||0;const BUD=z.budget||ZBUDGET;if(!e||e.us>max||z.used>BUD)return null;const h=new DataView(await z.b.slice(e.off,e.off+30).arrayBuffer());
 if(h.getUint32(0,true)!=0x04034b50)return null;const st=e.off+30+h.getUint16(26,true)+h.getUint16(28,true),raw=z.b.slice(st,st+e.cs);
 if(e.m==0){if(e.cs>max)return null;z.used+=e.cs;return raw}if(e.m!=8)return null;const r=raw.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),parts=[];let tot=0;
 for(;;){const{done,value}=await r.read();if(done)break;tot+=value.length;if(tot>max||z.used+tot>BUD){r.cancel();return null}parts.push(value)}z.used+=tot;return new Blob(parts)}
// El XML de Office nunca trae DOCTYPE: si aparece, se descarta (evita entidades que se multiplican)
const zipXml=async(z,n,max)=>{const b=await zipGet(z,n,max);if(!b)return null;const t=await b.text();if(/<!DOCTYPE|<!ENTITY/i.test(t.slice(0,4096)))return null;
 const d=new DOMParser().parseFromString(t,'application/xml');return d.getElementsByTagName('parsererror').length?null:d};
// Ruta de un .rels (puede ser absoluta "/ppt/..." o relativa "../...") a nombre dentro del ZIP
const zpath=(base,tg)=>{try{return decodeURIComponent(new URL(tg||'','http://z/'+base).pathname.slice(1))}catch(e){return''}};
// Dimensiones de una imagen PNG/JPEG sin decodificarla: una miniatura incrustada de miles de px de lado se descarta
async function imgOk(b){const u=new Uint8Array(await b.slice(0,65536).arrayBuffer()),v=new DataView(u.buffer);let w=0,h=0;
 if(u[0]==0x89&&u[1]==0x50&&u.length>24){w=v.getUint32(16);h=v.getUint32(20)}
 else if(u[0]==0xFF&&u[1]==0xD8)for(let i=2;i+9<u.length;){if(u[i]!=0xFF){i++;continue}const m=u[i+1];if(m>=0xC0&&m<=0xCF&&m!=0xC4&&m!=0xC8&&m!=0xCC){h=v.getUint16(i+5);w=v.getUint16(i+7);break}i+=2+v.getUint16(i+2)}
 return w>0&&h>0&&w*h<=25e6}
// Texto plano: UTF-8 si lo es; si no, el ANSI de Windows (CSV de Excel en español)
async function decTxt(b){const u=new Uint8Array(await b.slice(0,2e5).arrayBuffer());try{return new TextDecoder('utf-8',{fatal:true}).decode(u,{stream:true})}catch(e){return new TextDecoder('windows-1252').decode(u)}}
// CSV con comillas: "" es una comilla y puede haber saltos de línea dentro de un campo
function csvRows(s,d){const rows=[];let row=[],c='',q=false;for(let i=0;i<s.length&&rows.length<MAXR;i++){const ch=s[i];
 if(q){if(ch=='"'){if(s[i+1]=='"'){c+='"';i++}else q=false}else c+=ch}else if(ch=='"')q=true;else if(ch==d){row.push(c);c=''}else if(ch=='\n'){row.push(c);rows.push(row.slice(0,MAXC));row=[];c=''}else c+=ch}
 if(c||row.length){row.push(c);rows.push(row.slice(0,MAXC))}return rows.filter(r=>r.some(x=>x.trim()))}

// --- Qué formato es (solo los que son ZIP; .doc/.xls/.ppt viejos no se pueden leer así) ---
const OFF={docx:/wordprocessingml|\.docx$/,xlsx:/spreadsheetml|\.xlsx$/,pptx:/presentationml|\.pptx$/,odt:/opendocument\.text|\.odt$/,ods:/opendocument\.spreadsheet|\.ods$/,odp:/opendocument\.presentation|\.odp$/};
const offType=f=>{const n=(f.name||'').toLowerCase();for(const k in OFF)if(OFF[k].test(f.type||'')||OFF[k].test(n))return k;return/\.csv$/.test(n)||/csv/.test(f.type||'')?'csv':/^text\/plain/.test(f.type||'')||/\.(txt|md)$/.test(n)?'txt':''};
const NS={w:'http://schemas.openxmlformats.org/wordprocessingml/2006/main',a:'http://schemas.openxmlformats.org/drawingml/2006/main',p:'http://schemas.openxmlformats.org/presentationml/2006/main',
 s:'http://schemas.openxmlformats.org/spreadsheetml/2006/main',r:'http://schemas.openxmlformats.org/officeDocument/2006/relationships',text:'urn:oasis:names:tc:opendocument:xmlns:text:1.0',
 table:'urn:oasis:names:tc:opendocument:xmlns:table:1.0',draw:'urn:oasis:names:tc:opendocument:xmlns:drawing:1.0',office:'urn:oasis:names:tc:opendocument:xmlns:office:1.0'};
const tags=(n,ns,t)=>[...n.getElementsByTagNameNS(NS[ns],t)],inFallback=e=>{for(let p=e.parentNode;p;p=p.parentNode)if(p.localName=='Fallback')return true;return false};
const relsOf=async(z,path)=>{const d=await zipXml(z,path.replace(/([^/]*)$/,'_rels/$1.rels')),m={};if(d)for(const r of d.getElementsByTagName('Relationship'))m[r.getAttribute('Id')]=r.getAttribute('Target');return m};
// Texto de un párrafo ODF; los cuadros de texto (draw:frame) se saltan porque sus párrafos ya salen aparte
const odfText=e=>{let s='';for(const c of e.childNodes)s+=c.nodeType==3?c.data:c.localName=='s'?' '.repeat(Math.min(+c.getAttribute('text:c')||1,200)):c.localName=='tab'?'\t':c.localName=='line-break'?'\n':c.localName=='frame'?'':odfText(c);return s};
const ownP=n=>{for(let x=n.parentNode;x;x=x.parentNode)if(x.localName=='p'&&x.namespaceURI==NS.w)return x};

// --- Contenido: {kind:'doc', paras:[{t,h,li}]} | {kind:'sheet', sheets:[{name,rows}]} | {kind:'slides', slides:[{title,lines}]} ---
const MAXR=200,MAXC=26,MAXP=3000;
async function offRead(f){const t=offType(f),b=f.blob;
 if(t=='txt'||t=='csv'){const s=(await decTxt(b)).replace(/\r/g,'');if(t=='txt')return{kind:'doc',paras:s.split('\n').slice(0,MAXP).map(x=>({t:x}))};
  const l0=s.slice(0,s.indexOf('\n')>=0?s.indexOf('\n'):s.length),d=(l0.match(/;/g)||[]).length>(l0.match(/,/g)||[]).length?';':',';return{kind:'sheet',sheets:[{name:f.name,rows:csvRows(s,d)}]}}
 const z=await zipOpen(b);
 // Título: por el nombre real del estilo (en Word en español el id puede ser "Ttulo1") o, si no usa estilos, un párrafo corto todo en negrita
 if(t=='docx'){const d=await zipXml(z,'word/document.xml');if(!d)throw 0;const sd=await zipXml(z,'word/styles.xml'),sn={};
  if(sd)for(const s of tags(sd,'w','style')){const n=tags(s,'w','name')[0];sn[s.getAttributeNS(NS.w,'styleId')]=n?n.getAttributeNS(NS.w,'val'):''}
  const isB=r=>tags(r,'w','b').some(b=>!/^(0|false)$/.test(b.getAttributeNS(NS.w,'val')||''));
  // Cada w:t cuenta solo en su párrafo más cercano (los cuadros de texto no se duplican) y nunca en la copia mc:Fallback
  return{kind:'doc',paras:tags(d,'w','p').filter(p=>!inFallback(p)).slice(0,MAXP).map(p=>{const st=(tags(p,'w','pStyle')[0]||{getAttributeNS:()=>''}).getAttributeNS(NS.w,'val')||'';let s='';
   for(const n of p.getElementsByTagNameNS(NS.w,'*'))if(ownP(n)===p&&!inFallback(n))s+=n.localName=='t'?n.textContent:n.localName=='tab'?'\t':n.localName=='br'?'\n':'';
   const runs=tags(p,'w','r').filter(r=>tags(r,'w','t').some(x=>x.textContent.trim()));
   return{t:s,h:/^(heading|t[ií]tulo|title|subt[ií]tulo|subtitle)\b/i.test(sn[st]||st)||/^(Ttulo|Heading)\d/i.test(st)||s.trim().length<120&&runs.length>0&&runs.every(isB),li:tags(p,'w','numPr').length>0}})}}
 if(t=='xlsx'){const wb=await zipXml(z,'xl/workbook.xml');if(!wb)throw 0;const rels=await relsOf(z,'xl/workbook.xml'),ss=await zipXml(z,'xl/sharedStrings.xml'),
   str=ss?tags(ss,'s','si').map(si=>tags(si,'s','t').map(x=>x.textContent).join('')):[],out=[];let note=z.M.has('xl/sharedStrings.xml')&&!ss?'Algunos textos no se pudieron leer (el archivo es muy grande).':'';
  for(const sh of tags(wb,'s','sheet').slice(0,12)){const path=zpath('xl/',rels[sh.getAttributeNS(NS.r,'id')]),d=await zipXml(z,path),rows=[];
   if(!d&&z.M.has(path)){rows.push(['(Esta hoja es demasiado grande para la vista previa)']);note=note||'Hay hojas demasiado grandes para la vista previa.'}
   if(d)for(const r of tags(d,'s','row')){const ri=(+r.getAttribute('r')||rows.length+1)-1;if(ri>=MAXR)break;const row=rows[ri]=[];
    for(const c of tags(r,'s','c')){const m=/^([A-Z]+)/.exec(c.getAttribute('r')||''),ci=m?[...m[1]].reduce((a,ch)=>a*26+ch.charCodeAt(0)-64,0)-1:row.length;if(ci>=MAXC)continue;
     const ty=c.getAttribute('t'),v=(tags(c,'s','v')[0]||{}).textContent;row[ci]=ty=='s'?str[+v]??'':ty=='inlineStr'?tags(c,'s','t').map(x=>x.textContent).join(''):ty=='b'?(v=='1'?'VERDADERO':'FALSO'):v??''}}
   out.push({name:sh.getAttribute('name')||'Hoja',rows:[...rows].map(r=>r||[])})}return{kind:'sheet',sheets:out,note}}
 if(t=='pptx'){const pr=await zipXml(z,'ppt/presentation.xml'),rels=await relsOf(z,'ppt/presentation.xml');let paths=pr?tags(pr,'p','sldId').map(s=>zpath('ppt/',rels[s.getAttributeNS(NS.r,'id')])).filter(p=>z.M.has(p)):[];
  if(!paths.length)paths=[...z.M.keys()].filter(k=>/^ppt\/slides\/slide\d+\.xml$/.test(k)).sort((a,b)=>parseInt(a.match(/\d+/))-parseInt(b.match(/\d+/)));const slides=[];
  for(const p of paths.slice(0,100)){const d=await zipXml(z,p,2e6);if(!d)continue;let title='';const lines=[];
   for(const sp of tags(d,'p','sp')){const ph=tags(sp,'p','ph')[0],isT=ph&&/title|ctrTitle/i.test(ph.getAttribute('type')||''),ps=tags(sp,'a','p').map(x=>tags(x,'a','t').map(y=>y.textContent).join('')).filter(x=>x.trim());
    if(isT&&!title)title=ps.join(' ');else lines.push(...ps)}if(!title)title=lines.shift()||'';slides.push({title,lines})}return{kind:'slides',slides}}
 const d=await zipXml(z,'content.xml');if(!d)throw 0;
 if(t=='odt')return{kind:'doc',paras:[...d.getElementsByTagNameNS(NS.office,'text')].flatMap(x=>[...x.getElementsByTagNameNS(NS.text,'*')]).filter(e=>e.localName=='p'||e.localName=='h').slice(0,MAXP).map(e=>({t:odfText(e),h:e.localName=='h'}))};
 if(t=='ods')return{kind:'sheet',sheets:tags(d,'table','table').slice(0,12).map(tb=>({name:tb.getAttributeNS(NS.table,'name')||'Hoja',rows:tags(tb,'table','table-row').slice(0,MAXR).map(r=>{const o=[];
  for(const c of tags(r,'table','table-cell')){const rep=Math.min(+c.getAttributeNS(NS.table,'number-columns-repeated')||1,MAXC),v=tags(c,'text','p').map(odfText).join('\n');for(let i=0;i<rep&&o.length<MAXC;i++)o.push(v)}
  while(o.length&&!o[o.length-1])o.pop();return o})}))};
 return{kind:'slides',slides:tags(d,'draw','page').slice(0,100).map(pg=>{const ps=tags(pg,'text','p').map(odfText).filter(x=>x.trim());return{title:ps[0]||'',lines:ps.slice(1)}})}}

// --- Miniatura: la que trae el propio archivo (PowerPoint y OpenDocument casi siempre) o una dibujada con su texto ---
async function offThumb(f){const t=offType(f);if(!t)return false;try{
 if(!['txt','csv'].includes(t)){const z=await zipOpen(f.blob);for(const n of['docProps/thumbnail.jpeg','docProps/thumbnail.jpg','docProps/thumbnail.png','Thumbnails/thumbnail.png']){const im=await zipGet(z,n,3e6);if(im&&await imgOk(im)){const r=await mkThumb(im);if(r)return r}}}
 const c=await offRead(f),cv=document.createElement('canvas'),x=cv.getContext('2d'),font=(s,b)=>x.font=`${b?'700 ':''}${s}px system-ui,sans-serif`;
 const wrap=(s,w,max)=>{const o=[];let l='';for(const wd of s.split(/\s+/)){const t=l?l+' '+wd:wd;if(x.measureText(t).width>w&&l){o.push(l);l=wd;if(o.length>=max)break}else l=t}if(l&&o.length<max)o.push(l);return o};
 if(c.kind=='doc'){cv.width=240;cv.height=320;x.fillStyle='#fff';x.fillRect(0,0,240,320);let y=24;
  for(const p of c.paras){if(!p.t.trim())continue;font(p.h?15:10,p.h);x.fillStyle=p.h?'#1f2937':'#4b5563';for(const l of wrap((p.li?'• ':'')+p.t.replace(/\s+/g,' '),208,p.h?2:3)){x.fillText(l,16,y);y+=p.h?19:13}y+=5;if(y>310)break}}
 else if(c.kind=='sheet'){cv.width=320;cv.height=240;x.fillStyle='#fff';x.fillRect(0,0,320,240);const rows=(c.sheets[0]||{rows:[]}).rows.slice(0,11),cw=80,rh=22;font(10);
  rows.forEach((r,i)=>{for(let j=0;j<4;j++){x.strokeStyle='#d1d5db';x.strokeRect(j*cw+.5,i*rh+.5,cw,rh);if(i==0){x.fillStyle='#dcfce7';x.fillRect(j*cw+1,1,cw-1,rh-1)}x.fillStyle='#111827';const v=String(r[j]??'');if(v)x.fillText(wrap(v,cw-8,1)[0]||'',j*cw+4,i*rh+15)}})}
 else{cv.width=320;cv.height=180;x.fillStyle='#fff7ed';x.fillRect(0,0,320,180);x.fillStyle='#ea580c';x.fillRect(0,0,6,180);const s=c.slides[0]||{title:'',lines:[]};let y=40;
  font(18,true);x.fillStyle='#1f2937';for(const l of wrap(s.title||s.lines[0]||'',284,2)){x.fillText(l,20,y);y+=23}font(11);x.fillStyle='#4b5563';y+=6;for(const ln of(s.title?s.lines:s.lines.slice(1)).slice(0,5))for(const l of wrap(ln,284,1)){x.fillText(l,20,y);y+=15}}
 return await new Promise(r=>cv.toBlob(r,'image/jpeg',.8))||false}catch(e){return false}}

// --- Vista rápida: documento como página, hoja como tabla (con pestañas), diapositivas como tarjetas ---
const el=(t,cls,txt)=>{const e=document.createElement(t);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};
function offView(c,b,setInfo){b.replaceChildren();
 if(c.kind=='doc'){const pg=el('div','qdoc');let ul=null;for(const p of c.paras){if(p.li){if(!ul)pg.append(ul=el('ul'));ul.append(el('li',null,p.t));continue}ul=null;pg.append(p.t.trim()?el(p.h?'h3':'p',null,p.t):el('br'))}
  b.append(pg);setInfo(c.paras.length>=MAXP?`primeros ${MAXP} párrafos`:c.paras.filter(p=>p.t.trim()).length+' párrafos');return}
 if(c.kind=='sheet'){const tabs=el('div','qtabs'),box=el('div','qsheet');const show=i=>{const s=c.sheets[i],tb=el('table'),w=Math.max(1,...s.rows.map(r=>r.length));
   s.rows.forEach((r,ri)=>{const tr=el('tr');tr.append(el('th',null,ri+1));for(let j=0;j<w;j++)tr.append(el('td',null,r[j]??''));tb.append(tr)});box.replaceChildren(tb);
   [...tabs.children].forEach((t,j)=>t.setAttribute('aria-pressed',j==i));setInfo(s.rows.length>=MAXR?`primeras ${MAXR} filas`:s.rows.length==1?'1 fila':s.rows.length+' filas')};
  if(c.note)b.append(el('p','qvn',c.note));if(c.sheets.length>1)c.sheets.forEach((s,i)=>{const t=el('button',null,s.name);t.onclick=()=>show(i);tabs.append(t)});b.append(tabs,box);c.sheets.length?show(0):setInfo('sin hojas');return}
 c.slides.forEach((s,i)=>{const d=el('section','qslide');d.append(el('small',null,'Diapositiva '+(i+1)));if(s.title)d.append(el('h3',null,s.title));s.lines.forEach(l=>d.append(el('p',null,l)));b.append(d)});
 setInfo(c.slides.length==1?'1 diapositiva':c.slides.length+' diapositivas')}
