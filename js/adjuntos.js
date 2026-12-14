// Adjuntos guardados solo en el celular (IndexedDB), con fotos comprimidas y miniaturas
const IDB=new Promise((ok,no)=>{const r=indexedDB.open('ncf',1);r.onupgradeneeded=()=>r.result.createObjectStore('f',{keyPath:'id'}).createIndex('s','session_id');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=(m,f)=>IDB.then(d=>new Promise((ok,no)=>{const t=d.transaction('f',m),r=f(t.objectStore('f'));t.oncomplete=()=>ok(r.result);t.onerror=()=>no(t.error)})),
fAll=()=>tx('readonly',s=>s.getAll()),fOf=id=>tx('readonly',s=>s.index('s').getAll(id)),fOne=id=>tx('readonly',s=>s.get(id)),fPut=o=>tx('readwrite',s=>s.put(o)),fDel=id=>tx('readwrite',s=>s.delete(id));
async function comp(f){if(!/^image\/(jpeg|png|webp)/.test(f.type))return f;try{const b=await createImageBitmap(f),k=Math.min(1,1600/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=Math.round(b.width*k);c.height=Math.round(b.height*k);c.getContext('2d').drawImage(b,0,0,c.width,c.height);
 const bl=await new Promise(r=>c.toBlob(r,'image/jpeg',.72));return bl&&bl.size<f.size?new File([bl],f.name.replace(/\.\w+$/,'')+'.jpg',{type:'image/jpeg'}):f}catch(e){return f}}
// Tipo de archivo para el ícono de color (por tipo MIME o, si no viene, por la extensión)
// [clave, etiqueta, patrón del tipo MIME, patrón de la extensión del nombre]
const KINDS=[['pdf','PDF',/pdf$/,/\.pdf$/],['doc','Word',/msword|wordprocessingml|opendocument\.text|rtf/,/\.(docx?|odt|rtf)$/],['xls','Excel',/ms-excel|spreadsheetml|opendocument\.spreadsheet|csv/,/\.(xlsx?|ods|csv)$/],
 ['ppt','PPT',/ms-powerpoint|presentationml|opendocument\.presentation/,/\.(pptx?|odp)$/],['img','Foto',/^image\//,/\.(jpe?g|png|webp|gif|heic|heif|bmp)$/],['txt','Texto',/^text\//,/\.(txt|md)$/],['zip','ZIP',/zip|rar|7z/,/\.(zip|rar|7z)$/]];
const kind=f=>{const n=(f.name||'').toLowerCase();for(const k of KINDS)if(f.type?k[2].test(f.type):k[3].test(n))return k;for(const k of KINDS)if(k[3].test(n))return k;return['otro',(ext(f.name).slice(1,5)||'ARCH').toUpperCase()]};
const fsz=b=>b<1048576?Math.max(1,Math.round(b/1024))+' KB':b<1073741824?(b/1048576).toFixed(1)+' MB':(b/1073741824).toFixed(1)+' GB',ext=n=>{const m=/(\.[a-z0-9]{1,5})$/i.exec(n||'');return m?m[1]:''};
// Miniatura de fotos: se crea una sola vez (máx. 320 px) y se guarda junto al archivo, así la lista abre rápido
// Si la foto no se puede leer (p. ej. HEIC) devuelve false, que se guarda para no reintentar en cada apertura
async function mkThumb(b){let i;try{i=await createImageBitmap(b);const k=Math.min(1,320/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);
 c.getContext('2d').drawImage(i,0,0,c.width,c.height);return await new Promise(r=>c.toBlob(r,'image/jpeg',.7))||false}catch(e){return false}finally{i&&i.close&&i.close()}}
// v2.7.0 — PDF con pdf.js de Mozilla (lib/pdfjs, v4.10.38) guardado en la app; se carga solo cuando hay un PDF.
// isEvalSupported:false: el PDF nunca ejecuta código, tampoco en el worker (allí la CSP de la página no aplica).
let PDFJS=null;
function pdfjs(){if(!PDFJS)PDFJS=import(new URL('lib/pdfjs/pdf.min.mjs',document.baseURI).href).then(m=>{m.GlobalWorkerOptions.workerSrc=new URL('lib/pdfjs/pdf.worker.min.mjs',document.baseURI).href;return m}).catch(e=>{PDFJS=null;throw e});return PDFJS}
async function pdfOpen(b){const lib=await pdfjs();return lib.getDocument({data:new Uint8Array(await b.arrayBuffer()),isEvalSupported:false,enableXfa:false}).promise}
// ok(): ¿sigue haciendo falta? (la página pudo salir de la pantalla); la tarea de dibujo queda en cv._t para poder cancelarla
async function pdfPage(doc,n,w,cv,ok=()=>true){const p=await doc.getPage(n);if(!ok())return false;const v0=p.getViewport({scale:1}),v=p.getViewport({scale:w/v0.width});cv.width=Math.ceil(v.width);cv.height=Math.ceil(v.height);
 const x=cv.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,cv.width,cv.height);const t=cv._t=p.render({canvasContext:x,viewport:v});await t.promise;cv._t=null;p.cleanup();return ok()}
// null = no se pudo cargar pdf.js (p. ej. sin internet la primera vez): no se guarda el intento, se reintenta después
async function pdfThumb(b){let doc;try{await pdfjs()}catch(e){return null}try{doc=await pdfOpen(b);const p=await doc.getPage(1),v=p.getViewport({scale:1}),c=document.createElement('canvas');await pdfPage(doc,1,320*Math.min(1,v.width/v.height),c);
 return await new Promise(r=>c.toBlob(r,'image/jpeg',.7))||false}catch(e){return false}finally{doc&&doc.destroy()}}
// TV = versión de las miniaturas: los archivos con un intento más viejo se reintentan una vez (3 desde la v2.8.0, por Office)
const TV=3,isOff=f=>!!offType(f)&&!['img','pdf'].includes(kind(f)[0]),canThumb=f=>['img','pdf'].includes(kind(f)[0])||isOff(f),
thumbFor=f=>kind(f)[0]=='pdf'?pdfThumb(f.blob||f):kind(f)[0]=='img'?mkThumb(f.blob||f):offType(f)?offThumb({name:f.name,type:f.type,blob:f.blob||f}):Promise.resolve(false);
const tileIn=(f,k,t)=>t?`<img alt="" src="${aURL(t)}">${k[0]!='img'?`<i class=kb>${esc(k[1])}</i>`:''}`:`${I(k[0]=='img'?'image':'file')}<b>${esc(k[1])}</b>`;
let aURLs=[],aGen=0;const aURL=b=>{const u=URL.createObjectURL(b);aURLs.push(u);return u},relAdj=()=>{aURLs.forEach(u=>URL.revokeObjectURL(u));aURLs=[];aGen++};
async function adj(){const my=++aGen,s=S.sessions.find(x=>x.id==cur),c=S.courses.find(x=>x.id==s.course_id),l=(await fOf(s.id)).sort((a,b)=>(a.date||'').localeCompare(b.date||'')||(a.at||0)-(b.at||0));
 if(my!=aGen)return;const r=ro(s);aURLs.forEach(u=>URL.revokeObjectURL(u));aURLs=[];
 $('#m').innerHTML=`<div class=edh style="--c:${col(c.color)}"><button class=ic onclick="go('ed','${s.id}')" aria-label="Volver">${I('chevL')}</button><div class=et><i class=tg>${esc(c.abbr)}</i><b>Adjuntos · Sesión ${s.number}</b></div></div>`+(r?`<p class=mu>${I('archive','xs')} Curso archivado: solo lectura. Para cambiar algo, toca Editar en la nota.</p>`:`<button class=btn onclick="$('#fa').click()">${I('plus','xs')}Agregar archivos</button><input id=fa type=file multiple hidden onchange="addF(this.files)"><p class=mu>Se guardan solo en este celular. Las fotos se reducen automáticamente. Máximo 25 MB por archivo.</p>`)+
 (l.length?`<div class=agrid>`+l.map(f=>{const k=kind(f);return`<div class=af><button class="at k-${k[0]}" data-f="${f.id}" onclick="qv('${f.id}')" aria-label="Ver ${esc(f.name)}">${tileIn(f,k,f.thumb)}</button>
 <div class=ai><b class=an>${esc(f.name)}</b>${f.desc?`<span class=ad>${esc(f.desc)}</span>`:''}<small>${fsz(f.size)}${f.date?' · '+fmt(f.date):''}</small></div>
 <div class=ab>${r?'':`<button class=ic onclick="editF('${f.id}')" aria-label="Renombrar o describir ${esc(f.name)}">${I('pencil','xs')}</button>`}<button class=ic onclick="saveF('${f.id}')" aria-label="Guardar en el celular">${I('download','xs')}</button>${r?'':`<button class=ic onclick="delF('${f.id}')" aria-label="Eliminar">${I('trash','xs')}</button>`}</div></div>`}).join('')+`</div>`:`<div class="card note">${I('clip')}<div><b>Aún no hay archivos</b><span class=mu>${r?'Esta clase no tiene archivos.':'Agrega fotos, PDF o documentos de esta clase.'}</span></div></div>`);
 // Archivos sin miniatura (adjuntados antes): se crea ahora. Se para si la vista cambió o se volvió a dibujar,
 // y se relee el registro antes de guardar para no resucitar un archivo borrado ni pisar un nombre recién editado.
 // Los de Office se marcan como intentados ANTES de leerlos: si uno dañado cuelga la app, no se reintenta en cada apertura.
 for(const f of l)if(!f.thumb&&(f.tv||0)<TV&&canThumb(f)){if(isOff(f)){const g0=await fOne(f.id).catch(()=>null);if(!g0||my!=aGen)continue;g0.tv=TV;g0.thumb=false;await fPut(g0).catch(()=>{})}
  const t=await thumbFor(f);if(my!=aGen)return;if(t===null)continue;
  const g=await fOne(f.id).catch(()=>null);if(!g||my!=aGen)continue;g.thumb=t;g.tv=TV;await fPut(g).catch(()=>{});if(my!=aGen)return;
  const b=$(`.af .at[data-f="${f.id}"]`);if(b&&t)b.innerHTML=tileIn(g,kind(g),t)}}
// Renombrar (la extensión se conserva para que el celular sepa con qué abrirlo) y una descripción corta
async function editF(id){const f=await fOne(id);if(!f)return;const e=ext(f.name),base=e?f.name.slice(0,-e.length):f.name;
 const v=await sheet(`<h3>Archivo</h3><label>Nombre${e?` <span class=mu>(${esc(e)})</span>`:''}<input value="${esc(base)}" maxlength=80></label><label>Descripción (opcional)<input value="${esc(f.desc||'')}" maxlength=120 placeholder="Ej.: diapositivas del parcial"></label><button class=btn data-v=val>Guardar</button><button class=btn2 data-v=0>Cancelar</button>`);
 if(!Array.isArray(v))return;const g=await fOne(id);if(!g)return toast('Ese archivo ya no existe',null,'err');
 const n=v[0].trim().replace(/[\\\/:*?"<>|]/g,'')||base||'archivo';g.name=n+e;g.desc=v[1].trim()||undefined;await fPut(g);if(V=='adj')adj();toast('Cambios guardados')}
async function addF(fs){const sid=cur;let n=0;for(let f of fs){f=await comp(f);if(f.size>25*1048576){toast(f.name+' pesa más de 25 MB y no se agregó.',null,'err');continue}try{const id=crypto.randomUUID(),off=isOff(f);let t=off?false:await thumbFor(f);await fPut({id,session_id:sid,name:f.name,type:f.type,size:f.size,blob:f,date:today(),at:Date.now(),thumb:t,tv:t===null?0:TV});n++;
  // Office: primero se guarda el archivo y después se lee para la miniatura (si el archivo cuelga la lectura, ya quedó guardado y marcado)
  if(off){t=await thumbFor(f);const g=await fOne(id);if(g&&t){g.thumb=t;await fPut(g)}}}catch(e){toast('No se pudo guardar '+f.name+' (¿falta espacio?)',null,'err')}}
 navigator.storage&&navigator.storage.persist&&navigator.storage.persist();if(V=='adj'&&cur==sid)adj();if(n)toast(n==1?'Archivo agregado':n+' archivos agregados')}
// Solo fotos y PDF se abren dentro de la app; el resto (p. ej. .html) se descarga para que no ejecute código aquí
async function openF(id){const f=await fOne(id);if(!f)return toast('Ese archivo ya no existe',null,'err');if(!/^(image\/(png|jpeg|webp|gif)|application\/pdf)$/.test(f.type))return saveF(id);const u=URL.createObjectURL(f.blob);window.open(u,'_blank','noopener');setTimeout(()=>URL.revokeObjectURL(u),6e4)}
async function saveF(id){const f=await fOne(id);if(!f)return toast('Ese archivo ya no existe',null,'err');const a=document.createElement('a'),u=URL.createObjectURL(f.blob);a.href=u;a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(u),6e4);toast('Guardado en Descargas')}
async function delF(id){const f=await fOne(id);if(!f)return;await fDel(id);adj();toast('Archivo eliminado',()=>fPut(f).then(()=>V=='adj'&&adj()))}
let bq=0;async function badges(){const k=++bq;let a;try{a=await fAll()}catch(e){return}if(k!=bq)return;const m={};a.forEach(f=>m[f.session_id]=(m[f.session_id]||0)+1);document.querySelectorAll('.s[data-id]').forEach(e=>{const n=m[e.dataset.id];if(n)e.querySelector('span').textContent+=' · 📎'+n})}

// v2.7.0 — Vista rápida a pantalla completa: fotos y PDF dentro de la app; el resto muestra su ficha.
// Atrás (o ✕) la cierra. Las páginas del PDF se dibujan al acercarse a la pantalla y se liberan al alejarse.
let qvState=null,qvBusy=false;
// Un doble toque no abre dos vistas (el historial del botón Atrás quedaría desfasado)
async function qv(id){if(qvState||qvBusy)return;qvBusy=true;let f;try{f=await fOne(id)}finally{qvBusy=false}if(!f)return toast('Ese archivo ya no existe',null,'err');if(qvState)return;const k=kind(f),fro=ro(S.sessions.find(x=>x.id==f.session_id)),inApp=/^(image\/(png|jpeg|webp|gif)|application\/pdf)$/.test(f.type);
 const o=document.createElement('div');o.id='qv';o.className='qv';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');o.setAttribute('aria-label',f.name);
 o.innerHTML=`<div class=qvh><button class=ic onclick="qvClose()" aria-label="Cerrar vista">${I('x')}</button><b>${esc(f.name)}</b><span id=qvp></span></div><div class=qvb id=qvb></div>
 <div class=qvf><button onclick="saveF('${id}')">${I('download','xs')}Guardar</button>${inApp?`<button onclick="openF('${id}')">${I('open','xs')}Abrir afuera</button>`:''}${fro?'':`<button onclick="qvDel('${id}')">${I('trash','xs')}Eliminar</button>`}</div>`;
 document.body.append(o);[$('#m'),$('#tb')].forEach(e=>e.inert=true);history.pushState({qv:1},'');const st=qvState={id,o,urls:[],doc:null,obs:null};onBack=()=>qvClose(true);o.addEventListener('keydown',e=>{if(e.key=='Escape'){e.preventDefault();qvClose()}});o.querySelector('.ic').focus();
 const b=$('#qvb'),msg=t=>{b.innerHTML=`<div class=qvm><div class="at k-${k[0]}">${I(k[0]=='img'?'image':'file')}<b>${esc(k[1])}</b></div><p>${t}</p><small>${fsz(f.size)}${f.date?' · '+fmt(f.date):''}${f.desc?'<br>'+esc(f.desc):''}</small></div>`};
 if(k[0]=='img'&&inApp){const im=new Image();im.alt=f.desc||f.name;im.onerror=()=>msg('No se pudo mostrar esta foto.');const u=URL.createObjectURL(f.blob);st.urls.push(u);im.src=u;b.append(im);return}
 // Word, Excel, PowerPoint, OpenDocument, TXT y CSV: su texto, tablas o diapositivas (js/office.js)
 if(k[0]!='pdf'&&offType(f)){b.innerHTML='<p class=qvm>Cargando…</p>';try{const c=await offRead(f);if(qvState!==st)return;offView(c,b,t=>{$('#qvp').textContent=t});
   b.prepend(Object.assign(document.createElement('p'),{className:'qvn',textContent:'Vista previa solo del texto: sin imágenes ni formato. Para verlo completo, usa “Guardar” y ábrelo con otra app.'}))}
  catch(e){if(qvState===st)msg('No se pudo leer este archivo. Usa “Guardar” para abrirlo con otra app.')}return}
 if(k[0]!='pdf')return msg(k[0]=='img'?'Este formato de foto no se puede mostrar aquí. Usa “Guardar” para abrirla con otra app.':/\.(doc|xls|ppt)$/i.test(f.name)?'Este es un formato antiguo de Office que no se puede leer aquí. Usa “Guardar” para abrirlo con otra app.':'Este tipo de archivo no tiene vista previa. Usa “Guardar” para abrirlo con otra app.');
 b.innerHTML='<p class=qvm>Cargando PDF…</p>';
 try{const doc=await pdfOpen(f.blob);if(qvState!==st)return doc.destroy();st.doc=doc;const n=doc.numPages,p1=(await doc.getPage(1)).getViewport({scale:1}),W=Math.min(b.clientWidth-16,900),dpr=Math.min(2,devicePixelRatio||1,1200/W);
  $('#qvp').textContent=n==1?'1 página':n+' páginas';b.innerHTML='';
  const pages=[...Array(n)].map((_,i)=>{const d=document.createElement('div');d.className='qpg';d.dataset.n=i+1;d.style.aspectRatio=p1.width+'/'+p1.height;d.setAttribute('aria-label','Página '+(i+1));b.append(d);return d});
  st.obs=new IntersectionObserver(es=>es.forEach(e=>{const d=e.target;if(e.isIntersecting&&!d.firstChild){const c=document.createElement('canvas');d.append(c);
    pdfPage(doc,+d.dataset.n,W*dpr,c,()=>c.isConnected).then(r=>{if(r&&c.width)d.style.aspectRatio=c.width+'/'+c.height}).catch(()=>{})}
   else if(!e.isIntersecting&&d.firstChild){const c=d.firstChild;c._t&&c._t.cancel();c.width=0;d.replaceChildren()}}),{root:b,rootMargin:'60% 0px'});
  pages.forEach(d=>st.obs.observe(d))}
 catch(e){if(qvState===st)msg('No se pudo abrir este PDF dentro de la app. Usa “Abrir afuera” o “Guardar”.')}}
function qvClose(fromBack){const st=qvState;if(!st)return;qvState=null;onBack=null;if(!fromBack&&history.state&&history.state.qv){skipPop++;history.back()}
 st.obs&&st.obs.disconnect();st.doc&&st.doc.destroy();st.urls.forEach(u=>URL.revokeObjectURL(u));st.o.remove();[$('#m'),$('#tb')].forEach(e=>e.inert=false);const t=$(`.at[data-f="${st.id}"]`);t&&t.focus()}
function qvDel(id){qvClose();delF(id)}
