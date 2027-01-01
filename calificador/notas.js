// Envía los resultados del Calificador a cada alumno (por DNI)
const SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';
const [{ getApps, getApp }, A, F] = await Promise.all(['app','auth','firestore'].map(m => import(`${SDK}firebase-${m}.js`)));
while(!getApps().some(a => a.name === '[DEFAULT]')) await new Promise(r => setTimeout(r, 500));
const auth = A.getAuth(getApp()), db = F.getFirestore(getApp());
let parar = null, cola = Promise.resolve();

A.onAuthStateChanged(auth, u => {
  parar?.(); parar = null;
  if(!u) return;
  parar = F.onSnapshot(F.collection(db, 'usuarios', u.uid, 'examenes'), snap => {
    cola = cola.then(() => publicar(u.uid, snap)).catch(e => console.error('No se publicaron las notas:', e));
  });
});

// Por pregunta: número, lo que marcó y la respuesta correcta
function detalle(clave, marcadas){
  if(!clave || !marcadas) return [];
  return Object.keys(clave).map(Number).sort((a,b) => a - b).filter(n => clave[n].a)
    .map(n => ({ n, m: marcadas[n-1] && marcadas[n-1] !== '-' ? marcadas[n-1] : '', c: clave[n].a }));
}

async function publicar(uid, snap){
  const registro = F.doc(db, 'usuarios', uid, 'datos', 'publicado');
  const previo = (await F.getDoc(registro)).data() || {};
  for(const d of snap.docs){
    const x = d.data(), antes = previo[d.id];
    if(antes && antes.t === x.t && antes.v === 2) continue;
    if(x.d) continue; // examen borrado: las notas quedan en el historial del alumno
    const q = JSON.parse(x.j);
    const orden = [...q.res].sort((a,b) => b.p - a.p || b.k - a.k);
    const validos = orden.filter(r => /^\d{6,8}$/.test(r.dni));
    const ref = dni => F.doc(db, 'alumnos', dni, 'examenes', `${uid}_${d.id}`);
    const dnis = validos.map(r => r.dni);
    await Promise.all([
      ...validos.map(r => F.setDoc(ref(r.dni), {
        nombre:q.name || '', fecha:q.date || '', puntaje:r.p, bien:r.k, mal:r.x ?? '', blanco:r.b ?? '',
        puesto: orden.findIndex(o => o.p === r.p && o.k === r.k) + 1, total:orden.length,
        detalle: detalle(q.keys?.[r.v], r.s)
      })),
      ...(antes?.dnis || []).filter(n => !dnis.includes(n)).map(n => F.deleteDoc(ref(n)))
    ]);
    await F.setDoc(registro, { [d.id]: { t:x.t, v:2, dnis } }, { merge:true });
  }
}
