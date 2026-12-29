const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VISTAS = ['escanear', 'clientes', 'qr', 'ajustes'];
let actual = null, lector = null, espera, apagaAviso, ocupado = false;

function toast(texto) {
  clearTimeout(apagaAviso);
  if (/fetch|network/i.test(texto)) texto = 'Sin conexión. Inténtalo de nuevo.';
  $('aviso').textContent = texto;
  if (texto) apagaAviso = setTimeout(() => $('aviso').textContent = '', 3500);
}

function verEntrada(texto) {
  $('entrada').hidden = false;
  $('pestanas').hidden = true;
  VISTAS.forEach((v) => $('v-' + v).hidden = true);
  toast(texto || '');
}

async function entrar() {
  const { data, error } = await db.rpc('es_personal');
  // Sin conexión no se cierra la sesión guardada
  if (error) return verEntrada('Sin conexión. Cierra y vuelve a abrir el panel.');
  if (data !== true) {
    await db.auth.signOut();
    return verEntrada('Este usuario no está dado de alta como personal.');
  }
  const sesion = await db.auth.getSession();
  $('usuario').textContent = sesion.data.session?.user?.email || '';
  $('entrada').hidden = true;
  $('pestanas').hidden = false;
  ver('escanear');
}

function ver(vista) {
  pararCamara();
  VISTAS.forEach((v) => $('v-' + v).hidden = v !== vista);
  document.querySelectorAll('nav button').forEach((b) =>
    b.dataset.v === vista ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  if (vista === 'clientes') listar();
  if (vista === 'qr') mostrarQR();
}

function mostrarQR(token) {
  const web = new URL('index.html', location.href).href;
  $('titulo').textContent = token ? 'Recupera tu tarjeta' : 'Consigue tu tarjeta';
  $('nota').textContent = token ? 'Que el cliente lo escanee con su móvil.' : '10 sellos = 50 % de descuento';
  $('imprimir').hidden = !!token;
  pintarQR($('qr'), token ? web + '#t=' + token : web);
}

async function listar() {
  const texto = $('buscar').value.trim();
  const { data, error } = await db.rpc('buscar_clientes', { p_texto: texto });
  if (error) return toast(error.message);
  if (texto !== $('buscar').value.trim()) return;
  $('resultados').textContent = '';
  for (const c of data) {
    const b = document.createElement('button');
    b.className = 'fila-cliente';
    const nombre = document.createElement('strong');
    nombre.textContent = c.nombre;
    const alta = document.createElement('small');
    alta.textContent = 'Alta ' + new Date(c.creado_en).toLocaleDateString('es-ES');
    nombre.append(alta);
    const marca = document.createElement('span');
    marca.className = 'pastilla' + (c.sellos >= 10 ? ' lleno' : '');
    marca.textContent = c.sellos + '/10';
    b.append(nombre, marca);
    b.onclick = () => abrir(c.token);
    $('resultados').append(b);
  }
  if (!data.length) {
    const p = document.createElement('p');
    p.className = 'vacio';
    p.textContent = texto ? 'No hay clientes con ese nombre.' : 'Todavía no hay clientes.';
    $('resultados').append(p);
  }
}

async function refrescar() {
  const token = actual;
  const { data, error } = await db.rpc('mi_tarjeta', { p_token: token });
  if (token !== actual) return false;
  if (error) { toast(error.message); return false; }
  if (!data.length) { toast('Tarjeta no encontrada.'); return false; }
  const { nombre, sellos } = data[0];
  $('quien').textContent = nombre;
  $('cuenta').textContent = sellos + '/10';
  pintarSellos($('sellos'), sellos);
  $('sumar').hidden = sellos >= 10;
  $('canjear').hidden = sellos < 10;
  $('quitar').hidden = sellos === 0;
  return true;
}

async function abrir(token) {
  actual = token;
  if (!await refrescar()) { actual = null; return; }
  if ($('ficha').hidden) history.pushState({ ficha: true }, '');
  $('ficha').hidden = false;
}

function cerrarFicha() {
  actual = null;
  $('ficha').hidden = true;
  if (!$('v-clientes').hidden) listar();
}

async function accion(funcion, hecho) {
  if (ocupado) return;
  ocupado = true;
  const botones = document.querySelectorAll('#ficha button:not(#atras)');
  botones.forEach((b) => b.disabled = true);
  const { error } = await db.rpc(funcion, { p_token: actual });
  if (error) toast(error.message);
  else { toast(hecho); navigator.vibrate?.(60); }
  if (funcion === 'borrar_cliente' && !error) history.back();
  else await refrescar();
  botones.forEach((b) => b.disabled = false);
  ocupado = false;
}

function pararCamara() {
  $('camara').hidden = true;
  $('escanear').hidden = false;
  if (!lector) return;
  const l = lector;
  lector = null;
  l.arranque.then(() => l.stop()).then(() => l.clear()).catch(() => {});
}

$('escanear').onclick = () => {
  if (lector) return;
  toast('');
  $('escanear').hidden = true;
  $('camara').hidden = false;
  const l = lector = new Html5Qrcode('lector');
  l.arranque = l.start({ facingMode: 'environment' }, { fps: 10, qrbox: 220 }, (texto) => {
    if (lector !== l) return;
    pararCamara();
    UUID.test(texto) ? abrir(texto) : toast('Ese QR no es una tarjeta.');
  });
  l.arranque.catch(() => {
    if (lector !== l) return;
    lector = null;
    pararCamara();
    toast('No se puede usar la cámara. Da permiso en el navegador.');
  });
};
$('cerrarcamara').onclick = pararCamara;

document.querySelectorAll('nav button').forEach((b) => b.onclick = () => ver(b.dataset.v));
$('buscar').oninput = () => { clearTimeout(espera); espera = setTimeout(listar, 250); };
$('atras').onclick = () => history.back();
window.addEventListener('popstate', cerrarFicha);
$('sumar').onclick = () => accion('sumar_sello', 'Sello añadido');
$('quitar').onclick = () => accion('quitar_sello', 'Sello quitado');
$('canjear').onclick = () => confirm('¿Aplicar el 50 % y reiniciar la tarjeta?') && accion('canjear_premio', 'Premio canjeado');
$('borrar').onclick = () => confirm('¿Borrar este cliente para siempre? No se puede deshacer.') && accion('borrar_cliente', 'Cliente borrado');
$('darqr').onclick = () => {
  const token = actual;
  window.addEventListener('popstate', () => { ver('qr'); mostrarQR(token); }, { once: true });
  history.back();
};
$('imprimir').onclick = () => print();
$('salir').onclick = async () => { await db.auth.signOut(); location.reload(); };

// Mantiene la ficha al día
const alDia = () => { if (actual && !ocupado && !document.hidden) refrescar(); };
setInterval(alDia, 10000);
document.addEventListener('visibilitychange', () => document.hidden ? pararCamara() : alDia());

$('login').onsubmit = async (e) => {
  e.preventDefault();
  localStorage.setItem(PREFERENCIA, $('mantener').checked ? 'si' : 'no');
  const { error } = await db.auth.signInWithPassword({ email: $('email').value, password: $('pass').value });
  if (error) return toast(/fetch|network/i.test(error.message) ? error.message : 'Email o contraseña incorrectos.');
  $('pass').value = '';
  entrar();
};

(async () => {
  if (!listo) return verEntrada('Falta configurar config.js');
  const { data } = await db.auth.getSession();
  data.session ? entrar() : verEntrada();
})();
