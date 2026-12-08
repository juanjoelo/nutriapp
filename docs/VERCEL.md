# Despliegue de Nutriapp en Vercel

## Estado vigente — 8/12/2026

Sitio: https://vaninaalaniz.vercel.app. Proyecto `nutriapp`, equipo `horpassoftjuancho-4825`. Último despliegue verificado: `dpl_9QhPq6fAaaUxNbTDrFAwiyEoeM8y`, READY. Incluye la portada con salmón y el logo circular de Vida Plena con alineación óptica corregida.

La base activa es **Neon PostgreSQL**, proyecto `gentle-cherry-22487450`, rama `production`, base y esquema `nutriapp`. `DATABASE_PROVIDER=neon`; `DATABASE_URL` debe ser la URI privada del rol limitado `nutriapp_runtime`, con endpoint directo y TLS verificado. No usar la URI administrativa en producción.

Las fotos cargadas se guardan en **Cloudinary**: `STORAGE_PROVIDER=cloudinary`, `CLOUDINARY_CLOUD_NAME=v0tokjtl`, `CLOUDINARY_FOLDER=nutriapp-products`. `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET` son secretos del servidor. La clave tiene rol Media Library User y permiso Contributor sobre esa carpeta. Las imágenes institucionales permanecen en el repositorio.

Supabase ya no es el proveedor de producción. Se recuperó el respaldo disponible y se confirmó que Vanina creó su cuenta; SMTP sigue configurado con `nutriappmanager@gmail.com` y el único correo administrador autorizado es `nutrivaninaalaniz@gmail.com`. Las cuentas de Mercado Pago, PayPal, Prex y Correo Argentino siguen pendientes de activación. No se habilitaron cobros reales con esta publicación.

Se verificaron las imágenes publicadas a 390 y 1440 px, catálogo/foto de producto, health 200 y APIs administrativas 401 sin sesión. El despliegue se realizó mediante el conector de Vercel; no se presupone que un push a GitHub publique en este proyecto. Los archivos `.env*` reales, `.vercel/`, `data/`, copias de base y credenciales se mantienen fuera de Git. Solo `.env.example` contiene la plantilla sin secretos.

Las secciones siguientes son historial: sus referencias a Supabase, altas pendientes y despliegues antiguos no describen la configuración vigente.

## Estado verificado — 21/10/2026

Publicación vigente: [`dpl_EfFK95X78vLFr99WE6piqaKDakdM`](https://vercel.com/horpassoftjuancho-4825/nutriapp/EfFK95X78vLFr99WE6piqaKDakdM), READY y promovida a https://vaninaalaniz.vercel.app. Se habilitó SMTP de Gmail con remitente `nutriappmanager@gmail.com`; `OWNER_EMAIL` continúa siendo `nutrivaninaalaniz@gmail.com` y no se modificó la autorización del panel. `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER` y `MAIL_FROM` están en Production como configuración; `SMTP_PASS` como secreto. La contraseña se leyó del `.env` ignorado de Nutriapp y se transmitió por stdin, sin imprimirla ni incluirla en Git.

La autenticación SMTP/TLS real con Gmail pasó `nodemailer.verify()` desde la PC, sin enviar mensajes. Antes de habilitar se comprobó por lectura de Supabase que Vanina aún no tenía contraseña y que las tres colas de correo estaban vacías. No se solicitaron códigos ni se creó una cuenta en su nombre. Falta confirmar la recepción efectiva cuando Vanina solicite su código desde el sitio publicado; la verificación SMTP no acredita entrega a la bandeja de entrada ni prueba el envío desde Vercel.

Validación: tres pruebas de registro aprobadas (correo exclusivo, uso único, vencimiento/reenvío, límites y fallo de transporte) con correo simulado; build remoto exitoso. Antes de promover, health, catálogo, agenda y rechazo de APIs privadas correctos. Después, formulario público de alta visible a 390 px, sin errores ni desbordamiento, health 200 y sesión/pagos privados 401. Se comprobó que la contraseña SMTP no aparece en HTML ni bundles públicos. Sin cambios de lógica del servidor, migraciones, commit ni push. Los pendientes de pagos y MiCorreo permanecen independientes de SMTP.

## Estado verificado — 20/10/2026

Publicación anterior: [`dpl_AZ9aj4LZWYdrh79Mw2f3fK1c5m9f`](https://vercel.com/horpassoftjuancho-4825/nutriapp/AZ9aj4LZWYdrh79Mw2f3fK1c5m9f), READY y promovida a https://vaninaalaniz.vercel.app. Preparación asistida: instrucciones avanzadas de Mercado Pago/PayPal colapsadas «para Juan», autorización de Mercado Pago a la vista y borrador de Correo escrito por el desarrollador, sin envío. Se corrige la guía Prex para detección automática de país y referencia UYU/recepción ARS. Procedimiento: [ACTIVACION_INTEGRACIONES.md](ACTIVACION_INTEGRACIONES.md).

Se generó `PAYMENT_ENCRYPTION_KEY` y se guardó exclusivamente en el `.env` ignorado de Nutriapp y como secreto Production de este proyecto Vercel. Antes se comprobó que no había clave remota ni cuentas/estados OAuth cifrados existentes; no se rotó ni sobrescribió una conexión. Prueba local de cifrado/descifrado correcta. No se activó `MP_LIVE_MODE`, conectó una cuenta financiera, escribió datos comerciales ni solicitó credenciales a Correo. El diagnóstico `npm run integrations:check` es de solo lectura y muestra presencia, no valores.

Validación: 40 pruebas de pagos/reservas/envíos con proveedores simulados aprobadas; build local/remoto exitoso. Panel a 390/1440 px, controles técnicos cerrados por defecto, apertura de guías/formularios, enlaces oficiales y borrador de Correo sin errores, desbordamientos ni escrituras. Revisión de componentes React sin nuevos efectos, polling ni dependencias. Smoke del despliegue exacto antes de promover: health, catálogo, agenda y APIs privadas. Después: asset público `AdminPage-5ZELBlp0.js` con los textos esperados, health 200, pagos/internacionales/Correo 401 sin sesión y clave de cifrado ausente del HTML/JS público. Sin commit ni push.

Pendientes reales: aplicación de Mercado Pago y credenciales de Juan, autorización posterior de Vanina; app PayPal de su cuenta Business; datos del destinatario Prex; alta API MiCorreo. SMTP sigue pendiente para el código de acceso y los avisos. Los ensayos simulados no acreditan integración externa ni cobros reales.

Publicación anterior: [`dpl_AMwwG2XatB69cZvCYsEPrfzxufFH`](https://vercel.com/horpassoftjuancho-4825/nutriapp/AMwwG2XatB69cZvCYsEPrfzxufFH), READY y promovida a https://vaninaalaniz.vercel.app. Pagos incorpora tutorial colapsado de Mercado Pago, mapa de campos PayPal y cuatro accesos oficiales visibles fuera de los tutoriales. Fuentes oficiales verificadas el 20/10/2026. Se aclara la preparación técnica pendiente y no se solicitan contraseñas personales. No cambia credenciales, cobros, base ni cuentas externas.

Validación de guías: build local/remoto exitoso; navegador local a 390 y 1440 px sin errores ni desbordamientos al abrir cada guía. Cuatro destinos oficiales correctos con apertura en nueva pestaña y `noopener`. Se inspeccionaron las capturas reales, sin escrituras del navegador ni contacto con cuentas de pagos. Cambios en PaymentSetupGuides.jsx, PaymentsPanel.jsx, InternationalPayments.jsx y payments.css. Sin commit ni push.

Se comprobó el despliegue exacto antes de promover. Después se verificó el archivo publicado `AdminPage-Cn1eYURa.js`, con los enlaces y ambas guías actualizadas; health 200 y las dos APIs administrativas de pagos devuelven 401 sin sesión. Las credenciales reales y cuentas de pago siguen pendientes de configurar.

Publicación anterior: agenda con **Pendientes / Todos e historial**, retiro visual automático al finalizar el turno y guía detallada de Correo por campo. Despliegue [`dpl_6XQGu7DwPDw9zo6FmzFs3CHMsnnx`](https://vercel.com/horpassoftjuancho-4825/nutriapp/6XQGu7DwPDw9zo6FmzFs3CHMsnnx), promovido a https://vaninaalaniz.vercel.app. La búsqueda y los enlaces de notificaciones muestran los turnos anteriores; no se borran datos ni se cambia asistencia/pago. Un temporizador local hasta el próximo fin de turno actualiza la vista, sin polling ni consultas adicionales. La guía enlaza el contacto oficial, el ID de cliente, las credenciales por ambiente y un texto para solicitar el alta; fuentes oficiales revisadas el 20/10/2026.

Validación adicional: 8 escenarios de navegador aprobados (agenda, reserva/pago/reprogramación, notificaciones y Correo, escritorio y móvil), más 2 verificaciones del tutorial desplegado sin desbordamientos. Se simuló el avance del reloj y se verificó que ambos turnos siguieran consultables con estado confirmado y pago conservado. Build local/remoto y `git diff --check` exitosos; smoke del despliegue exacto con catálogo, agenda y controles de acceso correctos. Después de promover, las ocho combinaciones de rutas públicas a 390/1440 px respondieron 200, sin errores JavaScript, desbordamientos ni escrituras. Sin migraciones adicionales, commit ni push.

Publicación de infraestructura anterior: configuración privada de Correo Argentino desde Pedidos y envíos y barra lateral sin scrollbar visible. Despliegue [`dpl_BwHepG7dGeM3KvG5gPW8Wd8MH7CY`](https://vercel.com/horpassoftjuancho-4825/nutriapp/BwHepG7dGeM3KvG5gPW8Wd8MH7CY). `SHIPPING_ENCRYPTION_KEY` fue configurada como secreto Production y en el `.env` local de Nutriapp; las credenciales ingresadas en el panel persisten cifradas en Supabase. La migración 006 y sus permisos se aplicaron con la conexión de mantenimiento y se verificaron desde el runtime limitado. No se cargaron credenciales API reales ni se generaron despachos.

Validación de Correo: 62 pruebas generales aprobadas y 3 específicas omitidas; 53 pruebas PostgreSQL aprobadas sin omisiones; 2 escenarios completos del formulario (escritorio y móvil), recarga y desconexión, sin exposición de claves. Se comprobó también el modo inspección local, que guarda solo datos ficticios. Build local/remoto exitoso. Antes de promover: health, catálogo y agenda correctos, y endpoint privado de Correo sin sesión devuelve 401. Después: ocho combinaciones públicas de rutas y tamaños respondieron 200 sin errores JavaScript ni desbordamientos, con cero escrituras de prueba productivas. Sin commit ni push; se publicó el árbol local por CLI. El alta anterior se conserva:

Publicación anterior: alta exclusiva de la dueña mediante código por correo, despliegue [`dpl_83itzpBcy6Y2paz75ZNSuotyumAg`](https://vercel.com/horpassoftjuancho-4825/nutriapp/83itzpBcy6Y2paz75ZNSuotyumAg). La pantalla `/admin → Crear mi cuenta` permite solicitar un código, verificarlo, crear una contraseña y abrir la sesión. No habilita registro de otros correos ni segundo factor en ingresos posteriores.

Validación del alta: 60 pruebas generales aprobadas y 3 específicas omitidas; 51 pruebas PostgreSQL aprobadas sin omisiones; prueba real navegador → API → base → sesión a 390 y 1440 px con transporte de correo simulado (`node tests/owner-signup.browser.mjs`), incluyendo recarga, cierre de sesión y posterior login con contraseña. Se verificaron rechazo de otros correos, vencimiento, reenvío, uso único, límites persistentes y falla del correo. Health, catálogo y agenda remotos respondieron correctamente; APIs privadas sin sesión devolvieron 401. Sin migraciones ni nuevos secretos de aplicación.

**Pendiente para el envío real:** `SMTP_PASS` sigue vacío en el `.env` local de Nutriapp y las variables SMTP no están cargadas en Vercel. No se creó una cuenta real, no se solicitó ni envió un código a Vanina y no se habilitó ningún acceso alternativo. El código publicado informa el fallo si no puede enviar el correo.

**Publicado:** [vaninaalaniz.vercel.app](https://vaninaalaniz.vercel.app), proyecto `prj_Rqc0GA111AQUgZdyn6Lo33p0A6fc`, equipo `team_TylyGsIzYq3fPDhXaCnQR4yw` (`horpassoftjuancho-4825`). El despliegue de coordinación de turnos y búsquedas [`dpl_56ZwCUqgfDR75mojhKixaz3Dr8t1`](https://vercel.com/horpassoftjuancho-4825/nutriapp/56ZwCUqgfDR75mojhKixaz3Dr8t1) terminó en **READY**, target **production**, y se promovió después de verificar health, catálogo, agenda y rechazo de lecturas privadas sin sesión. Conserva las notificaciones de `dpl_7LqKpYbDgvmGpDGSUbgiGTds7e35` y el refuerzo de seguridad de `dpl_3wxYSo3mfRKCgs32HRMnPCUDL9gC`.

Actualización de turnos: cambios y cancelaciones se coordinan por WhatsApp; la API pública rechaza esas modificaciones, también con enlaces anteriores. La dueña busca pacientes en todas las fechas y reprograma conservando el pago y el pack, con validación transaccional de superposiciones, bloqueos y edición desactualizada. Mis productos incorpora búsqueda por nombre. No requirió migraciones ni nuevas variables. Validación: 57 pruebas generales aprobadas, 3 específicas omitidas; 48 pruebas PostgreSQL aprobadas sin omisiones; 8 escenarios de navegador aprobados (reservas, catálogo y notificaciones, escritorio y móvil); build local/remoto y `git diff --check` exitosos. Los cambios de prueba se realizaron solo en bases aisladas, sin WhatsApp, correos, reservas ni cobros reales.

Revisión posterior a esta promoción: portada, tienda, turnos y acceso al panel respondieron 200 a 390 y 1440 px, sin desbordamientos, errores JavaScript ni violaciones CSP; health 200, sesión y bandeja sin autenticar 401. No se realizaron escrituras en la base publicada.

La migración `005_admin_inbox.sql` se aplicó en Supabase con la conexión de mantenimiento, seguida por los permisos explícitos para `nutriapp_runtime`. La conexión de ejecución validó las cinco migraciones y la restricción del rol. No se generaron notificaciones ficticias ni se importó historial como avisos nuevos.

Validación de la bandeja: `npm test` aprobó 56 pruebas, con 3 específicas de PostgreSQL omitidas; `npm run test:postgres` aprobó 47 sin omisiones. El build local y remoto pasaron. La suite de navegador aprobó 26 escenarios y detectó dos selectores ambiguos de la nueva prueba; después de acotar el selector al paciente de prueba, se ejecutaron juntos reservas y notificaciones: 4 escenarios aprobados en escritorio y móvil. Se verificaron enlaces al pedido y turno exactos, lectura, borrado persistente sin borrar el evento, y ausencia de desbordamientos. Todas las escrituras de prueba usaron datos aislados.

Después de promover, las ocho combinaciones de portada, tienda, turnos y acceso al panel a 390 y 1440 px respondieron 200 sin errores JavaScript, desbordamientos ni violaciones CSP. Health respondió 200; sesión y bandeja sin autenticar devolvieron 401. No se enviaron correos ni se realizaron compras o reservas reales. La bandeja autenticada se verificó localmente; no se eludió el acceso del owner en producción.

Fuente publicada: árbol local de Nutriapp sobre `master`, base `da7e544820d0d9e536ac97294c67b34a3e64c78c`, con los cambios locales de Supabase, identidad visual, Vercel y detección regional. No se creó commit ni se hizo push durante este despliegue. Se subió el código por Vercel CLI 64.7.0; todavía no se conectó un repositorio Git a este proyecto nuevo.

Validación del refuerzo: `npm test` con 54 pruebas aprobadas y 3 específicas de PostgreSQL omitidas; `npm run test:postgres` ejecutó 45 pruebas, todas aprobadas, incluyendo las específicas y los flujos de negocio bajo el rol limitado. Build remoto exitoso; health y catálogo 200, panel privado 401. Portada, tienda, turnos y login del panel verificados a 390 y 1440 px sin errores, desbordamientos ni violaciones CSP; foto de Storage cargada. En producción, dos solicitudes de login con cuerpo inválido devolvieron 400 y actualizaron el mismo contador persistente incluso con `X-Forwarded-For` distintos; un origen ajeno devolvió 403. El navegador bloqueó un script inline de prueba. No se hicieron compras, reservas, cambios de contraseña ni envíos de correo.

Pendientes operativos: credenciales de Mercado Pago/OAuth/cifrado, PayPal/Prex, Correo Argentino y SMTP; precio de la consulta de control. La publicación no habilita esos servicios. La base y el almacenamiento son los de Supabase ya migrados.

El segundo factor se dejó pendiente por decisión explícita del owner. La cuenta de la dueña aún no tiene contraseña configurada en la base publicada: permanece cerrada hasta completar su alta con el correo. No se creó una contraseña temporal ni una vía de acceso alternativa.

Historial del destino anterior: GitHub informa `failure` para el despliegue del commit `da7e544`, identificador `dpl_ErgCA3mXnSNj8mwr7ub3C1KumehY`, en `juanjoelos-projects/nutriapp`. No se modificó ni se atribuyó una causa exacta al fallo de ese proyecto sin acceso a sus logs.

El repositorio actual usa Vite y Express; antes de esta corrección no tenía configuración de Vercel ni entrada para Functions. `vercel.json` fija Vite, `npm ci`, `npm run build` y `dist`; `package.json` fija Node 24.x. La función `api/handler.js` atiende `/api/*` y `/uploads/*`. Vercel sirve los archivos estáticos y resuelve las rutas de React con `index.html`.

## Configuración del proyecto nuevo

Actualización del owner, 20/10/2026: crear un proyecto nuevo para Nutriapp en la cuenta de Vercel conectada a ChatGPT, **horpassoftjuancho-4825**, cuyo equipo predeterminado es `team_TylyGsIzYq3fPDhXaCnQR4yw`. Esta instrucción reemplaza el destino anterior `juanjoelos-projects/nutriapp`; no modificar ese proyecto anterior. La raíz del repositorio sigue siendo `.`.

La identidad de la cuenta nueva fue verificada. El conector de ChatGPT devolvió 403 también para su equipo predeterminado; el owner completó la autorización de Vercel CLI y se verificó su identidad y acceso al equipo antes de crear el proyecto. La CLI está vinculada a este proyecto mediante `.vercel/project.json` (ignorado). No guardar tokens ni códigos temporales de autorización en este documento.

Variables privadas para el ambiente Production:

| Variable                  | Valor/origen                                                                                                   |
| ------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `DATABASE_PROVIDER`       | `supabase`                                                                                                     |
| `DATABASE_URL`            | URI privada del rol **nutriapp_runtime**, Session pooler; no usuario administrativo ni Transaction pooler en 6543 |
| `STORAGE_PROVIDER`        | `supabase`                                                                                                     |
| `SUPABASE_URL`            | `https://bfjhrrldsrrzcijflrzq.supabase.co`                                                                     |
| `SUPABASE_SECRET_KEY`     | Clave privada ya verificada, desde `.env` de Nutriapp                                                          |
| `SUPABASE_STORAGE_BUCKET` | `nutriapp-products`                                                                                            |
| `OWNER_EMAIL`             | `nutrivaninaalaniz@gmail.com`                                                                                  |
| `APP_URL`                 | `https://vaninaalaniz.vercel.app`                                                                            |
| `RATE_LIMIT_SECRET`       | Secreto de 32 bytes en 64 caracteres hexadecimales; mismo valor en todas las instancias de Production |

`NODEJS_HELPERS=0` queda declarado en `vercel.json` para que Express y multer procesen el cuerpo con sus límites. El runtime usa producción y cookies Secure. No copiar `.env` completo: no llevar rutas de esta PC, `DATA_DIR`, `DATABASE_CA_CERT=./data/...`, puertos locales ni claves ajenas. El certificado CA **público**, no una clave privada, está incluido en `server/certificates/supabase-ca.crt`; conserva la verificación TLS.

Las credenciales SMTP, Mercado Pago, PayPal/cifrado, Correo y detección regional conservan sus requisitos del README. Conectar Supabase no habilita esos proveedores. Para Preview, usar un ambiente de datos separado y `APP_URL` propio; no conectar pruebas automáticamente a la base real.

## Diferencias operativas

- `vercel.json` aplica CSP, bloqueo de iframes, `nosniff`, `no-referrer` y restricciones de cámara/micrófono/geolocalización también al HTML estático y al panel. Express aplica la misma política al backend. La CSP admite imágenes locales, `data:`, `blob:` y el Storage de Nutriapp; scripts solo del propio sitio. Se permiten estilos inline por los gráficos, previews y colores configurables, pero no scripts inline ni `eval`.
- Login/recuperación: límite compartido de 10 intentos por 15 minutos por IP/subred IPv6. Reservas y cambios: 12 por hora. Operaciones públicas POST: límite compartido adicional de 60 por minuto, excluyendo autenticación, administración y webhooks, que tienen sus controles específicos. Los contadores persisten en PostgreSQL y fallan cerrado con 503 si la base no está disponible.
- Las lecturas públicas conservan un límite general en memoria de 180/minuto por instancia como protección adicional; no se presenta como un límite global. No se escriben contadores al navegar por el catálogo. Cada solicitud sensible hace un upsert atómico, y los registros vencidos se limpian en lotes de hasta 500, con tráfico y como máximo cada cinco minutos por instancia y ámbito. No hay polling ni timers de base de datos nuevos.
- Los secretos administrativos de migración permanecen en la PC, separados del `.env` de ejecución y excluidos del despliegue. La base aplica políticas específicas para el rol del backend. Ver `docs/SUPABASE.md`.

- La región de pago se obtiene de `x-vercel-ip-country`, agregado por Vercel: AR → ARS/Mercado Pago, UY → UYU orientativo/Prex Argentina y demás países → USD/PayPal. No requiere Cloudflare ni `COUNTRY_EDGE_KEY` en Vercel. Solo se confía en esa cabecera dentro del runtime con `VERCEL=1` y modo producción; no copiar esa variable al `.env` local. Ver [cabeceras de geolocalización](https://vercel.com/kb/guide/geo-ip-headers-geolocation-vercel-functions).
- En localhost, fuera de producción y con conexión loopback, la agenda muestra Argentina como vista local explícita. Esto no habilita cobros simulados ni confirma turnos sin pagar. Fuera de ese caso, si falta una región válida no se inventa un país. Las respuestas de la agenda conservan `Cache-Control: no-store` para no compartir precios de distintos países.

- La función inicializa una sola aplicación/pool por instancia y vuelve a intentar ante un error inicial. No abre un puerto, no crea SQLite y no ejecuta migraciones.
- `attachDatabasePool` libera conexiones ociosas al suspender una instancia. Un bloqueo PostgreSQL serializa el envío de avisos entre instancias. Es necesario usar conexiones de sesión, no Transaction pooler.
- `waitUntil` mantiene la entrega de avisos después de responder a una escritura. Se reintenta con nuevas solicitudes de lectura como máximo cada cinco minutos por instancia caliente. **No existe un proceso continuo en Vercel**: sin tráfico, los reintentos pendientes esperan otra solicitud o la acción de reintento del panel. No se configuró un cron ni un plan pago. El servidor tradicional conserva su intervalo de cinco minutos.
- El límite de Vercel es 4.5 MB por solicitud. El navegador reduce fotos mayores de 3 MB antes de enviarlas individualmente, manteniendo la selección de archivos de hasta 5 MB; el backend vuelve a validar y procesar la imagen.
- `.vercelignore` excluye `.env`, bases, respaldos, pruebas y archivos locales. El modo de inspección no se importa desde la función.

## Verificar el despliegue

En despliegues futuros: verificar que el contexto sigue siendo `horpassoftjuancho-4825/nutriapp`, contrastar presets/Root Directory y cargar únicamente las variables necesarias. Comprobar `/`, una navegación directa a `/tienda`, `/turnos` y `/admin`, `/api/health`, el catálogo/foto desde Supabase y rechazo 401 de `/api/auth/session` sin sesión. Las pruebas de escritura del panel requieren acceso del owner y deben acotarse a cambios reversibles, sin cobrar ni enviar mensajes durante el smoke.

Un build local y pruebas del adaptador no acreditan un despliegue remoto. Registrar URL y estado Ready antes de darlo por reparado.

Fuentes oficiales: [configuración](https://vercel.com/docs/project-configuration/vercel-json), [Node.js](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions), [Functions](https://vercel.com/docs/functions/runtimes/node-js), [ciclo de vida y pool](https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package), [límites](https://vercel.com/docs/functions/limitations).

Cambio de dominio solicitado por el owner: `vaninaalaniz.vercel.app`. Se actualizó `APP_URL` de Production y se redesplegó antes de promover. La dirección automática anterior `nutriapp-beige.vercel.app` redirige con HTTP 308 al dominio nuevo; se verificó que `/turnos` conserva su ruta. Se repitió la revisión pública a 390 y 1440 px: ocho rutas respondieron 200, sin errores JavaScript ni desbordamientos y sin escrituras de datos.
