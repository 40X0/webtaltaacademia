// Muestra en el inicio las fotos que sube el personal
const SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';
try{
  const [{ initializeApp }, F] = await Promise.all(['app','firestore'].map(m => import(`${SDK}firebase-${m}.js`)));
  const db = F.getFirestore(initializeApp(window.FIREBASE_CONFIG, 'publico'));
  const snap = await F.getDocs(F.collection(db, 'ingresantes'));
  const lista = snap.docs.map(d => d.data()).sort((a,b) => b.anio - a.anio || a.nombre.localeCompare(b.nombre));
  for(const x of lista.filter(x => x.tipo === 'galeria')){
    const img = document.createElement('img'); img.src = x.foto; img.alt = x.nombre || 'Foto de Grupo Talta'; img.loading = 'lazy';
    document.getElementById('listaGaleria').prepend(img);
  }
  const ingresantes = lista.filter(x => x.tipo !== 'galeria');
  for(const x of ingresantes){
    const item = document.createElement('figure');
    const img = document.createElement('img'); img.src = x.foto; img.alt = x.nombre; img.loading = 'lazy';
    const nombre = document.createElement('b'); nombre.textContent = x.nombre;
    const detalle = document.createElement('span'); detalle.textContent = [x.carrera, x.anio].filter(Boolean).join(' · ');
    item.append(img, nombre, detalle);
    document.getElementById('listaIngresantes').append(item);
  }
  document.getElementById('sinIngresantes').hidden = ingresantes.length > 0;
}catch(e){ console.error('No se cargaron los ingresantes:', e); }
