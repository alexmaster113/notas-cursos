// v2.9.0 — Copia completa en .zip: datos.json (cursos, notas, tareas, ciclos) + adjuntos/<curso>/<sesión>/<archivo>
// + adjuntos/lista.json (a qué sesión pertenece cada archivo, su nombre y descripción). Se abre en cualquier PC.
// Los archivos van sin recomprimir (fotos y PDF ya vienen comprimidos y así no se carga todo en memoria); el JSON va comprimido.

// --- Escritor de ZIP (el lector está en js/office.js) ---
const CRCT=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
async function crc32(b){let c=0xFFFFFFFF;const r=b.stream().getReader();for(;;){const{done,value}=await r.read();if(done)break;for(let i=0;i<value.length;i++)c=CRCT[(c^value[i])&255]^(c>>>8)}return(c^0xFFFFFFFF)>>>0}
async function zipMake(list,prog){const te=new TextEncoder(),parts=[],cd=[],d=new Date(),dd=(d.getFullYear()-1980)<<9|(d.getMonth()+1)<<5|d.getDate(),tt=d.getHours()<<11|d.getMinutes()<<5|d.getSeconds()>>1;let off=0;
 for(let i=0;i<list.length;i++){const e=list[i],nm=te.encode(e.name),crc=await crc32(e.blob),data=e.deflate?await new Response(e.blob.stream().pipeThrough(new CompressionStream('deflate-raw'))).blob():e.blob,m=e.deflate?8:0;
  const h=new DataView(new ArrayBuffer(30)),c=new DataView(new ArrayBuffer(46));
  // bit 11 = nombres en UTF-8 (tildes y ñ se ven bien al abrirlo en la PC)
  [[h,4],[c,6]].forEach(([v,o])=>{v.setUint16(o,20,true);v.setUint16(o+2,0x800,true);v.setUint16(o+4,m,true);v.setUint16(o+6,tt,true);v.setUint16(o+8,dd,true);v.setUint32(o+10,crc,true);v.setUint32(o+14,data.size,true);v.setUint32(o+18,e.blob.size,true);v.setUint16(o+22,nm.length,true)});
  h.setUint32(0,0x04034b50,true);c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint32(42,off,true);
  parts.push(h.buffer,nm,data);cd.push(c.buffer,nm);off+=30+nm.length+data.size;if(off>4e9)throw new Error('La copia pasa de 4 GB');prog&&prog(i+1,list.length)}
 const cdl=cd.reduce((a,x)=>a+x.byteLength,0),z=new DataView(new ArrayBuffer(22));z.setUint32(0,0x06054b50,true);z.setUint16(8,list.length,true);z.setUint16(10,list.length,true);z.setUint32(12,cdl,true);z.setUint32(16,off,true);
 return new Blob([...parts,...cd,z.buffer],{type:'application/zip'})}
// Nombre válido en Windows/Android para carpetas y archivos del .zip
const safeN=s=>String(s||'').replace(/[\u0000-\u001f\\/:*?"<>|]/g,'').replace(/^[.\s]+|[.\s]+$/g,'').slice(0,120);

// --- Exportar ---
// Mientras se arma o se importa una copia, la app queda bloqueada (así no se escribe en notas que se van a reemplazar)
let backBusy=false;const lockUI=on=>[$('#m'),$('#tb')].forEach(e=>e.inert=on);
const MAXZ=1.5e9,MAXF=5000;
async function expZip(){if(backBusy)return toast('Ya hay una copia en curso');backBusy=true;lockUI(true);try{const files=await fAll(),used=new Set(),meta=[],tot=files.reduce((a,f)=>a+(f.size||0),0);
 // Límites del ZIP sin zip64 y de memoria del celular: se avisa antes de trabajar, no al final
 if(tot>MAXZ||files.length>MAXF)throw new Error(`hay ${files.length} adjuntos (${fsz(tot)}); el máximo para una copia es ${MAXF} archivos y ${fsz(MAXZ)}. Guarda algunos en el celular y elimínalos de la app.`);
 const
  list=[{name:'datos.json',deflate:true,blob:new Blob([JSON.stringify({app:'notas-cursos',version:VERSION,fecha:today(),cycles:S.cycles,courses:S.courses,sessions:S.sessions,tasks:S.tasks})])}];
 for(const f of files){const s=S.sessions.find(x=>x.id==f.session_id),c=s&&S.courses.find(x=>x.id==s.course_id),dir=`adjuntos/${safeN(c?c.abbr:'')||'Sin curso'}/${s?'Sesión '+s.number:'Sin sesión'}/`,n=safeN(f.name)||'archivo';
  let p=dir+n,k=2;while(used.has(p.toLowerCase()))p=dir+n.replace(/(\.[^.]*)?$/,` (${k++})$1`);used.add(p.toLowerCase());
  list.push({name:p,blob:f.blob});meta.push({path:p,id:f.id,session_id:f.session_id,name:f.name,type:f.type,date:f.date,at:f.at,desc:f.desc})}
 list.push({name:'adjuntos/lista.json',deflate:true,blob:new Blob([JSON.stringify(meta)])});
 toast('Preparando la copia…');const zip=await zipMake(list,(i,n)=>{if(n>3&&i%3==0)toast(`Preparando la copia… ${Math.round(i/n*100)} %`)});
 const a=document.createElement('a'),u=URL.createObjectURL(zip);a.href=u;a.download=`notas-respaldo-${today()}.zip`;a.click();setTimeout(()=>URL.revokeObjectURL(u),6e4);
 S.lastBackup=today();save();lockUI(false);if(V=='cfg')cfg();info('Copia lista',`${pl(files.length,'adjunto','adjuntos')} · ${fsz(zip.size)}. Quedó en Descargas como “notas-respaldo-${today()}.zip”. Guárdala en tu PC o en otro lugar: si la dejas solo en este celular, no te protege si lo pierdes.`)}
 catch(e){toast('No se pudo crear la copia: '+(e.message||e),null,'err')}finally{backBusy=false;lockUI(false)}}

// "1 curso, 3 sesiones y 1 tarea"
const pl=(n,a,b)=>n+' '+(n==1?a:b),cuenta=j=>`${pl(live(j.courses).length,'curso','cursos')}, ${pl(live(j.sessions).length,'sesión','sesiones')} y ${pl(live(j.tasks||[]).length,'tarea','tareas')}`;
// --- Importar (.zip completo o .json de antes): notas y tareas se reemplazan; los adjuntos se suman sin duplicar ---
async function impAny(f){if(!f)return;const fi=$('#fi');if(fi)fi.value='';const head=new Uint8Array(await f.slice(0,2).arrayBuffer());if(head[0]==0x50&&head[1]==0x4b)return impZip(f);return imp(f)}
const MIME=/^[\w.+-]{1,60}\/[\w.+-]{1,80}$/;
// Reemplazar de verdad: lo que no viene en la copia se marca borrado (va a la Papelera y se borra también en la nube)
function replaceAll(j){for(const T in COLS){const keep=new Set(j[T].map(x=>x.id));S[T].forEach(x=>{if(!keep.has(x.id)&&!x.deleted){x.deleted=true;x._d=1;j[T].push(x)}});S[T]=j[T]}save();sched()}
const str=v=>typeof v=='string';
async function impZip(f){if(backBusy)return toast('Ya hay una copia en curso');let z,j,meta=[];
 // Presupuesto de descompresión: el espacio libre del celular (o 2 GB); además cada archivo tiene su tope de 25 MB
 let free=2e9;try{const e=navigator.storage&&await navigator.storage.estimate();if(e&&e.quota)free=Math.min(free,e.quota-(e.usage||0))}catch(e){}
 try{z=await zipOpen(f);z.budget=free+5e7;const d=await zipGet(z,'datos.json',3e7);if(!d)throw 0;j=JSON.parse(await d.text());if(!Array.isArray(j.courses)||!Array.isArray(j.sessions))throw 0;
  for(const T in COLS)j[T]=cleanRows(T,j[T]);const m=await zipGet(z,'adjuntos/lista.json',2e7);if(m)meta=JSON.parse(await m.text())}catch(e){return toast('Esta copia no es válida',null,'err')}
 // Solo entradas con forma válida, de una sesión que viene en la copia, y cada archivo del ZIP una sola vez (una copia manipulada no puede repetirlo miles de veces)
 const ses=new Set(j.sessions.map(s=>s.id)),paths=new Set();
 meta=(Array.isArray(meta)?meta:[]).filter(x=>x&&str(x.id)&&UU.test(x.id)&&str(x.session_id)&&ses.has(x.session_id)&&str(x.path)&&z.M.has(x.path)&&z.M.get(x.path).us<=25*1048576&&!paths.has(x.path)&&paths.add(x.path)).slice(0,MAXF);
 const have=new Set((await fAll()).map(x=>x.id)),nuevos=meta.filter(x=>!have.has(x.id)),mb=nuevos.reduce((a,x)=>a+z.M.get(x.path).us,0);
 if(mb>free)return info('No hay espacio suficiente',`Los adjuntos de la copia ocupan ${fsz(mb)} y en el celular quedan unos ${fsz(Math.max(0,free))} libres para la app.`);
 if(!await ask('¿Importar esta copia?',`Tiene ${cuenta(j)}, que reemplazan todo lo que hay ahora en la app (lo que no esté en la copia irá a la Papelera). `+
  (nuevos.length?`Además trae ${pl(nuevos.length,'adjunto nuevo','adjuntos nuevos')} (${fsz(mb)}) que ${nuevos.length==1?'se suma':'se suman'} a los que ya tienes.`:meta.length?'Sus adjuntos ya están en este celular.':'No trae adjuntos.'),{ok:'Importar',danger:true}))return;
 backBusy=true;lockUI(true);let ok=0,bad=0;try{replaceAll(j);
  for(let i=0;i<nuevos.length;i++){const x=nuevos[i];try{const b=await zipGet(z,x.path,25*1048576+1);if(!b)throw 0;
    // El archivo debe llegar intacto: si el .zip se dañó (descarga a medias), no se guarda
    if(await crc32(b)!==z.M.get(x.path).crc)throw 0;const type=str(x.type)&&MIME.test(x.type)?x.type:'';
    await fPut({id:x.id,session_id:x.session_id,name:safeN(str(x.name)?x.name:'')||'archivo',type,size:b.size,blob:new Blob([b],{type}),date:str(x.date)&&FD.test(x.date)?x.date:today(),at:Number.isFinite(+x.at)?+x.at:Date.now(),desc:str(x.desc)&&x.desc.slice(0,120)||undefined,tv:0});ok++}
   catch(e){bad++}if(nuevos.length>3&&(i+1)%3==0)toast(`Importando adjuntos… ${i+1} de ${nuevos.length}`)}}
 finally{backBusy=false;lockUI(false)}navigator.storage&&navigator.storage.persist&&navigator.storage.persist();if(V=='cfg'||V=='')home();
 toast(bad?`Copia importada; ${pl(bad,'adjunto no se pudo','adjuntos no se pudieron')} guardar (archivo dañado o falta espacio)`:ok?`Copia importada con ${pl(ok,'adjunto','adjuntos')}`:'Copia importada',null,bad?'err':'')}

// --- Medidor de espacio y último respaldo (se llena al abrir Ajustes) ---
const dias=d=>Math.round((dt(today())-dt(d))/864e5);
async function espacio(){const box=$('#esp');if(!box)return;let n=0,b=0;try{for(const f of await fAll()){n++;b+=f.size||0}}catch(e){}
 let est=null,prot=null;try{est=navigator.storage&&await navigator.storage.estimate();prot=navigator.storage&&await navigator.storage.persisted()}catch(e){}if(!$('#esp'))return;
 const lb=S.lastBackup,old=n&&(!lb||dias(lb)>30),row=(ic,t,s,extra='')=>`<div class=it>${I(ic)}<span>${t}<small>${s}</small></span>${extra}</div>`;
 box.innerHTML=(old?`<div class="card note warn">${I('archive')}<div><b>${lb?'Hace más de un mes que no haces una copia completa':'Aún no tienes una copia de tus adjuntos'}</b><span class=mu>Tus adjuntos solo están en este celular. Descarga una copia completa y guárdala en tu PC o en otro lugar.</span></div></div>`:'')+
  `<div class=grp>${row('clip','Adjuntos',n?`${n} ${n==1?'archivo':'archivos'} · ${fsz(b)}`:'Ninguno todavía')}`+
  (est&&est.quota?row('folder','Espacio de la app en el celular',`Usa ${fsz(est.usage||0)} de ${fsz(est.quota)} disponibles`):'')+
  (prot==null?'':row('check','Protección contra borrado automático',prot?'Activada: el celular no borra los adjuntos aunque le falte espacio':'No activada: si al celular le falta espacio, podría borrarlos',prot?'':`<button class=sm onclick="navigator.storage.persist().then(espacio)">Activar</button>`))+
  row('clock','Último respaldo completo',lb?(dias(lb)==0?'Hoy':dias(lb)==1?'Ayer':`Hace ${dias(lb)} días`)+' ('+fmt(lb)+')':'Nunca')+`</div>`}
