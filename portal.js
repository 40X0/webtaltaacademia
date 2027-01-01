const SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function ruta(){
  const enPortal = location.hash === '#alumno';
  $('portal').hidden = !enPortal; $('publico').hidden = enPortal;
  if(enPortal) scrollTo(0,0);
  else if(location.hash) document.querySelector(location.hash)?.scrollIntoView();
}
addEventListener('hashchange', ruta); ruta();

let registro = false;
$('cambiar').onclick = () => {
  registro = !registro;
  $('soloRegistro').hidden = !registro; $('dni').required = $('nac').required = registro;
  $('titulo').textContent = registro ? 'Crea tu cuenta' : 'Portal del estudiante';
  $('entrar').textContent = registro ? 'Registrarme' : 'Entrar';
  $('cambiar').textContent = registro ? 'Ya tengo cuenta' : '¿Primera vez? Crea tu cuenta';
  $('error').textContent = '';
};

const [{ initializeApp }, A, F] = await Promise.all(['app','auth','firestore'].map(m => import(`${SDK}firebase-${m}.js`)));
// Nombre propio para no cerrar la sesión del personal en el mismo equipo
const app = initializeApp(window.FIREBASE_CONFIG, 'alumno');
const auth = A.getAuth(app), db = F.getFirestore(app);
await A.setPersistence(auth, A.browserSessionPersistence); // la sesión termina al cerrar la pestaña

const fila = celdas => '<tr>' + celdas.map(c => `<td>${esc(c)}</td>`).join('') + '</tr>';

// Fila desplegable con cada pregunta
function respuestas(det){
  if(!det?.length) return '';
  const chips = det.map(q => {
    const [tipo, texto] = !q.m ? ['blanco', `en blanco → ${q.c}`] : q.m === q.c ? ['bien', `${q.m} ✓`] : ['mal', `${q.m} → ${q.c}`];
    return `<span class="chip ${tipo}">${esc(q.n)}. ${esc(texto)}</span>`;
  }).join('');
  return `<tr><td colspan="7" style="white-space:normal"><details><summary>Ver mis respuestas</summary><p>Verde = bien · Rojo = mal (marcaste → correcta) · Gris = en blanco</p>${chips}</details></td></tr>`;
}

// Devuelve false si la cuenta no está vinculada a un alumno
async function cargar(){
  try{
    const perfil = await F.getDoc(F.doc(db, 'perfiles', auth.currentUser.uid));
    if(!perfil.exists()) return false;
    const dni = perfil.data().dni;
    const [ficha, asis, exam] = await Promise.all([
      F.getDoc(F.doc(db, 'alumnos', dni)),
      F.getDocs(F.collection(db, 'alumnos', dni, 'asistencia')),
      F.getDocs(F.collection(db, 'alumnos', dni, 'examenes'))
    ]);
    if(!ficha.exists()) return false;
    const a = asis.docs.map(d => d.data()).sort((x,y) => (y.f + y.t).localeCompare(x.f + x.t));
    const e = exam.docs.map(d => d.data()).sort((x,y) => String(y.fecha).localeCompare(String(x.fecha)));
    $('nombre').textContent = `${ficha.data().nombres} ${ficha.data().apellidos}`;
    $('nDias').textContent = new Set(a.filter(x => x.e).map(x => x.f)).size;
    $('nExam').textContent = e.length;
    $('tExam').innerHTML = e.map(x => fila([x.nombre, x.fecha, x.puntaje, x.bien, x.mal, x.blanco, `${x.puesto} de ${x.total}`]) + respuestas(x.detalle)).join('') || '<tr><td colspan="7">Aún no hay resultados.</td></tr>';
    $('tAsis').innerHTML = a.map(x => fila([x.f, x.t === 'AM' ? 'Mañana' : 'Tarde', x.e || 'Justificado', x.s || '—'])).join('') || '<tr><td colspan="4">Aún no hay registros.</td></tr>';
    $('vistaLogin').hidden = true; $('vistaAlumno').hidden = false;
    return true;
  }catch(err){
    if(err.code === 'permission-denied') return false;
    throw err;
  }
}

async function registrar(correo, clave){
  const dni = $('dni').value.trim(), nacimiento = $('nac').value;
  if(!/^\d{6,8}$/.test(dni)) throw { code:'dni' };
  let cred, nueva = true;
  try{ cred = await A.createUserWithEmailAndPassword(auth, correo, clave); }
  catch(e){
    if(e.code !== 'auth/email-already-in-use') throw e;
    cred = await A.signInWithEmailAndPassword(auth, correo, clave); nueva = false;
  }
  try{
    const lote = F.writeBatch(db);
    lote.set(F.doc(db, 'cuentas', dni), { uid:cred.user.uid, nacimiento });
    lote.set(F.doc(db, 'perfiles', cred.user.uid), { dni });
    await lote.commit();
  }catch(e){
    if(nueva) await A.deleteUser(cred.user); else await A.signOut(auth);
    throw e;
  }
}

const MENSAJES = {
  dni:'Escribe un DNI válido.',
  'permission-denied':'Los datos no coinciden o ese DNI ya tiene cuenta. Consulta en secretaría.',
  'auth/invalid-credential':'Correo o contraseña incorrectos.',
  'auth/email-already-in-use':'Ese correo ya tiene cuenta.'
};

$('form').addEventListener('submit', async ev => {
  ev.preventDefault();
  $('error').textContent = ''; $('entrar').disabled = true;
  try{
    const correo = $('correo').value.trim(), clave = $('clave').value;
    if(registro) await registrar(correo, clave);
    else await A.signInWithEmailAndPassword(auth, correo, clave);
    if(!await cargar()){
      await A.signOut(auth);
      $('error').textContent = 'Esta cuenta no está vinculada. Toca "Crea tu cuenta" y usa este mismo correo y contraseña.';
    }
  }catch(e){
    console.error(e);
    $('error').textContent = MENSAJES[e.code] || 'No se pudo completar. Inténtalo de nuevo.';
  }
  $('entrar').disabled = false;
});

$('olvide').onclick = async () => {
  const correo = $('correo').value.trim();
  if(!correo){ $('error').textContent = 'Escribe tu correo y vuelve a tocar.'; return; }
  try{
    await A.sendPasswordResetEmail(auth, correo);
    $('error').textContent = 'Si ese correo tiene cuenta, te llegará un enlace (revisa spam).';
  }catch(e){ $('error').textContent = 'No se pudo enviar.'; }
};

$('salir').onclick = async () => { await A.signOut(auth); location.reload(); };

await auth.authStateReady();
if(auth.currentUser) await cargar();
