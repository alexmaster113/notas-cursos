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
const fsz=b=>b<1048576?Math.max(1,Math.round(b/1024))+' KB':(b/1048576).toFixed(1)+' MB',ext=n=>{const m=/(\.[a-z0-9]{1,5})$/i.exec(n||'');return m?m[1]:''};
// Miniatura de fotos: se crea una sola vez (máx. 320 px) y se guarda junto al archivo, así la lista abre rápido
// Si la foto no se puede leer (p. ej. HEIC) devuelve false, que se guarda para no reintentar en cada apertura
async function mkThumb(b){let i;try{i=await createImageBitmap(b);const k=Math.min(1,320/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);
 c.getContext('2d').drawImage(i,0,0,c.width,c.height);return await new Promise(r=>c.toBlob(r,'image/jpeg',.7))||false}catch(e){return false}finally{i&&i.close&&i.close()}}
let aURLs=[],aGen=0;const aURL=b=>{const u=URL.createObjectURL(b);aURLs.push(u);return u},relAdj=()=>{aURLs.forEach(u=>URL.revokeObjectURL(u));aURLs=[];aGen++};
async function adj(){const my=++aGen,s=S.sessions.find(x=>x.id==cur),c=S.courses.find(x=>x.id==s.course_id),l=(await fOf(s.id)).sort((a,b)=>(a.date||'').localeCompare(b.date||'')||(a.at||0)-(b.at||0));
 if(my!=aGen)return;aURLs.forEach(u=>URL.revokeObjectURL(u));aURLs=[];
 $('#m').innerHTML=`<div class=edh style="--c:${col(c.color)}"><button class=ic onclick="go('ed','${s.id}')" aria-label="Volver">${I('chevL')}</button><div class=et><i class=tg>${esc(c.abbr)}</i><b>Adjuntos · Sesión ${s.number}</b></div></div><button class=btn onclick="$('#fa').click()">${I('plus','xs')}Agregar archivos</button><input id=fa type=file multiple hidden onchange="addF(this.files)"><p class=mu>Se guardan solo en este celular. Las fotos se reducen automáticamente. Máximo 25 MB por archivo.</p>`+
 (l.length?`<div class=agrid>`+l.map(f=>{const k=kind(f);return`<div class=af><button class="at k-${k[0]}" onclick="openF('${f.id}')" aria-label="Abrir ${esc(f.name)}">${f.thumb?`<img alt="" src="${aURL(f.thumb)}">`:`${I(k[0]=='img'?'image':'file')}<b>${esc(k[1])}</b>`}</button>
 <div class=ai><b class=an>${esc(f.name)}</b>${f.desc?`<span class=ad>${esc(f.desc)}</span>`:''}<small>${fsz(f.size)}${f.date?' · '+fmt(f.date):''}</small></div>
 <div class=ab><button class=ic onclick="editF('${f.id}')" aria-label="Renombrar o describir ${esc(f.name)}">${I('pencil','xs')}</button><button class=ic onclick="saveF('${f.id}')" aria-label="Guardar en el celular">${I('download','xs')}</button><button class=ic onclick="delF('${f.id}')" aria-label="Eliminar">${I('trash','xs')}</button></div></div>`}).join('')+`</div>`:`<div class="card note">${I('clip')}<div><b>Aún no hay archivos</b><span class=mu>Agrega fotos, PDF o documentos de esta clase.</span></div></div>`);
 // Fotos adjuntadas antes de la v2.6.0: su miniatura se crea ahora. Se para si la vista cambió o se volvió a dibujar,
 // y se relee el registro antes de guardar para no resucitar un archivo borrado ni pisar un nombre recién editado.
 for(const f of l)if(f.thumb===undefined&&/^image\//.test(f.type)){const t=await mkThumb(f.blob);if(my!=aGen)return;
  const g=await fOne(f.id).catch(()=>null);if(!g||my!=aGen)continue;g.thumb=t;await fPut(g).catch(()=>{});if(my!=aGen)return;
  const b=$(`.af .at[onclick="openF('${f.id}')"]`);if(b&&t)b.innerHTML=`<img alt="" src="${aURL(t)}">`}}
// Renombrar (la extensión se conserva para que el celular sepa con qué abrirlo) y una descripción corta
async function editF(id){const f=await fOne(id);if(!f)return;const e=ext(f.name),base=e?f.name.slice(0,-e.length):f.name;
 const v=await sheet(`<h3>Archivo</h3><label>Nombre${e?` <span class=mu>(${esc(e)})</span>`:''}<input value="${esc(base)}" maxlength=80></label><label>Descripción (opcional)<input value="${esc(f.desc||'')}" maxlength=120 placeholder="Ej.: diapositivas del parcial"></label><button class=btn data-v=val>Guardar</button><button class=btn2 data-v=0>Cancelar</button>`);
 if(!Array.isArray(v))return;const g=await fOne(id);if(!g)return toast('Ese archivo ya no existe',null,'err');
 const n=v[0].trim().replace(/[\\\/:*?"<>|]/g,'')||base||'archivo';g.name=n+e;g.desc=v[1].trim()||undefined;await fPut(g);if(V=='adj')adj();toast('Cambios guardados')}
async function addF(fs){const sid=cur;let n=0;for(let f of fs){f=await comp(f);if(f.size>25*1048576){toast(f.name+' pesa más de 25 MB y no se agregó.',null,'err');continue}try{await fPut({id:crypto.randomUUID(),session_id:sid,name:f.name,type:f.type,size:f.size,blob:f,date:today(),at:Date.now(),thumb:/^image\//.test(f.type)?await mkThumb(f):false});n++}catch(e){toast('No se pudo guardar '+f.name+' (¿falta espacio?)',null,'err')}}
 navigator.storage&&navigator.storage.persist&&navigator.storage.persist();if(V=='adj'&&cur==sid)adj();if(n)toast(n==1?'Archivo agregado':n+' archivos agregados')}
// Solo fotos y PDF se abren dentro de la app; el resto (p. ej. .html) se descarga para que no ejecute código aquí
async function openF(id){const f=await fOne(id);if(!f)return toast('Ese archivo ya no existe',null,'err');if(!/^(image\/(png|jpeg|webp|gif)|application\/pdf)$/.test(f.type))return saveF(id);window.open(URL.createObjectURL(f.blob),'_blank','noopener')}
async function saveF(id){const f=await fOne(id);if(!f)return toast('Ese archivo ya no existe',null,'err');const a=document.createElement('a');a.href=URL.createObjectURL(f.blob);a.download=f.name;a.click();toast('Guardado en Descargas')}
async function delF(id){const f=await fOne(id);if(!f)return;await fDel(id);adj();toast('Archivo eliminado',()=>fPut(f).then(()=>V=='adj'&&adj()))}
let bq=0;async function badges(){const k=++bq;let a;try{a=await fAll()}catch(e){return}if(k!=bq)return;const m={};a.forEach(f=>m[f.session_id]=(m[f.session_id]||0)+1);document.querySelectorAll('.s[data-id]').forEach(e=>{const n=m[e.dataset.id];if(n)e.querySelector('span').textContent+=' · 📎'+n})}
