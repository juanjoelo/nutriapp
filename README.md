# Vanina Alaniz · Nutrición integral y tienda

Rediseño del sitio original con React + Vite, API Express y centro de comando privado. El monolito `src/paginas/home.js` y el sistema de turnos anterior fueron retirados. La nueva agenda propia permite reservar sin crear una cuenta. La identidad, la foto de Vanina y los contactos provienen del sitio original.

## Desarrollo local

Sitio publicado: [vaninaalaniz.vercel.app](https://vaninaalaniz.vercel.app). Para mantener el proyecto de la cuenta `horpassoftjuancho-4825`, ver [configuración y estado del despliegue](docs/VERCEL.md). Producción usa PostgreSQL en Neon y fotos en Cloudinary desde el 8/12/2026; el modo de inspección permanece exclusivamente local.

Requiere Node.js 24 y npm. Desde este repositorio:

```sh
nvm use
npm ci
cp .env.example .env
npm run dev
```

Abrir **http://localhost:5173**. La API escucha en 127.0.0.1:4100; Vite sirve el sitio y redirige /api y /uploads. `APP_URL` debe coincidir exactamente con el origen usado en el navegador: localhost y 127.0.0.1 son orígenes diferentes. Las operaciones de escritura rechazan otros orígenes.

El sitio se puede ver sin credenciales. El catálogo real comienza vacío; no se crean productos, ventas, usuarios ni conexiones ficticias. Sin credenciales de los proveedores, no se permiten cobros ni se inventan tarifas.

## Estructura

- `src/pages/`: portada y contenido institucional.
- `src/components/`: navegación, marca y pie.
- `src/features/shop/`: catálogo, galería de fotos, carrito, dirección, cotización y resultado de compra.
- Cada tarjeta resume la descripción a un máximo de 140 caracteres. Al abrirla, `/tienda/:id` muestra las fotos, el precio y la descripción completa. Los productos ocultos no tienen ficha pública.
- El botón de agregar muestra una miniatura que viaja al carrito. La compra se actualiza de inmediato, con límites de unidades, y la animación respeta la preferencia de reducir movimiento.
- `src/features/admin/`: acceso privado, resumen, gráfico, productos y pedidos.
- `src/styles/`: estilos base, sitio, tienda y administración.
- `server/`: configuración, autenticación, catálogo, pedidos, estadísticas y persistencia.
- `server/integrations/`: adaptadores de Mercado Pago, Correo Argentino y SMTP.
- `scripts/`: desarrollo, optimización de fotos originales e invitación privada.
- `tests/`: pruebas de API y navegador con base temporal y proveedores simulados.
- `docs/architecture-map.json`: mapa de responsabilidades.

En desarrollo aislado, SQLite y fotos cargadas se guardan en `DATA_DIR`, fuera de Git. Producción usa **Neon** (`DATABASE_PROVIDER=neon`) y **Cloudinary** (`STORAGE_PROVIDER=cloudinary`), con credenciales privadas en Vercel. La conexión SQL utiliza el rol limitado `nutriapp_runtime` y un endpoint directo de Neon para conservar los bloqueos de sesión. Supabase es el proveedor anterior; sus adaptadores y [documentación histórica](docs/SUPABASE.md) se conservan para mantenimiento. No hay dependencia del almacenamiento del navegador para productos, ventas, configuraciones ni sesiones. El `.env` local actual apunta a producción: para pruebas de escritura, usar una base aislada o `npm run inspect`.

Las fotos originales permanecen en `src/imagenes/`. `predev` y `prebuild` generan versiones WebP en `public/images/`, ignoradas por Git. Las fuentes tipográficas se sirven desde el mismo sitio.

## Centro de comando

### Inspección local sin contraseña

Ejecutar `npm run inspect` y abrir **http://localhost:4174/admin**. Permite revisar y editar un catálogo y pedidos de demostración sin configurar la cuenta de Vanina.

Este proceso usa una base independiente en `data/inspection-review/`, escucha solo en 127.0.0.1 y admite el host localhost:4174. No carga .env ni credenciales, no envía emails reales y no permite pagos. El panel indica “Modo inspección”. Los cambios y fotos se conservan al cerrar y volver a abrir el proceso; ese directorio está excluido de Git. No modifica la autenticación del sitio normal (/admin en el puerto 5173) y el script rechaza NODE_ENV=production. Las pruebas automatizadas siguen usando directorios temporales descartables.

Ruta **/admin**, de acceso exclusivo al email configurado en `OWNER_EMAIL`. No existe registro público ni opción para que un visitante se otorgue permisos.

La página pública no muestra enlaces ni botones de acceso administrativo. Vanina entra directamente por /admin o desde su marcador privado; la autenticación sigue siendo obligatoria.

Vanina puede:

- Crear, editar y quitar productos de la tienda. Quitarlos los oculta sin borrar el historial de ventas.
- Subir hasta 6 fotos, elegir la portada, escribir descripción y categoría, y cambiar precio.
- Definir peso y medidas por unidad, necesarios para cotizar envíos.
- La ayuda del formulario explica cómo medir frascos y pesar el producto con su envase y protección.
- Ver ventas cobradas pendientes de despacho, enviadas y todos los pedidos, con paginación.
- Consultar dirección, contacto, detalle de compra, paquete estimado, pago y estado del aviso por email.
- Registrar el número de seguimiento cuando haya entregado el paquete a Correo.
- Al confirmar el despacho, enviar un aviso al email que el comprador ingresó en el formulario de compra, con el número de pedido, transportista, seguimiento y enlace al estado del envío.
- Alternar gráficos de torta y barras por unidades o ingresos; seleccionar un producto para inspeccionar fechas, pedidos, cantidades, importes y participación. Incluye productos con cero ventas.
- Filtrar estadísticas por 30 días, 90 días o todo el historial.
- Recuperar su contraseña por email sin asistencia del desarrollador.

El total de ventas del gráfico excluye envío, comisiones, pagos pendientes, rechazados, disputados, contracargos y pedidos con reembolsos incluso parciales. El período se aplica a la fecha de creación del pedido; no representa un balance contable. Los pendientes de envío se cuentan sobre todo el historial.

El catálogo usa disponibilidad manual (publicado/oculto), no inventario de unidades. No hay facturación, reembolsos desde el panel ni importación automática del despacho a MiCorreo en este alcance.

### Ofertas, combos y campañas

La pestaña **Historial** conserva versiones al crear, editar y eliminar campañas o combos. Permite filtrar por tipo, buscar por nombre, inspeccionar toda la configuración, reutilizarla como una copia desactivada y eliminar una versión específica. Las versiones existentes al estrenar esta función se registran como “Registro inicial”; no se reconstruyen cambios anteriores.

Eliminar una campaña o un combo lo retira de la tienda y de la lista actual, pero conserva su configuración en el historial. Borrar una versión del historial no modifica la configuración vigente ni los pedidos. Reutilizar abre un formulario con textos, imagen, colores, fechas, productos, cantidades y descuento conservados; revisar fechas y precios actuales antes de activar y guardar. Los combos usan los precios y medidas actuales de sus componentes.

En el panel privado, **Ofertas y ocasiones** permite:

- Crear descuentos de 0 a 90%, para productos seleccionados o todo el catálogo, incluidos combos.
- Armar combos con al menos dos productos individuales diferentes (hasta 20 unidades). El precio de lista suma sus componentes y se actualiza cuando cambia el catálogo; la cotización suma sus pesos y medidas. Ocultar un componente retira el combo de la tienda. Para ocultar o modificar el combo, usar esta sección.
- Guardar campañas desactivadas, activarlas manualmente o programar inicio y fin en horario de Argentina. Un fin es exclusivo: al llegar esa hora, la campaña deja de aplicar.
- Elegir un estilo inicial: personalizado, Black Friday, Día de la Madre o Navidad y Año Nuevo. Son plantillas editables; no se activan solas ni suponen fechas.
- Personalizar anuncio superior, título, descripción, botón a la tienda, colores principal/fondo/texto e imagen del banner. La vista previa permite revisar antes de guardar.

Si hay varias promociones, se aplica el mayor porcentaje sobre el precio de lista; **no se acumulan** descuentos, tampoco sobre combos. Para la apariencia gana la campaña activa de mayor prioridad; en empate, el identificador ordenado de forma estable. La campaña visual y el descuento pueden configurarse por separado.

Los precios efectivos se calculan en el servidor para catálogo, cotización y checkout. Si una campaña vence o cambia el catálogo después de cotizar, el checkout pide recalcular. Los pedidos existentes conservan sus importes. Las páginas abiertas se actualizan al próximo límite de campaña conocido o al volver a la pestaña; no hay polling periódico.

La tienda empieza por “Bienestar que te acompaña”, seguido de las campañas activas, filtros y grilla de productos. Debajo del catálogo aparece el carrusel de los más comprados en los últimos **30 días móviles**, usando solo pedidos con estado pagado y fecha de creación en ese período. Solo muestra productos actualmente disponibles; sin ventas informa que todavía no hay favoritos. El gráfico cuenta cada combo como un producto, sin duplicar sus componentes. Los datos personales y el detalle de pedidos están restringidos al panel.

## Alta de la dueña

1. Configurar `OWNER_EMAIL`, `MAIL_FROM` y el servidor SMTP en el archivo privado `.env`.
2. La dueña abre `/admin` y elige **Crear mi cuenta**. Solo `OWNER_EMAIL` puede recibir el código; otros correos no crean usuarios ni obtienen permisos.
3. Ingresa el código de seis dígitos recibido, crea y repite una contraseña de al menos 12 caracteres y pulsa **Verificar y entrar al panel**. La verificación crea la contraseña y abre una sesión; los siguientes ingresos usan email y contraseña.
4. Para recuperarla, usa **Olvidé mi contraseña** en `/admin`; la recuperación conserva el enlace de un solo uso. `npm run owner:invite` se conserva como herramienta operativa de invitación por enlace.

El código de alta vence en 10 minutos, es de un solo uso y se invalida al solicitar otro. Se almacena solo una huella HMAC ligada al correo y al desafío aleatorio de esa pantalla, nunca el código en claro. La tabla `resets` existente guarda las huellas de alta con prefijo `signup:` separado de los enlaces de recuperación, sin migraciones nuevas. Hay límites persistentes adicionales de 3 solicitudes cada 15 minutos y 5 verificaciones cada 10 minutos para la única cuenta, además del límite por IP. No se puede reemplazar una contraseña existente mediante el alta. Si falla SMTP se elimina el código y se informa el fallo, sin anunciar un envío exitoso. No es segundo factor para cada inicio de sesión.

Los enlaces de recuperación vencen a los 30 minutos y son de un solo uso. Cambiar contraseña revoca todas las sesiones. Cambiar `OWNER_EMAIL` en la configuración revoca la cuenta anterior al reiniciar. En producción se requieren HTTPS y cookies Secure; las sesiones duran 8 horas. El email autorizado es `nutrivaninaalaniz@gmail.com`. El `.env` local de Nutriapp está preparado para Gmail; todavía falta su contraseña de aplicación `SMTP_PASS` y cargar SMTP en Vercel. Conocer el email no habilita el envío de mensajes. La inspección mantiene su cuenta de prueba separada.

## Pagos

La sección privada **Pagos** ofrece **Conectar Mercado Pago**. Redirige a la autorización oficial y, únicamente después de validar la respuesta, muestra **MercadoPago conectado**, el logo oficial, la cuenta, el ambiente y la fecha de verificación. El parámetro de retorno en la URL no acredita una conexión: el estado se consulta en la base. La contraseña de Mercado Pago nunca pasa por esta aplicación.

Configuración inicial de la aplicación en el servidor:

- `MP_CLIENT_ID` y `MP_CLIENT_SECRET`: credenciales OAuth de la aplicación registrada en Mercado Pago, con autorización de lectura/escritura y `offline_access` para renovar tokens. Habilitar PKCE.
- `PAYMENT_ENCRYPTION_KEY`: 32 bytes aleatorios, codificados como 64 caracteres hexadecimales, generados y guardados en el gestor de secretos del servidor. Respaldar esta clave separadamente de la base; no cambiarla sin reconectar la cuenta. Nunca versionarla ni ponerla en `VITE_*`.
- `MP_WEBHOOK_SECRET`: firma del webhook.
- `MP_LIVE_MODE=false` para pruebas; habilitar modo real solo al verificar credenciales y flujo productivo.
- `APP_URL`: dominio HTTPS público del sitio.
- Registrar exactamente la URL de retorno `https://DOMINIO/api/payments/mercadopago/callback` en la aplicación de Mercado Pago.
- Webhook de tipo **payment** en `https://DOMINIO/api/webhooks/mercadopago`.
- Después de configurar, la dueña entra a `/admin?section=pagos` y autoriza su cuenta argentina. La opción **Verificar conexión** consulta al proveedor. Desconectar elimina las credenciales locales; la revocación del permiso en el proveedor se gestiona desde Mercado Pago.

Los tokens de acceso y renovación se guardan cifrados con AES-256-GCM, únicamente en la base del backend. La autorización usa PKCE S256, estado de un solo uso de diez minutos, cookie HttpOnly y vinculación a la sesión de la administradora. La renovación ocurre cuando se necesita usar un token próximo a vencer, sin nuevo polling. Un cambio de ambiente o una verificación fallida exige reconectar; no se admiten tokens de pruebas para cobros reales. El checkout toma las credenciales de la cuenta autorizada, sin que Vanina copie tokens.

Las variables anteriores `MP_ACCESS_TOKEN` / `MP_COLLECTOR_ID` siguen siendo compatibles para instalaciones previas. Dejarlas vacías al usar OAuth. Si existe un vendedor fijo configurado, debe coincidir con la cuenta autorizada. La desconexión se rechaza si hay credenciales heredadas o pedidos pendientes recientes. Se conserva el historial de pedidos, pero sin credenciales los avisos posteriores del proveedor no pueden verificarse: reconciliar los pendientes antes de desconectar.

Estado local: sin aplicación OAuth ni dominio configurados, el botón aparece deshabilitado con una explicación. No hay una cuenta real conectada y el modo inspección nunca carga credenciales. La conexión a la cuenta por sí sola tampoco configura SMTP ni Correo.

Se crea una preferencia Checkout Pro con precios consultados en la base, más el costo de envío. La cotización se guarda del lado del servidor; se rechazan cambios de código postal, productos modificados y cotizaciones vencidas. Una clave de idempotencia evita duplicar pedidos por reintentos del navegador.

Volver desde Mercado Pago no marca una venta como pagada. El servidor verifica la firma de la notificación y consulta el pago en la API oficial: ID, vendedor, moneda ARS, importe, ambiente y referencia deben coincidir. Las notificaciones repetidas no duplican venta ni aviso; actualizaciones antiguas no revierten un estado más reciente.

Un segundo pago aprobado distinto para el mismo pedido requiere conciliación manual en Mercado Pago y devuelve 409. Ante pérdida prolongada de notificaciones se deben revisar/reemitir desde Mercado Pago: no hay un reconciliador automático contra todo el historial del proveedor.

Los avisos por email se guardan en una cola en la base configurada antes de enviarse, se intentan al recibir la confirmación y se reintentan en segundo plano cada 5 minutos. Hay retroceso ante fallos y reintento manual desde el panel. Son 8.640 pasadas máximas del temporizador por 30 días; no hay polling periódico de la interfaz. SMTP no garantiza entrega exactamente una vez ante una caída entre aceptación del mensaje y persistencia del resultado; se usa un Message-ID estable para ayudar a deduplicar.

Los avisos de despacho al comprador tienen una cola separada, `shipment_notifications`, procesada por el mismo temporizador. Se registra el despacho y su aviso en una sola transacción: si no puede guardarse el aviso, tampoco se marca el despacho. El destinatario se toma del pedido guardado, nunca del formulario de administración. El panel distingue el aviso de venta a Vanina del aviso de despacho al comprador y permite reintentar ambos. Los pedidos despachados antes de esta función no generan emails retroactivos. La nueva tabla se crea sin modificar los registros existentes.

## Turnos sin registro

El público reserva desde `/turnos`: servicio, fecha, horario, nombre, email, teléfono y consentimiento para gestionar la reserva. Recibe un enlace privado para ver sus consultas y agendar las restantes del pack, sin contraseña ni cuenta. Los cambios y cancelaciones de turnos existentes se coordinan por WhatsApp con Vanina; el botón prepara un mensaje con nombre y fecha, sin enviar automáticamente ni incluir el enlace privado. El backend rechaza las acciones públicas de cambio/cancelación, incluso desde un enlace anterior. El identificador secreto viaja en el fragmento del enlace y en cuerpos POST; la tabla de packs guarda su hash. No se solicitan datos clínicos. El enlace concede acceso a la reserva: compartirlo solo con su titular.

En **Turnos** del panel, Vanina puede:

- Abrir **Pendientes**, la vista inicial: muestra reservas activas futuras o en curso. Al llegar a la hora de finalización, el turno sale automáticamente de esa vista mediante un temporizador local, sin borrar registros, modificar el pago ni marcar asistencia. **Todos e historial** permite consultar los anteriores (inicialmente desde 30 días atrás; fechas editables). La búsqueda de pacientes y los enlaces de notificaciones conservan acceso a turnos anteriores.
- Consultar reservas por fecha y estado; alternar lista o calendario e inspeccionar detalles. Buscar pacientes por nombre, apellido, email o teléfono en todas las fechas, sin distinguir mayúsculas ni tildes, con resultados paginados. La búsqueda se dispara después de 350 ms sin escritura, no mediante polling.
- Abrir **Ver detalles y acciones → Modificar fecha y horario** y registrar lo acordado por WhatsApp. Se conservan el pago, el pack y su duración original. Se admiten excepciones a la disponibilidad habitual; se rechazan fechas pasadas, bloqueos, superposiciones y ediciones sobre una versión desactualizada del turno.
- Configurar servicios, duración, precio total y cantidad de consultas. Se preparan borradores de tratamiento con **3 consultas iniciales**, control individual y seguimiento con cantidad pendiente. Todos comienzan desactivados; no se inventan precios ni horarios publicados.
- Configurar hasta tres franjas por día, modalidad/lugar, anticipación mínima, horizonte de reservas y plazo de cancelación. Pausar la agenda y bloquear excepciones sin eliminar turnos existentes.
- Marcar consultas atendidas, canceladas o ausentes y registrar manualmente si recibió el pago del pack. Esta acción **no cobra en Mercado Pago**.
- Copiar el enlace público, descargar su QR o imprimirlo. El QR se genera localmente, sin servicios externos. En inspección apunta a localhost y no sirve para pacientes en otros teléfonos: generar el definitivo en el dominio publicado.

El pack reserva inicialmente una consulta y permite agendar las restantes desde el mismo enlace. Cada reserva conserva el servicio, duración, precio y cantidad originales aunque luego se edite el catálogo. Cancelar devuelve una consulta disponible; atendidas e inasistencias consumen una. El plazo de cancelación se comunica para coordinar por WhatsApp; solo la administradora registra cambios o cancelaciones desde la agenda. No se pueden marcar consultas futuras como atendidas/ausentes.

En **Mis productos**, la búsqueda por nombre filtra tanto publicados como ocultos, sin distinguir mayúsculas ni tildes. No cambia la visibilidad ni elimina productos.

Los horarios se interpretan en **America/Argentina/Buenos_Aires (UTC−3)**. La comprobación de disponibilidad y la escritura son transaccionales tanto en SQLite como PostgreSQL; reservas superpuestas se rechazan, incluso con distintas duraciones. Una clave de solicitud evita duplicados al reenviar un formulario. Cambios y avisos de email quedan guardados en la misma transacción; `booking_notifications` usa la cola existente cada cinco minutos, sin sumar otro temporizador. Sin SMTP, los avisos quedan pendientes; la reserva y su enlace se muestran en pantalla igualmente.

Desde el 19/10/2026, las nuevas solicitudes requieren un precio mayor a cero y quedan **pendientes de pago**: retienen el horario 30 minutos. El backend confirma al verificar el pago; un regreso del proveedor o una declaración del paciente nunca acredita dinero. Al vencer, el horario se libera en las consultas de disponibilidad, sin temporizadores nuevos. Si llega un pago tarde, se comprueba nuevamente la disponibilidad: si otra reserva o bloqueo ocupa el horario, queda **pago recibido / requiere otro horario** y Vanina coordina por WhatsApp y lo reprograma desde el panel, sin otro cobro. Las reservas anteriores se conservan.

Argentina admite Mercado Pago con cuenta conectada, HTTPS y webhook firmado `/api/webhooks/mercadopago/consultations`; también hay verificación manual desde la reserva/panel. Para servicios **online**, se mantienen PayPal en USD desde otros países y Prex Uruguay hacia Prex Argentina en ARS. Prex confirma solo después de que Vanina comprueba la recepción. Sin conexión/precio no se puede completar un cobro. Las consultas restantes del pack requieren pago registrado. No hay recordatorios automáticos ni recurrencias; la agenda pública comienza pausada.

En inspección local existe **Simular pago aprobado · sin dinero real**, implementado solo mediante la inyección explícita del entorno de inspección y bloqueado en producción. Se registra como `inspection`, nunca como un pago Mercado Pago, no genera correo ni llama a proveedores. La configuración local solicitada es lunes a viernes 09–13 y 15–18; el pack de tres consultas cuesta $50.000 ARS, USD 32,15 y UYU 1.324,76 orientativos, editables en Servicios y packs. Las equivalencias iniciales se consultaron el 19/10/2026; no se actualizan automáticamente. Los precios de solicitudes ya iniciadas quedan congelados.

## Historial y pagos internacionales

**Pagos → Historial de pagos** consulta los movimientos de la cuenta Mercado Pago autorizada, con fechas, estado, paginación de 20 registros y detalles desplegables. Incluye cobros ajenos a esta web, muestra moneda e importes brutos y no convierte movimientos en ventas locales. Se actualiza al abrir, filtrar o presionar Actualizar; sin polling.

**Pagos → Pagos internacionales** configura PayPal y Prex para consultas/packs online. Las credenciales PayPal se verifican por OAuth de aplicación y se cifran en la base; la conexión requiere una aplicación de la cuenta y configuración inicial HTTPS/cifrado. PayPal exige cuenta Business para esta integración en producción. Prex Argentina se configura como transferencia con recepción manual, sin simular una API de cobros. El país se detecta desde un proxy autenticado; no hay selector. Argentina usa Mercado Pago/ARS; Uruguay Prex Argentina con ARS a recibir y referencia UYU; otros países PayPal/USD. Sin detección segura se pide contactar a Vanina. El Worker preparado está en `scripts/country-edge-worker.js`, pendiente de configurar al publicar. Cada proveedor incluye un tutorial colapsado con pasos, ayuda para errores, enlaces oficiales y fecha de revisión; su contenido vive en `src/features/admin/PaymentSetupGuides.jsx`.

En **Cobros de consultas y packs**, Vanina inspecciona los importes por moneda, verifica Mercado Pago/PayPal o confirma transferencias Prex recibidas. El botón de reservar abre directamente Mercado Pago o PayPal en la misma pestaña. Al regresar, el servidor verifica el pago (y captura PayPal aprobado), recupera el enlace privado mediante una cookie HttpOnly y muestra la reserva. También hay verificación manual desde la reserva o el panel; no hay webhook PayPal ni conciliación periódica. Uruguay muestra instrucciones Prex y espera confirmación de recepción. La inspección abre una pantalla explícita de pago simulado; no crea un checkout real. Cada verificación consulta también la captura para detectar devoluciones totales o parciales; revisar disputas directamente en PayPal. La confirmación guarda avisos al paciente y a la dueña en la cola SMTP existente, excepto simulaciones locales. Prex nunca se confirma por declaración del paciente o regreso desde un proveedor.

Configuración, límites, países y fuentes: [docs/PAGOS_INTERNACIONALES.md](docs/PAGOS_INTERNACIONALES.md). No hay cuentas reales conectadas ni cobros externos validados. La preparación de Supabase incluye la migración 003, pendiente de aplicar en el proyecto remoto.

Las guías de **Pagos** incluyen accesos directos a Mercado Pago Developers, Tus integraciones, PayPal Apps & Credentials y la ayuda para ubicar el ID de comercio. Los tutoriales comienzan colapsados, abren las fuentes en otra pestaña y se revisaron el 20/10/2026. Mercado Pago explica el alta de Checkout Pro, credenciales OAuth, URL de retorno, avisos de pago, preparación con Juan y autorización de la cuenta. PayPal incluye un mapa de cada campo, cuenta Business, Live/Sandbox y verificación. Leer la guía no habilita cobros ni sustituye las credenciales pendientes.

La configuración avanzada queda agrupada en **Preparación técnica · para Juan**, separada del botón de autorización de Vanina. El procedimiento completo para delegar la preparación, el borrador de solicitud a Correo y los pendientes están en [docs/ACTIVACION_INTEGRACIONES.md](docs/ACTIVACION_INTEGRACIONES.md). `npm run integrations:check` revisa configuración local y presencia de cuentas guardadas sin imprimir secretos ni modificar datos; no certifica una conexión real con los proveedores.

## Correo Argentino

Origen definido por Juan: **5881**. La dueña configura usuario API, contraseña API, ID de cliente y ambiente en **Pedidos y envíos → Correo Argentino**, con instrucciones desplegables. **Verificar y conectar** solicita una cotización de ejemplo, sin comprar ni generar envíos; solo guarda la conexión si Correo responde correctamente. Permite reemplazarla o desconectarla conservando los pedidos.

El servidor requiere `SHIPPING_ENCRYPTION_KEY` (32 bytes aleatorios como 64 caracteres hexadecimales), ya preparada en el `.env` local de Nutriapp y como secreto de Production en Vercel. El formulario guarda las credenciales cifradas en Supabase; no escribe archivos `.env` ni devuelve la contraseña al navegador. Preservar la clave entre despliegues. Las variables heredadas `CORREO_API_USER`, `CORREO_API_PASSWORD`, `CORREO_CUSTOMER_ID` y `CORREO_ENV` siguen siendo compatibles hasta configurar o desconectar desde el panel. Las credenciales de prueba no habilitan envíos en producción.

Las credenciales de integración se solicitan a Correo para cada ambiente. La contraseña de la cuenta MiCorreo no sustituye automáticamente esas credenciales. El customerId identifica la cuenta de la dueña.

El tutorial desplegable del panel identifica cada campo, enlaza el formulario oficial de integración y la ruta de MiCorreo para encontrar el ID, recuerda conservar ceros iniciales y ofrece un texto para solicitar credenciales de producción. Incluye revisión de errores y fuentes oficiales, verificadas el 20/10/2026. No envía solicitudes a Correo automáticamente.

La dueña debe crear y validar su cuenta [MiCorreo](https://www.correoargentino.com.ar/MiCorreo/public/faqs), completar datos y domicilio de origen con CP 5881, y solicitar acceso a la API MiCorreo mediante el contacto comercial de Correo. Su documentación indica que la integración es gratuita y cada envío se paga por separado. El [manual de API MiCorreo](https://www.correoargentino.com.ar/MiCorreo/public/img/pag/apiMiCorreo.pdf) distingue las credenciales de integración del usuario final. No se crearon cuentas externas ni se solicitaron credenciales en nombre de Vanina.

La cotización real usa /token y /rates, código postal de destino de 4 dígitos, entrega a domicilio y dimensiones/peso. No hay tabla de precios estimada ni envío gratuito de respaldo. La cotización caduca a los 10 minutos o antes si vence la respuesta de Correo.

Para múltiples productos se calcula un paquete conservador apilado: suma de altos + 2 cm, máximo ancho/largo + 2 cm y peso de unidades + 100 g de embalaje (configurable). Vanina debe cargar medidas con protección por unidad y validar que ese embalaje representa sus productos. Se rechazan paquetes mayores a los límites documentados de la API (25 kg o cualquier dimensión de más de 150 cm), y carritos de más de 20 unidades. Esta regla no contempla cadena de frío ni formatos especiales.

El comprador paga producto + tarifa de envío en Mercado Pago. **La cotización y el cobro no generan una etiqueta ni pagan el servicio a Correo**: Vanina prepara y abona el envío en MiCorreo y registra el seguimiento desde el centro de comando.

## Compilación, pruebas y publicación pendiente

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm audit
git diff --check
```

Las pruebas de navegador levantan un servidor aislado en 127.0.0.1:4173 con fixtures identificados como pruebas. Usan directorio temporal y no envían emails, cobran ni cotizan externamente.

Para servir el build: `npm run build` y `npm start`. En un servidor real: `NODE_ENV=production`, `APP_URL=https://DOMINIO`, `RATE_LIMIT_SECRET` estable de 32 bytes (64 hex), reverse proxy TLS y almacenamiento persistente con copias de seguridad. `TRUST_PROXY_HOPS` debe representar exclusivamente proxies confiables; por defecto es 0. Mantener la API accesible solo mediante el proxy si se configura esa confianza. En Supabase, producción requiere el rol limitado `nutriapp_runtime`; las credenciales administrativas se guardan aparte para mantenimiento. Ver `docs/SUPABASE.md` y `docs/VERCEL.md`.

Respaldar SQLite con la API de backup o una copia consistente con el servicio detenido; copiar también uploads. No copiar solo el archivo .sqlite en caliente ignorando el WAL. Documentar retención y acceso a datos de clientes en el despliegue.

El sitio está publicado en Vercel, con Neon para los datos y Cloudinary para las fotos de productos. Se mantienen CSP, límites persistentes para operaciones sensibles y un rol SQL restringido. El SMTP de Nutriapp está configurado; la dueña debe crear su acceso en el destino recuperado. Las aplicaciones y credenciales de pagos y MiCorreo siguen siendo una configuración independiente: esta recuperación no habilita cobros ni cotizaciones reales. Validar una compra de sandbox y un envío con las cuentas correspondientes antes de activar cobros reales. El segundo factor queda para una etapa posterior por decisión del owner. No se crearon commits ni se hizo push de esta entrega.

## Recuperación con Neon y Cloudinary — 8/12/2026

Recuperación publicada en `https://vaninaalaniz.vercel.app`, despliegue `dpl_2FJhPDfNFSrdHbH1ZFreKWn4ctmP`. Base creada en el plan gratuito de la organización Juan: proyecto `gentle-cherry-22487450`, rama `production`, base `nutriapp`. Se aplicaron las seis migraciones y se restauraron un producto, tres servicios y la configuración de agenda del respaldo. La foto se copió a Cloudinary (`v0tokjtl`) y se verificó por SHA-256. Producción usa Neon y Cloudinary, con secretos almacenados en Vercel; los archivos `.env` locales no se publicaron.

`DATABASE_PROVIDER=neon` usa PostgreSQL con TLS y conexión **directa** (sin `-pooler`), necesaria para el bloqueo de envío de notificaciones por sesión. `STORAGE_PROVIDER=cloudinary` almacena fotos WebP mediante cargas firmadas en el servidor, sin sobrescribir imágenes. Las rutas de productos `/uploads/UUID.webp` se conservan.

El archivo privado `.env.neon-cloudinary.local` contiene `NEON_DATABASE_URL` (credencial administrativa), `NEON_EXPECTED_HOST` (hostname del proyecto elegido), `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` y `CLOUDINARY_FOLDER=nutriapp-products`. Los datos de Cloudinary se obtienen del entorno de producto, Settings → API Keys. No versionar este archivo ni enviar secretos por chat.

`node scripts/migrate-to-neon.js` revisa el respaldo del 20/10/2026 y muestra el plan sin escribir en servicios externos. Con `--apply`, verifica/sube las fotos, aplica las seis migraciones, importa solo el catálogo real y la configuración, conserva las restricciones RLS y prepara `nutriapp_runtime` sin permisos estructurales. Verifica la conexión limitada antes de respaldar y actualizar `.env`. Las credenciales administrativas nunca se publican. `.env.neon-runtime.local` permite reintentar con la misma credencial del servidor.

`--database-only` permite completar y verificar la base sin credenciales de Cloudinary y sin cambiar `.env` ni producción. Este paso ya se ejecutó correctamente el 8/12/2026. Después debe ejecutarse `--apply` para verificar las imágenes y activar la configuración local completa.

Se excluyen productos, pedidos y turnos de demostración, pagos, sesiones, colas de notificación y el usuario de inspección. Este respaldo no acredita cambios posteriores en Supabase y no contenía la cuenta anterior. Vanina debe entrar a `/admin`, elegir **Crear mi cuenta**, usar `nutrivaninaalaniz@gmail.com`, verificar el código y elegir su contraseña. No se crearon sesiones artificiales ni se omitió la verificación de identidad.

Verificación local completada: `npm test` (65 aprobadas y 3 exclusivas de PostgreSQL omitidas), `npm run test:postgres` (53 aprobadas), `npm run build` y `git diff --check`. Además de las pruebas simuladas, se verificaron una carga real firmada a Cloudinary, su consulta y la eliminación del archivo temporal, sin tocar la foto del producto. La clave quedó con **Media Library User** y **Contributor** únicamente en `nutriapp-products`: lectura y carga autorizadas dentro de la carpeta; una carga fuera de ella fue rechazada con 403. Las cargas usan `asset_folder` explícito y no sobrescriben archivos existentes.

Verificación publicada: salud 200, catálogo/foto disponibles, rutas privadas 401 sin sesión; inicio, tienda, turnos y formulario de administración comprobados a 390 y 1440 píxeles, sin errores de JavaScript, CSP ni desbordamiento. SMTP autenticado por TLS, colas vacías y ningún email enviado durante las comprobaciones. La recepción del código y el acceso con la contraseña nueva requieren que Vanina complete el registro. Los planes gratuitos mantienen sus límites; esta recuperación no constituye una garantía de disponibilidad ni de entrega de email.

Fuentes: [Cloudinary Upload API](https://cloudinary.com/documentation/image_upload_api_reference), [firmas](https://cloudinary.com/documentation/authentication_signatures), [Neon y límites del pooler](https://neon.com/docs/connect/connection-pooling).

## Fuentes de los adaptadores

Consultadas el 7 de octubre de 2026:

- [Mercado Pago: preferencias Checkout Pro](https://www.mercadopago.com.ar/developers/es/reference/online-payments/checkout-pro-preferences/create-preference/post)
- [Mercado Pago: notificaciones y firma](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-preferences/payment-notifications)
- [Mercado Pago: autorización OAuth y PKCE](https://www.mercadopago.com.ar/developers/en/docs/security/oauth/creation)
- [Mercado Pago: renovación OAuth](https://www.mercadopago.com.ar/developers/en/docs/security/oauth/renewal)
- [Logo de Mercado Pago: recurso del ejemplo oficial](https://github.com/mercadopago/fastpayments_example/blob/main/assets/mp_logo.svg)
- [Correo Argentino: API MiCorreo](https://www.correoargentino.com.ar/MiCorreo/public/img/pag/apiMiCorreo.pdf)
- [Nodemailer: SMTP](https://nodemailer.com/smtp)
