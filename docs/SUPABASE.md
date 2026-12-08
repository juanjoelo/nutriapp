# Supabase gratuito

El backend soporta PostgreSQL de Supabase y Supabase Storage para las fotos. Desde el 20 de octubre de 2026, el `.env` privado de Nutriapp usa ambos proveedores en el proyecto `bfjhrrldsrrzcijflrzq`. El entorno de inspección sigue separado, con SQLite y proveedores simulados.

## Migración verificada — 20/10/2026

- Se crearon las 23 tablas del esquema privado `nutriapp`, con RLS activado y sin acceso al esquema para `anon` ni `authenticated`.
- Se importaron el producto real **aceite de coco**, su foto WebP, los tres servicios y la configuración de agenda. Se compararon todos los campos importados y el hash SHA-256 de la foto descargada de Storage.
- No había campañas, combos ni historial local para importar. No se trasladaron los tres productos de demostración, pedidos, packs, turnos y pagos simulados, sesiones, usuario de inspección ni colas de email.
- Respaldo completo previo, con SQLite consistente, fotos y configuración privada: `data/private-backups/cloud-import-2026-10-20T15-29-37-288Z/`. No se borró ninguna base local. Este directorio está excluido de Git.
- Bucket público para fotos comerciales: `nutriapp-products`, limitado a WebP y 5 MB. Las credenciales de escritura permanecen exclusivamente en el backend.
- TLS conserva validación de certificado y hostname. El CA oficial se descargó desde `https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt`, el enlace usado por el Dashboard de Supabase. El `.env` apunta a `./data/certificates/supabase-ca.crt` mediante `DATABASE_CA_CERT`.
- Se verificó el catálogo real a través de la API de la aplicación, la lectura pública de la foto y el rechazo del panel sin autenticación. No se enviaron emails ni se hicieron cobros.

La aplicación se inicia localmente con `npm run dev` y usa la nube en `http://localhost:5173`. También está publicada en https://vaninaalaniz.vercel.app mediante Vercel; ver `docs/VERCEL.md`. `npm run inspect` continúa en `http://localhost:4174`, con datos de prueba locales y acceso de inspección; sus cambios no se replican a Supabase.

## Refuerzo de permisos — 20/10/2026

- La migración `004_security.sql` agrega `rate_limits`: ahora hay 24 tablas con RLS. El esquema continúa sin acceso para `anon` y `authenticated`.
- El `.env` de Nutriapp y Production en Vercel usan `nutriapp_runtime` en `DATABASE_URL`. No tiene SUPERUSER, BYPASSRLS, CREATEDB, CREATEROLE ni membresías en otros roles. No es propietario del esquema o tablas; no puede crear/alterar/eliminar tablas, truncarlas ni modificar el registro de migraciones.
- `supabase/runtime-role.sql` concede SELECT/INSERT/UPDATE/DELETE únicamente sobre una lista explícita de tablas operativas, y solo SELECT sobre `store_migrations`. Las políticas RLS autorizan ese rol del servidor; no dan acceso público ni sustituyen la autenticación de la dueña.
- La conexión administrativa está separada en `.env.migrations.local`, ignorada por Git y excluida del despliegue. `npm run db:setup` la utiliza si existe. Las importaciones manuales necesitan cargar ese archivo después de `.env`; no volver a colocar la conexión administrativa en el runtime.
- `node scripts/harden-supabase.js --apply` aplica la migración de seguridad, prepara el rol, genera credenciales locales privadas y comprueba permisos antes de actualizar `.env`. Está restringido al proyecto indicado arriba. `.env.security-runtime.local` permite reintentar sin rotar la credencial inesperadamente; ambos archivos privados tienen permisos 0600.
- `RATE_LIMIT_SECRET` es una clave aleatoria estable de 32 bytes, escrita como 64 caracteres hexadecimales. Se comparte entre instancias de producción para identificar contadores mediante HMAC; no se almacenan direcciones IP en claro en `rate_limits`. Rotarla reinicia de hecho la identificación de esos contadores.
- La clave de Supabase Storage sigue siendo una credencial privilegiada exclusiva del servidor. El rol SQL limitado no cambia los permisos de esa clave; nunca compartirla ni exponerla al frontend.
- El arranque de producción comprueba el rol efectivo y rechaza conexiones SQL administrativas. La prueba de PostgreSQL aislado ejecuta los flujos de negocio con el rol limitado y verifica que las operaciones estructurales se rechacen.

### Importador

`node --env-file=.env scripts/migrate-local-to-supabase.js` muestra el plan sin escribir en la nube. `--storage` respalda y prepara las fotos; `--apply` agrega las migraciones SQL y la importación transaccional. El destino está restringido al proyecto de Nutriapp. La repetición del mismo plan no duplica registros; un destino con otros datos detiene la importación sin sobrescribirlos. Las referencias de combos a productos de demostración exigen revisión previa. No ejecutar este importador como parte del arranque habitual.

## Bandeja de avisos del panel — 20/10/2026

`005_admin_inbox.sql` agrega `admin_inbox` y lleva el total a 25 tablas con RLS. El rol `nutriapp_runtime` recibe únicamente permisos sobre sus datos mediante la lista explícita de `supabase/runtime-role.sql`. `npm run db:setup` aplica las cinco migraciones y actualiza esa lista si el rol ya existe; usa la credencial de mantenimiento separada. El arranque exige también `admin-inbox-v1`.

La dueña puede abrir **Notificaciones** o la campana, filtrar avisos sin leer, marcar uno/todos como leídos, volver a marcar sin leer y eliminar un aviso. Los accesos llevan al pedido o turno exacto y muestran su estado actual, sin depender de los filtros de envíos o las fechas de la agenda. Eliminar el aviso conserva el pedido/turno; se borra su texto y se conserva una marca técnica del evento para evitar que una confirmación de pago repetida lo haga reaparecer.

Los avisos se generan en la misma transacción que la venta pagada, confirmación del turno, pago que requiere revisión de horario, o cambio/cancelación del paciente. Las retenciones de horario sin pagar no se anuncian como turnos confirmados. La bandeja es independiente de los emails y no requiere SMTP; no se importan avisos históricos automáticamente.

Actualización visual: cada cinco minutos mientras la pestaña está visible, más el botón manual. La campana consulta un resumen y la bandeja abierta su listado: como máximo dos solicitudes cada cinco minutos (17.280 solicitudes/30 días si alguien deja la bandeja visible las 24 horas). Fuera del panel o con la pestaña oculta no hay consultas periódicas. No se agregó polling del servidor, notificaciones push del navegador ni envío de correo.

## Conexión de Correo desde el panel — 20/10/2026

`006_shipping_account.sql` agrega `shipping_account`: 26 tablas con RLS y seis migraciones. Se aplicó en el proyecto de Nutriapp y se verificó el acceso del rol limitado. La dueña puede configurar la integración desde **Pedidos y envíos → Correo Argentino**; el backend valida una cotización antes de guardar, sin generar ni pagar despachos. Un intento inválido conserva la configuración anterior.

Las credenciales se guardan en Supabase cifradas con AES-256-GCM, asociadas al email de la dueña. `SHIPPING_ENCRYPTION_KEY` permanece exclusivamente en el `.env` local de Nutriapp y en las variables secretas Production de Vercel. No se modifica `.env` al guardar el formulario: la configuración persiste en la nube y se usa en todas las instancias. Conservar y respaldar esta clave; reemplazarla sin migrar el cifrado exige reconectar Correo. Nunca copiarla al frontend ni a Git.

El estado de conexión acredita la última validación al guardar, no una comprobación continua. Las credenciales de prueba no habilitan cotizaciones en producción. Desconectar conserva los pedidos y evita volver a usar automáticamente variables antiguas. El modo de inspección descarta los datos ingresados, guarda solo una conexión ficticia y no llama a Correo.

Todavía faltan las credenciales API reales de Vanina. Debe solicitarlas a Correo; no son la contraseña de acceso a MiCorreo. Las etiquetas y el pago del despacho siguen gestionándose manualmente en MiCorreo. Fuentes: [API oficial](https://www.correoargentino.com.ar/MiCorreo/public/img/pag/apiMiCorreo.pdf), [preguntas frecuentes](https://www.correoargentino.com.ar/MiCorreo/public/faqs).

## Plan y límites del servicio

Consulta de fuentes oficiales: 7 de octubre de 2026. El [plan Free](https://supabase.com/pricing) incluye 500 MB de base de datos y 1 GB de archivos. Los proyectos gratuitos con poca actividad pueden [pausarse](https://supabase.com/docs/guides/platform/free-project-pausing); hay que contemplar ese límite para una tienda publicada. No se activó ningún plan pago. Base y almacenamiento gratuitos no implican que el hosting del servidor, email o dominio también lo sean.

## Preparar el proyecto

### Referencia para configurar un servidor nuevo

La URL indicada por el owner es `https://bfjhrrldsrrzcijflrzq.supabase.co`. Abrir ese proyecto en el Dashboard y comprobar la referencia `bfjhrrldsrrzcijflrzq`. Si la cuenta no lo muestra, iniciar sesión con la cuenta propietaria antes de copiar datos. No usar el proyecto de Vesper.

Para esta aplicación hacen falta **dos valores privados**. Se guardan directamente en el `.env` de la raíz de Nutriapp, nunca en el chat, GitHub ni el `.env` de otro repositorio:

1. **DATABASE_URL:** abrir **Connect**, seleccionar la cadena **URI** y el método **Session pooler**. Copiar la cadena completa que entrega Supabase. Sustituir `[YOUR-PASSWORD]` por la contraseña de la base de ese proyecto (no la contraseña de inicio de sesión). El usuario debe corresponder a `postgres.bfjhrrldsrrzcijflrzq`; conservar el host y puerto que muestra el panel. Los caracteres reservados de la contraseña deben codificarse para URL, por ejemplo `@` como `%40` y `#` como `%23`. No usar conversores externos para contraseñas. Si no se conserva la contraseña, restablecerla desde la configuración de Database del proyecto correcto y actualizar cualquier conexión existente que la utilice.
2. **SUPABASE_SECRET_KEY:** abrir **Settings → API Keys**, ubicar **Secret keys**, revelar/copiar una clave secreta del proyecto. Si no existe, crear una para el backend de Nutriapp. Las claves nuevas empiezan por `sb_secret_`; no copiar la publishable ni un personal access token. El nombre de variable que usa este backend es singular: `SUPABASE_SECRET_KEY`.
3. Conservar `SUPABASE_URL=https://bfjhrrldsrrzcijflrzq.supabase.co` y `SUPABASE_STORAGE_BUCKET=nutriapp-products`. No hace falta un `SUPABASE_ACCESS_TOKEN` ni `SUPABASE_PROJECT_REF` para ejecutar la aplicación por este camino.
4. Guardar el archivo en VS Code con **Ctrl+S** y avisar que está guardado. Mantener los proveedores locales hasta verificar el acceso; el ejecutor cambiará `DATABASE_PROVIDER` y `STORAGE_PROVIDER` a `supabase` al completar la preparación y el cambio de almacenamiento.

Con esos datos el ejecutor puede comprobar TLS y permisos, preparar el esquema privado, crear/verificar el bucket, respaldar e importar los datos seleccionados y las fotos, cotejar cantidades/referencias y cambiar la aplicación a la nube. Las migraciones SQL crean estructura; la importación de SQLite es un paso separado mediante el importador documentado arriba. La inspección local permanece separada y no se convierte en un panel público sin autenticación.

Fuentes: [conexión y contraseña en la URI](https://supabase.com/docs/guides/database/connecting-to-postgres), [claves secretas del servidor](https://supabase.com/docs/guides/getting-started/api-keys).

1. Crear un proyecto **Free** propio en Supabase. Elegir una contraseña de base de datos y conservarla en el gestor de secretos.
2. Desde **Connect**, copiar la URL PostgreSQL del **Session pooler** para un servidor con IPv4, o la conexión directa si dispone de IPv6. La [guía oficial de conexiones](https://supabase.com/docs/guides/database/connecting-to-postgres) explica ambas opciones. Codificar los caracteres especiales de la contraseña en esa URL.
3. Cargar las variables privadas del servidor tomando .env.example como referencia: DATABASE_PROVIDER=supabase, DATABASE_URL, STORAGE_PROVIDER=supabase, SUPABASE_URL, SUPABASE_SECRET_KEY y SUPABASE_STORAGE_BUCKET=nutriapp-products. DATABASE_CA_CERT es opcional: apunta al archivo del certificado CA si lo requiere la cadena TLS. La validación TLS permanece activada. SUPABASE_SECRET_KEY es la clave secreta del servidor (o la legacy service_role); no usar la clave pública ni variables VITE_*. Ninguna credencial se envía al navegador.
4. Ejecutar **npm run db:setup** con la conexión administrativa de mantenimiento. Aplica `001_store.sql` (tienda), `002_bookings_payments.sql` (agenda y packs), `003_consultation_payments.sql` (cobros de consultas) y `004_security.sql` (contadores de seguridad) en el esquema privado `nutriapp`. No borra tablas existentes. El arranque exige las cuatro migraciones. Antes de publicar, preparar el rol limitado siguiendo la sección de refuerzo de permisos; el usuario `postgres` es solo para preparación y mantenimiento.
5. En Storage, crear el bucket público **nutriapp-products**, limitado a image/webp y 5 MB por archivo. El bucket es público para leer las imágenes comerciales; las escrituras se hacen únicamente desde el backend autenticado. No agregar políticas de escritura para usuarios anónimos. [Buckets](https://supabase.com/docs/guides/storage/buckets/creating-buckets).
6. Configurar también OWNER_EMAIL, HTTPS y los servicios de pagos, envíos y email según el README; ejecutar **npm run owner:invite** para crear el acceso de la dueña. No hay registro público.
7. Arrancar un único proceso del backend. Verificar subida de una foto, catálogo, crear/editar/reutilizar una campaña, un combo y la cotización antes de publicar. El pool tiene hasta cuatro conexiones y las transacciones usan una misma conexión.

## Datos y seguridad

- Pedidos, clientes, sesiones, catálogo y configuraciones residen en el esquema nutriapp, fuera de public. No agregar ese esquema a los expuestos por la Data API.
- Se revocan accesos de PUBLIC, anon y authenticated al esquema; las tablas tienen RLS activado sin políticas públicas. El backend conserva su autenticación privada de dueña.
- Las fotos mantienen rutas /uploads/UUID.webp; el servidor las redirige a la URL pública del bucket. La clave secreta nunca forma parte de esa URL.
- No hay fallback silencioso a SQLite si falla Supabase: se informa un error de conexión. El script de inspección siempre usa SQLite, proveedores simulados y acceso exclusivamente local.
- Las migraciones SQL preparan el esquema. El importador separado copia catálogo y configuraciones locales seleccionadas; excluye las operaciones simuladas. Para otras fuentes con pedidos reales se necesita un plan específico que conserve IDs, estados e importes. No trasladar sesiones ni enlaces de recuperación.
- Los registros existentes al incorporar el historial se guardan como “Registro inicial”; no se inventan fechas ni versiones anteriores.

## Verificación

**npm test** prueba SQLite, historial, transacciones y el adaptador de Storage con HTTP simulado. **npm run test:postgres** levanta un PostgreSQL local descartable en el puerto 55439 y ejecuta las pruebas de API sobre esquemas aislados; requiere PostgreSQL instalado (PG_BIN permite indicar su carpeta de binarios). Detiene ese servidor al finalizar. Esto valida compatibilidad PostgreSQL, no la conectividad, las credenciales ni los permisos de un proyecto remoto.
