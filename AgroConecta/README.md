# AgroConecta

Aplicación web agrícola que conecta productores, comerciantes, vendedores y compradores de productos de origen vegetal.

## Estructura

```text
AgroConecta/
├── frontend/
│   ├── index.html             # Entrada compatible con /frontend/ en el Worker
│   ├── pages/                 # Páginas HTML de la aplicación
│   ├── assets/
│   │   ├── images/
│   │   │   ├── products/
│   │   │   └── how-it-works/
│   │   ├── icons/
│   │   │   ├── categories/
│   │   │   └── empty-states/
│   │   └── logos/
│   ├── css/
│   │   ├── base/              # Estilos compartidos
│   │   └── pages/             # Estilos de auth, catálogo y paneles
│   └── js/
│       ├── config/            # Cliente y configuración pública Supabase
│       ├── core/              # Navegación compartida e inicio
│       ├── cart/              # Carrito y solicitudes de coordinación
│       ├── auth/
│       ├── account/
│       ├── catalog/
│       ├── products/
│       ├── profiles/
│       ├── favorites/
│       ├── messages/
│       ├── notifications/
│       ├── admin/
│       └── contact/
├── supabase/
│   ├── schema/schema.sql      # Esquema para una instalación nueva
│   └── migrations/            # Cambios aditivos para instalaciones existentes
├── docs/
│   ├── archive/               # Página anterior conservada
│   └── setup/                 # Configuración e información de recursos
├── index.html                 # Entrada compatible con hosting en la raíz
├── 404.html                   # Entrada de error compatible con hosting
├── robots.txt
├── sitemap.xml
├── .env.example
├── netlify.toml              # Configuración opcional para Netlify
└── .gitignore
```

El frontend sigue siendo HTML, CSS y JavaScript sin proceso de build. La carpeta `frontend/` es el raíz web de la aplicación; tanto su `index.html` como el `index.html` del proyecto redirigen a la página principal, preservando los fragmentos de sección como `#vender`. No existe un servidor Express independiente: autenticación y datos se conectan directamente a Supabase.

## Ejecutar localmente

Usa Live Server desde el archivo raíz `index.html`, o inicia un servidor estático desde la carpeta del proyecto:

```powershell
cd C:\ruta\a\AndreAgroConecta
py -m http.server 8000
```

Abre `http://localhost:8000`. La entrada raíz redirige a `frontend/pages/index.html`. No uses `file://`.

## Supabase

1. Crea un proyecto Supabase y conserva una copia exportada de cualquier base de datos que ya tenga datos.
2. Para una base de datos nueva, revisa y ejecuta `supabase/schema/schema.sql` desde SQL Editor.
3. Para una base existente que ya tenga las tablas base de AgroConecta, ejecuta las migraciones pendientes en orden: `20261124_01_listing_media_and_message_notifications.sql`, `20261125_01_buyer_role_support.sql` y `20261201_01_orders_carts_payments.sql`. La última agrega carrito persistente, pedidos, detalles de pedido y pagos coordinados. No ejecutes el esquema completo sobre una base existente.
4. En `frontend/js/config/supabase-config.js`, pega la **Project URL** base (`https://<project-ref>.supabase.co`, sin `/rest`) en `url` y la clave pública **Publishable** (`sb_publishable_...`) o **anon** heredada en `publishableKey`. No uses una clave `service_role`/secret.
5. En Authentication, habilita Email y permite las URL de redirección de tu servidor local; con el servidor de ejemplo de abajo son:
   - `http://localhost:8000/frontend/pages/account.html`
   - `http://localhost:8000/frontend/pages/reset-password.html`
6. Para Cloudflare Workers, en Authentication → URL Configuration, usa como Site URL `https://agroconectahappy.agroconect.workers.dev` y agrega estas Redirect URLs exactas:
   - `https://agroconectahappy.agroconect.workers.dev/frontend/pages/account.html`
   - `https://agroconectahappy.agroconect.workers.dev/frontend/pages/reset-password.html`

La configuración que carga el navegador está en `frontend/js/config/supabase-config.js`. `.env.example` es solo una referencia: este frontend estático no carga valores desde `.env`. La clave pública `anon`/publishable puede usarse en navegador únicamente con Row Level Security configurado. Nunca publiques `service_role`, tokens privados ni secretos en el frontend.

Las cuentas nuevas pueden registrarse como **Comprador**, **Productor**, **Comerciante** o **Vendedor**. El comprador puede explorar el catálogo, guardar favoritos y conversar, pero no publicar. Los precios se muestran explícitamente en pesos colombianos (COP). El carrito conserva en el navegador la selección y sus cantidades entre páginas y visitas; los importes son estimados y deben confirmarse con el vendedor. Para publicaciones reales, un usuario autenticado puede enviar desde el carrito una solicitud de coordinación al vendedor mediante Mensajes. Esa solicitud no reserva inventario ni crea un pedido o pago.

El esquema configura políticas RLS, notificaciones de mensajes/reportes/contactos y los buckets públicos `listing-images` (5 MB por imagen) y `profile-avatars` (2 MB). Las imágenes aceptadas son JPG, PNG y WebP. Las comprobaciones de integridad nuevas de la migración se agregan `NOT VALID`: aplican a cambios nuevos sin validar ni modificar filas antiguas. Revísalas y valídalas por separado tras corregir datos previos, si los hubiera.

Detalles de configuración y verificación: [docs/setup/supabase.md](docs/setup/supabase.md).

## Páginas

- Inicio: `frontend/pages/index.html`
- Catálogo: `frontend/pages/catalog.html`
- Carrito: `frontend/pages/cart.html`
- Cuenta y publicaciones: `frontend/pages/account.html`
- Detalle de publicación: `frontend/pages/producto.html`
- Favoritos: `frontend/pages/favoritos.html`
- Mensajes: `frontend/pages/mensajes.html`
- Notificaciones: `frontend/pages/notificaciones.html`
- Perfil público: `frontend/pages/perfil.html`
- Administración: `frontend/pages/admin.html`
- Ayuda: `frontend/pages/contacto.html`
- Créditos de fotografías: `frontend/pages/creditos-imagenes.html`
- Términos y privacidad: `frontend/pages/terminos.html`, `frontend/pages/privacidad.html`

La versión anterior de la portada se conserva en `docs/archive/andresConecta.html` y su diseño está restaurado en `frontend/pages/index.html`, con las rutas adaptadas a la estructura actual. El archivo de archivo es solo una copia de respaldo; la portada activa sigue siendo `frontend/pages/index.html`.

## Contenido y pruebas

Los productos de demostración solo se muestran en `localhost`. En cualquier dominio público, el inicio y el catálogo muestran publicaciones activas de Supabase; si aún no existen, aparece un estado vacío en vez de ofertas ficticias. Los nombres, precios y vendedores de demostración nunca son ofertas reales. El carrito guarda una lista local y permite a los usuarios autenticados enviar solicitudes de coordinación sobre publicaciones reales mediante el sistema de Mensajes. No crea pedidos ni procesa pagos; disponibilidad, precio final, entrega y pago deben confirmarse directamente con el vendedor.

Comprobaciones necesarias después de configurar Supabase:

1. Abrir la entrada raíz, una categoría, un detalle real, un perfil y las páginas 403/404.
2. Crear cuenta, confirmar correo, iniciar/cerrar sesión y recuperar contraseña.
3. Crear, editar, desactivar y eliminar una publicación; probar carga y eliminación de fotos con archivos válidos e inválidos.
4. Probar favoritos, mensajes, notificaciones y reportes entre dos cuentas distintas.
5. Asignar `is_admin=true` únicamente desde SQL Editor o un entorno administrativo confiable y probar el panel de administración.
6. Revisar móvil/escritorio, errores de consola, políticas RLS y almacenamiento.

La aplicación no se debe considerar lista para lanzar hasta completar estas pruebas con un proyecto Supabase real, revisar el texto legal con los datos del responsable, publicar ofertas reales y configurar el dominio/HTTPS. No se realizaron cambios remotos a Supabase desde este trabajo.

## Despliegue

El frontend es estático y no requiere proceso de compilación. El repositorio no incluye `wrangler.toml`, `wrangler.jsonc` ni un workflow de GitHub Actions para Workers; la configuración actual del Worker se administra desde Cloudflare. `netlify.toml` se conserva como alternativa de hosting y no configura Cloudflare.

Para publicar en Cloudflare Workers:

1. En Cloudflare → Workers & Pages, conecta el repositorio `andresalzatesena2026-png/AgroConectaHappy` en la rama `main`. Comprueba que el Worker publica la carpeta de aplicación `AgroConecta/` del repositorio y conserva las rutas `/frontend/...`.
2. Usa la ruta completa del Worker `https://agroconectahappy.agroconect.workers.dev`, visible en Settings → Domains & Routes. Las URLs de Workers siguen el formato `<nombre-del-worker>.<subdominio-de-cuenta>.workers.dev`. El código no puede crear ni habilitar esa ruta.
3. En Supabase → Authentication → URL Configuration, establece como **Site URL** `https://agroconectahappy.agroconect.workers.dev` y agrega estas Redirect URLs exactas:
   - `https://agroconectahappy.agroconect.workers.dev/frontend/pages/account.html`
   - `https://agroconectahappy.agroconect.workers.dev/frontend/pages/reset-password.html`
   Conserva también las URLs `http://localhost:8000/...` para pruebas locales. No uses comodines amplios.
4. `sitemap.xml`, `robots.txt` y `PUBLIC_SITE_URL` en `.env.example` usan la ruta completa del Worker. Si cambia, actualiza también esos archivos y las Redirect URLs de Supabase. Mantén Cloudflare Access desactivado para que el sitio sea público.
5. Para correos de producción, verifica tu dominio de envío en Resend y configura sus datos SMTP únicamente en la configuración de correo de Supabase. Nunca pegues la clave SMTP en el frontend, `.env.example` ni en el repositorio.
6. Publica ofertas reales en Supabase y prueba con dos cuentas independientes el registro, confirmación, inicio/cierre de sesión, recuperación, publicaciones, fotos, favoritos, mensajes, reportes y políticas RLS.
7. Completa los datos de contacto del responsable y revisa los textos legales antes de aceptar usuarios públicos.

`.env.example` solo muestra formatos de referencia; este frontend no lee variables `.env`. Los enlaces de la aplicación y las redirecciones de autenticación se generan desde el origen actual, por lo que no dependen de un hostname fijo en JavaScript. La clave `Publishable` configurada en `frontend/js/config/supabase-config.js` es pública por diseño y requiere RLS correcto. Nunca uses una clave `service_role`/secret en el navegador.

El 28 de noviembre de 2026 se verificó que `https://agroconectahappy.agroconect.workers.dev/` y `/frontend/pages/index.html` responden HTTP 200. `agroconect.workers.dev` por sí sola es el subdominio de cuenta, no la URL completa de este Worker.

## Desplegar correcciones

1. Instala dependencias: `npm install`.
2. Comprueba el Worker: `npm run check`.
3. Comprueba el paquete: `npx wrangler deploy --dry-run --outdir .wrangler-dist`.
4. Confirma los cambios en Git y envía la rama `main`:
   ```powershell
   git add .
   git commit -m "Actualizar AgroConecta"
   git push origin main
   ```
5. Cloudflare Workers debe usar `wrangler.toml`, rama `main` y el comando de despliegue `npx wrangler deploy`.
6. Tras el despliegue, prueba `/`, `/frontend/pages/index.html`, `/frontend/pages/catalog.html`, `/robots.txt`, `/sitemap.xml` y una ruta inexistente.
