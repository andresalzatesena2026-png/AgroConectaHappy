# AgroConecta

Aplicación web agrícola que conecta productores, comerciantes, vendedores y compradores de productos de origen vegetal.

## Estructura

```text
AgroConecta/
├── frontend/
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
├── netlify.toml              # Hosting estático y cabeceras HTTP seguras
└── .gitignore
```

El frontend sigue siendo HTML, CSS y JavaScript sin proceso de build. La carpeta `frontend/` es el raíz web de la aplicación; el `index.html` del proyecto redirige a la página principal. No existe un servidor Express independiente: autenticación y datos se conectan directamente a Supabase.

La entrada frontend/index.html permite acceder desde /frontend/ y conserva el fragmento de destino, por ejemplo #vender.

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
3. Para una base existente que ya tenga las tablas base de AgroConecta, ejecuta las migraciones pendientes en orden: `supabase/migrations/20261124_01_listing_media_and_message_notifications.sql` (si aún no se aplicó) y luego `supabase/migrations/20261125_01_buyer_role_support.sql`. Esta última agrega el rol comprador y restringe las publicaciones para que solo productor, comerciante o vendedor puedan gestionarlas; no borra filas. No ejecutes el esquema completo sobre una base existente.
4. En `frontend/js/config/supabase-config.js`, pega la **Project URL** base (`https://<project-ref>.supabase.co`, sin `/rest`) en `url` y la clave pública **Publishable** (`sb_publishable_...`) o **anon** heredada en `publishableKey`. No uses una clave `service_role`/secret.
5. En Authentication, habilita Email y permite las URL de redirección de tu servidor local; con el servidor de ejemplo de abajo son:
   - `http://localhost:8000/frontend/pages/account.html`
   - `http://localhost:8000/frontend/pages/reset-password.html`
6. Para el sitio publicado actual, en Authentication → URL Configuration, usa como Site URL `https://classy-nasturtium-1f2017.netlify.app` y agrega estas Redirect URLs exactas:
   - `https://classy-nasturtium-1f2017.netlify.app/frontend/pages/account.html`
   - `https://classy-nasturtium-1f2017.netlify.app/frontend/pages/reset-password.html`

La configuración que carga el navegador está en `frontend/js/config/supabase-config.js`. `.env.example` es solo una referencia: este frontend estático no carga valores desde `.env`. La clave pública `anon`/publishable puede usarse en navegador únicamente con Row Level Security configurado. Nunca publiques `service_role`, tokens privados ni secretos en el frontend.

Las cuentas nuevas pueden registrarse como **Comprador**, **Productor**, **Comerciante** o **Vendedor**. El comprador puede explorar el catálogo, guardar favoritos y conversar, pero no publicar. Los precios se muestran explícitamente en pesos colombianos (COP). La plataforma aún no procesa pedidos ni pagos.

El esquema configura políticas RLS, notificaciones de mensajes/reportes/contactos y los buckets públicos `listing-images` (5 MB por imagen) y `profile-avatars` (2 MB). Las imágenes aceptadas son JPG, PNG y WebP. Las comprobaciones de integridad nuevas de la migración se agregan `NOT VALID`: aplican a cambios nuevos sin validar ni modificar filas antiguas. Revísalas y valídalas por separado tras corregir datos previos, si los hubiera.

Detalles de configuración y verificación: [docs/setup/supabase.md](docs/setup/supabase.md).

## Páginas

- Inicio: `frontend/pages/index.html`
- Catálogo: `frontend/pages/catalog.html`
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

La página anterior `andresConecta.html` se conserva en `docs/archive/andresConecta.html`; no forma parte de la navegación activa.

## Contenido y pruebas

Los productos de demostración solo se muestran en `localhost`. En cualquier dominio público, el inicio y el catálogo muestran publicaciones activas de Supabase; si aún no existen, aparece un estado vacío en vez de ofertas ficticias. Los nombres, precios y vendedores de demostración nunca son ofertas reales. El carrito sigue siendo demostrativo: no crea pedidos ni procesa pagos.

Comprobaciones necesarias después de configurar Supabase:

1. Abrir la entrada raíz, una categoría, un detalle real, un perfil y las páginas 403/404.
2. Crear cuenta, confirmar correo, iniciar/cerrar sesión y recuperar contraseña.
3. Crear, editar, desactivar y eliminar una publicación; probar carga y eliminación de fotos con archivos válidos e inválidos.
4. Probar favoritos, mensajes, notificaciones y reportes entre dos cuentas distintas.
5. Asignar `is_admin=true` únicamente desde SQL Editor o un entorno administrativo confiable y probar el panel de administración.
6. Revisar móvil/escritorio, errores de consola, políticas RLS y almacenamiento.

La aplicación no se debe considerar lista para lanzar hasta completar estas pruebas con un proyecto Supabase real, revisar el texto legal con los datos del responsable, publicar ofertas reales y configurar el dominio/HTTPS. No se realizaron cambios remotos a Supabase desde este trabajo.

## Despliegue

El proyecto incluye `netlify.toml`: no necesita proceso de compilación y Netlify publica la raíz (`publish = "."`) con cabeceras HTTP de seguridad. Para desplegar:

1. Crea o abre tu cuenta de Netlify y publica este proyecto desde un repositorio o desde el panel de despliegue manual. No subas la carpeta de respaldo.
2. El dominio asignado es `https://classy-nasturtium-1f2017.netlify.app`. Comprueba la portada, el catálogo, las páginas 403/404 y los formularios cuando el sitio permita acceso público.
3. En Supabase → Authentication → URL Configuration, establece como **Site URL** `https://classy-nasturtium-1f2017.netlify.app` y agrega como Redirect URLs exactas:
   - `https://classy-nasturtium-1f2017.netlify.app/frontend/pages/account.html`
   - `https://classy-nasturtium-1f2017.netlify.app/frontend/pages/reset-password.html`
   Conserva también las URLs `http://localhost:8000/...` para pruebas locales. No uses comodines amplios.
4. `sitemap.xml` y `robots.txt` ya usan el dominio Netlify asignado. Si cambias de dominio, actualiza ambos archivos y vuelve a desplegar.
5. Para correos de producción, verifica tu dominio de envío en Resend y configura sus datos SMTP únicamente en la configuración de correo de Supabase. Nunca pegues la clave SMTP en el frontend, `.env.example` ni en el repositorio.
6. Publica ofertas reales en Supabase y prueba con dos cuentas independientes el registro, confirmación, inicio/cierre de sesión, recuperación, publicaciones, fotos, favoritos, mensajes, reportes y políticas RLS.
7. Completa los datos de contacto del responsable y revisa los textos legales antes de aceptar usuarios públicos.

`.env.example` solo muestra formatos de referencia; este frontend no lee variables `.env`. La clave `Publishable` configurada en `frontend/js/config/supabase-config.js` es pública por diseño y requiere RLS correcto. Nunca uses una clave `service_role`/secret en el navegador.

El dominio Netlify ya está asignado, pero la comprobación externa del 25 de noviembre de 2026 devolvió HTTP 401 tanto para la portada como para `robots.txt` y `sitemap.xml`. Revisa en Netlify la protección de acceso del sitio y habilita acceso público antes de anunciarlo o enviar el sitemap a buscadores. Siguen pendientes el correo SMTP verificado, las pruebas con usuarios autenticados y las publicaciones reales.
