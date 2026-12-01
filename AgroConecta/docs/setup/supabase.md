# Configuración de Supabase

La autenticación usa Supabase Auth y guarda el perfil y el rol en `public.profiles`. Las contraseñas las administra Supabase Auth; nunca se guardan en la tabla de perfiles.

1. Crea un proyecto en Supabase. Si ya hay datos, exporta una copia de seguridad antes de aplicar cambios.
2. Base nueva: revisa y ejecuta `supabase/schema/schema.sql` en SQL Editor. Base existente: ejecuta en orden `20261124_01_listing_media_and_message_notifications.sql`, `20261125_01_buyer_role_support.sql` y `20261201_01_orders_carts_payments.sql`. La última agrega carrito persistente, pedidos, detalles de pedido, reservas de inventario y registros de pago coordinado.
3. En Supabase, abre **Project Settings → API** (o **API Keys**) y copia:
   - La **Project URL** completa, con formato `https://<project-ref>.supabase.co`. Usa la URL base: no añadas `/rest`, rutas, parámetros ni barras finales.
   - La clave pública **Publishable** (`sb_publishable_...`). En proyectos antiguos también se admite la clave pública **anon**.
4. Abre `frontend/js/config/supabase-config.js` y pega los dos valores entre las comillas:
   ```js
   window.AGROCONECTA_SUPABASE_CONFIG = Object.freeze({
     url: "https://TU_PROJECT_REF.supabase.co",
     publishableKey: "TU_CLAVE_PUBLICA"
   });
   ```
   Sustituye ambos ejemplos por los valores reales de tu proyecto. No compartas ni pegues la clave `service_role`/secret en este archivo.
5. En Authentication, habilita Email. Con el servidor de ejemplo configurado como `http://localhost:8000`, permite estas URL de redirección:
   - `http://localhost:8000/frontend/pages/account.html`
   - `http://localhost:8000/frontend/pages/reset-password.html`
   Para el dominio Workers solicitado, agrega también estas URLs HTTPS exactas cuando el hostname esté activo:
   - `https://agroconectahappy.agroconect.workers.dev/frontend/pages/account.html`
   - `https://agroconectahappy.agroconect.workers.dev/frontend/pages/reset-password.html`
   Configura `https://agroconectahappy.agroconect.workers.dev` como Site URL después de comprobar que responde públicamente.
6. Inicia Live Server en el `index.html` de la raíz o ejecuta el servidor estático desde la carpeta del proyecto (por ejemplo, `py -m http.server 8000`). Abre `http://localhost:8000`; no uses `file://` para probar Auth.
7. Después de crear una cuenta de confianza, asigna el primer administrador desde SQL Editor con `update public.profiles p set is_admin = true from auth.users u where p.id = u.id and u.email = 'tu-correo-admin@example.com';` (reemplaza el correo por el de esa cuenta y comprueba que se actualice exactamente una fila). No expongas permisos administrativos desde el cliente.
8. Completa la identidad y los datos de contacto del responsable antes de publicar la política de privacidad. Configura también los proveedores de correo y límites anti-abuso en Supabase.

## Capacidades y límites

- RLS restringe perfiles privados, publicaciones propias, favoritos, conversaciones, mensajes, notificaciones, reportes y acciones administrativas. `public_profiles` solo expone los campos públicos seleccionados.
- El rol Comprador puede explorar, guardar favoritos y conversar; no puede crear, editar ni eliminar publicaciones o subir imágenes de publicaciones. Estas restricciones se aplican también en RLS, no solo en la interfaz.
- El esquema instala los buckets públicos `listing-images` y `profile-avatars` con límites y tipos de archivo permitidos. Las políticas de escritura limitan las rutas de almacenamiento al UUID de la cuenta autenticada.
- La migración agrega comprobaciones `NOT VALID` para datos nuevos sin revisar automáticamente datos antiguos. Antes del lanzamiento, consulta las restricciones no validadas, corrige registros históricos si es necesario y valídalas de manera controlada.
- Las fotos y los perfiles públicos son visibles a través de URLs públicas; no subas documentos privados ni datos personales sensibles como imágenes.
- Los datos del catálogo que incluyen la marca DEMO son ilustrativos.
- Los pedidos reservan inventario al crearse y restauran la reserva al cancelarse. Los vendedores pueden cambiar el estado del pedido desde la cuenta y los compradores pueden cancelar pedidos pendientes o confirmados.
- `payments` registra el método acordado y el estado administrativo. La plataforma no procesa cobros ni integraciones bancarias por sí sola.

## Prueba manual

1. Registra cuentas de comprador y productor con correos distintos y confirma ambos correos.
2. Desde una cuenta, crea una publicación, agrega imágenes y cambia su estado; comprueba el acceso desde otra cuenta.
3. Guarda la publicación como favorita, inicia una conversación y verifica la notificación de llegada.
4. Reporta la publicación y comprueba la bandeja de reportes desde una cuenta administradora.
5. Envía un mensaje desde Contacto y comprueba la pestaña correspondiente del panel.
6. Intenta leer/editar los registros de la otra cuenta directamente con la sesión normal; RLS debe denegar esas acciones.

No se ejecutó SQL en un proyecto remoto durante el trabajo local. Revisa el SQL en tu proyecto antes de aplicarlo.

No uses la clave `service_role` en el navegador. La clave pública solo es segura con RLS habilitado y las políticas del esquema aplicadas. El rol se valida al crear el usuario y el cliente no tiene permiso para cambiarlo.

`.env.example` solo es una referencia: este sitio estático no lee variables `.env`. La configuración que usa realmente el navegador está en `frontend/js/config/supabase-config.js`.
