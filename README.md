# el taller. · Tarjeta de fidelidad (registro por QR)

Es mucho más cómodo montarlo desde un ordenador. Calcula unos 30 minutos.

## 1. Supabase (el proyecto ya está creado)
Proyecto `eltaller-fidelidad` (París), con las tablas y permisos instalados.
**No vuelvas a ejecutar** `supabase/esquema.sql`. Panel:
https://supabase.com/dashboard/project/tboheokocptiriamabrc

1. **Authentication > Users > Add user > Create new user**: uno por barbero
   (marca "Auto Confirm User").
2. **Authentication > Sign In / Providers**: desactiva "Allow new users to sign up".
3. **SQL Editor**, para darles permiso de personal (cambia el email):

       insert into public.personal (user_id)
       select id from auth.users where email = 'barbero@ejemplo.com';

## 2. Configuración
`config.js` ya lleva la URL y la clave publishable. No hay que tocarlo.

## 3. Privacidad
En `index.html` cambia `[NOMBRE Y NIF DEL TITULAR]` y `[EMAIL DE CONTACTO]`.
El texto es un borrador: que lo revise la gestoría de tu amigo.

## 4. GitHub Pages
1. Crea un repositorio y sube **el contenido** de esta carpeta (index.html en la raíz).
2. **Settings > Pages > Deploy from a branch > main / (root)**.
3. La web queda en `https://TU-USUARIO.github.io/TU-REPO/`.

## 5. Usarlo
- Panel del personal: `.../personal.html`
- En el panel, pulsa **QR del mostrador** e imprímelo.
- El cliente lo escanea, pone su nombre y obtiene su tarjeta.
- En cada visita, el personal escanea su código y pulsa **+ Poner sello**.

## Cosas que conviene saber
- Todavía **no incluye Apple/Google Wallet**: la tarjeta vive en la web.
- Si el cliente pierde su tarjeta, búscalo por nombre y pulsa **Mostrar QR para que
  recupere su tarjeta**. Comprueba que es él antes de enseñárselo.
- Cualquiera con la dirección puede crear tarjetas (vacías). Sellos solo pone el personal.
- El plan gratuito de Supabase pausa el proyecto tras una semana sin actividad.
- GitHub Pages no está pensado para negocios online; si prefieres evitar dudas,
  la misma carpeta funciona en Cloudflare Pages.
