const listo = !window.CONFIG.url.includes('TU-PROYECTO');
const db = listo ? supabase.createClient(CONFIG.url, CONFIG.clave) : null;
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
