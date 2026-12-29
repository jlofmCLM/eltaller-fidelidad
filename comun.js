const listo = !window.CONFIG.url.includes('TU-PROYECTO');
// Con "Mantener la sesión iniciada" se guarda en el móvil; sin ella, se borra al cerrar.
const PREFERENCIA = 'eltaller-mantener';
const almacen = {
  getItem: (k) => sessionStorage.getItem(k) ?? localStorage.getItem(k),
  setItem: (k, v) => {
    const mantener = localStorage.getItem(PREFERENCIA) !== 'no';
    (mantener ? localStorage : sessionStorage).setItem(k, v);
    (mantener ? sessionStorage : localStorage).removeItem(k);
  },
  removeItem: (k) => { localStorage.removeItem(k); sessionStorage.removeItem(k); }
};
const db = listo ? supabase.createClient(CONFIG.url, CONFIG.clave, { auth: { storage: almacen } }) : null;
const $ = (id) => document.getElementById(id);

function pintarSellos(el, n) {
  el.innerHTML = LLENOS.map((svg, i) => '<div>' + (i < n ? svg : VACIOS[i]) + '</div>').join('');
}

function pintarQR(el, texto) {
  const qr = qrcode(0, 'M');
  qr.addData(texto);
  qr.make();
  el.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 8, scalable: true });
}

function aviso(texto) {
  $('aviso').textContent = texto || '';
}
