// Muestra en el inicio las fotos que sube el personal
// Flechas: avanzan de tres en tres (una en el celular)
function flechas(){
  for(const c of document.querySelectorAll('.carrusel')){
    const pista = c.querySelector('.pista'), barra = c.querySelector('.flechas');
    const [antes, despues] = barra.children;
    const revisar = () => {
      const resto = pista.scrollWidth - pista.clientWidth;
      barra.hidden = resto < 5;
      antes.disabled = pista.scrollLeft < 5;
      despues.disabled = pista.scrollLeft > resto - 5;
    };
    barra.onclick = e => { const b = e.target.closest('button'); if(b) pista.scrollBy({ left: b.dataset.d * (pista.clientWidth + 20), behavior:'smooth' }); };
    pista.onscroll = revisar;
    new ResizeObserver(revisar).observe(pista);
    revisar();
  }
}
flechas();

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
    // Nombres sacados del archivo (solo números) no se muestran; el afiche ya lo dice
    if(/^[\d_]+n?$/.test(x.nombre)) nombre.textContent = '';
    item.append(img);
    if(nombre.textContent || x.carrera) item.append(nombre, detalle);
    document.getElementById('listaIngresantes').append(item);
  }
  document.getElementById('sinIngresantes').hidden = ingresantes.length > 0;
  flechas();
}catch(e){ console.error('No se cargaron los ingresantes:', e); }
