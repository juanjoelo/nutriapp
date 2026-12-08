# Activación a cargo de Juan

Sitio: https://vaninaalaniz.vercel.app

Panel: https://vaninaalaniz.vercel.app/admin?section=pagos

Revisión: 20/10/2026.

La preparación técnica la hace Juan. Las cuentas receptoras y la cuenta de MiCorreo
son de Vanina. No es necesario que ella configure URLs, secretos ni webhooks.
La autorización de Juan para desarrollar no sustituye la autorización de Vanina
para conectar sus cuentas. No utilizar la cuenta personal de Juan como destinataria.

## Preparado y pendiente

| Servicio       | Preparado en Nutriapp                                                                              | Dato o intervención pendiente                                                              |
| -------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Mercado Pago   | Checkout Pro, autorización OAuth con PKCE, cifrado, verificación del cobro y aviso firmado         | Juan crea/configura la aplicación; Vanina autoriza su cuenta al final                      |
| PayPal         | Cifrado del servidor, formulario privado, orden en USD y comprobación antes de confirmar el turno  | Acceso autorizado a su cuenta Business; Client ID, Secret y Merchant ID del mismo ambiente |
| Prex Argentina | Datos del destinatario, importe ARS y confirmación manual del ingreso                              | Nombre del titular y número de cuenta; luego habilitar y comprobar los datos               |
| MiCorreo       | Origen 5881, cálculo por destino/peso/medidas, validación de credenciales y almacenamiento cifrado | Alta de API por Correo y credenciales de la cuenta de Vanina                               |

Preparado no significa conectado ni probado contra una cuenta real. No activar
pagos reales antes de completar el ensayo del proveedor. `MP_LIVE_MODE` sigue
desactivado durante esta preparación. No se envían mensajes ni solicitudes
automáticamente desde esta guía.

## 1. Mercado Pago: Juan prepara; Vanina autoriza

1. Entrar con la **cuenta de desarrollador de Juan** en
   [Tus integraciones](https://www.mercadopago.com.ar/developers/panel/app).
   Si ya existe una aplicación de Nutriapp, revisar su titularidad antes de crear otra.
   Si pertenece a Vanina, puede compartir sus credenciales con la cuenta de Juan
   usando la función oficial de Mercado Pago.
2. Crear la aplicación «Nutriapp Vanina Alaniz», desarrollo propio, Checkout Pro,
   sitio `https://vaninaalaniz.vercel.app`. Completar los datos y verificaciones
   que pida Mercado Pago.
3. Configurar la URL de redirección exacta:
   `https://vaninaalaniz.vercel.app/api/payments/mercadopago/callback`.
   Activar PKCE y los permisos de lectura, escritura y acceso offline.
4. Configurar Webhooks, evento **Pagos / payment**, URL:
   `https://vaninaalaniz.vercel.app/api/webhooks/mercadopago`.
   El servidor especifica `/api/webhooks/mercadopago/consultations` para consultas.
5. Cargar de forma privada `MP_CLIENT_ID`, `MP_CLIENT_SECRET` y
   `MP_WEBHOOK_SECRET` emitidos por Mercado Pago. No inventar la firma secreta:
   debe coincidir con la de la aplicación. No reemplazar la clave de cifrado
   existente ni cargar el Access Token personal de Juan.
6. Ensayar en un entorno aislado, con cuentas de prueba y la configuración de
   pruebas del proveedor. Revisar rechazo, aprobación, importe, receptor,
   notificación repetida y retorno. No conectar vendedores de prueba a la
   base de producción.
7. Para producción, configurar el ambiente real, desplegar y comprobar la
   preparación. La configuración actual exige `CORREO_ENV=production` cuando
   `MP_LIVE_MODE=true`; esto no inventa credenciales ni habilita cotizaciones
   si la cuenta de Correo sigue desconectada.
8. **Único paso de autorización de Vanina:** en su panel privado presionar
   «Conectar Mercado Pago», ingresar a su cuenta argentina y aceptar el acceso.
   Verificar la cuenta receptora y el ambiente. El dinero se cobra usando la
   autorización de Vanina, no el token propio de la aplicación de Juan.

Fuentes: [credenciales y acceso del desarrollador](https://www.mercadopago.com.ar/developers/es/docs/your-integrations/credentials),
[OAuth](https://www.mercadopago.com.ar/developers/es/docs/security/oauth/creation),
[datos de aplicación](https://www.mercadopago.com.ar/developers/es/docs/your-integrations/application-details),
[webhooks](https://www.mercadopago.com.ar/developers/es/docs/your-integrations/notifications/webhooks).

## 2. PayPal: sesión asistida y configuración única

La integración REST en producción requiere cuenta Business. Vanina completa sus
propias verificaciones e inicia sesión; Juan puede acompañar la preparación.
Una cuenta Business puede invitar usuarios con permisos específicos. No asumir
que cualquier usuario secundario puede gestionar aplicaciones: comprobar el
acceso efectivo antes de proceder. Si no lo permite, la titular crea la aplicación
en una sesión asistida.

1. En [Apps & Credentials](https://developer.paypal.com/dashboard/applications/live),
   crear/abrir una app de la **cuenta Business de Vanina**.
2. Copiar Client ID y Secret del mismo ambiente. Obtener Merchant ID desde
   Configuración de la cuenta → Información de la empresa.
3. En Pagos → Preparación técnica de PayPal, cargar los tres datos y el ambiente.
   Las claves se guardan cifradas en Supabase; el formulario no escribe el `.env`.
4. Ensayar Sandbox en un entorno aislado, con vendedor Business de prueba y
   comprador Personal de prueba diferentes. No reemplazar la cuenta real por la
   ficticia en producción.
5. Conectar la app Live cuando corresponda y comprobar el primer cobro legítimo:
   receptor, importe USD y estado. Validar credenciales no prueba por sí solo la
   captura de un pago. Los precios se editan en Turnos → Servicios y packs.

Fuentes: [requisitos](https://developer.paypal.com/api/get-started/),
[usuarios delegados](https://www.paypal.com/ar/cshelp/article/help274),
[Merchant ID](https://www.paypal.com/ar/cshelp/article/help538).

## 3. Prex: no necesita una conexión API

Pedir solamente nombre completo del titular y número de cuenta Prex Argentina.
No pedir contraseña, PIN ni datos de tarjeta. Cargar los campos en Pagos, revisar
contra la información de la app y recién entonces habilitar la opción.

Para pacientes detectados en Uruguay, el precio UYU es una referencia; la
transferencia debe entregar el importe ARS indicado en la cuenta argentina.
Prex informa su tipo de cambio y cargos antes de transferir. No prometer que la
referencia UYU sea el débito exacto. Los servicios deben tener precio ARS y UYU.

Vanina comprueba el movimiento recibido en su app y confirma la recepción desde
el panel. La implementación no consulta movimientos Prex ni acredita pagos por
una captura del paciente.

Fuente: [moneda de recepción](https://www.prexcard.com.ar/centro-de-ayuda/ingresos-y-retiros/ingresar-dinero/ingresar-dinero-desde-otras-cuentas-prex/en-que-moneda-recibo-el-dinero-si-me-transfieren-desde-otra-cuenta-prex).

## 4. Correo: solicitud técnica preparada, no enviada

Abrir el [formulario oficial](https://www.correoargentino.com.ar/MiCorreo/public/contact)
como contacto técnico, completar datos reales y usar este borrador donde el
formulario permita una descripción, o cuando responda el ejecutivo:

> Hola, soy Juan, desarrollador de la tienda de Vanina Alaniz:
> https://vaninaalaniz.vercel.app. Necesitamos integrar la API MiCorreo únicamente
> para consultar tarifas de entregas a domicilio desde el código postal 5881,
> según destino, peso y medidas. Vanina gestionará los despachos manualmente;
> no necesitamos generar etiquetas ni pagar envíos desde la web.
> Solicito los requisitos de alta, credenciales de prueba y producción, y cómo
> asociar el customerId de su cuenta. Puedo ser el contacto técnico. Por favor,
> indiquen qué confirmación debe realizar la titular.

Cuando entreguen los datos, en Pedidos y envíos → Correo Argentino ingresar usuario
API, contraseña API, customerId y ambiente. El usuario/contraseña API no son
necesariamente los de acceso a MiCorreo. «Verificar y conectar» consulta una
tarifa de ejemplo; no genera etiquetas, compra envíos ni registra despachos.

Antes de habilitar la tienda, contrastar tarifas de distintos destinos y pesos
con MiCorreo y revisar las medidas de los productos. La habilitación y cualquier
confirmación de titularidad dependen de Correo.

Fuente: [FAQ oficial de integración](https://www.correoargentino.com.ar/MiCorreo/public/faqs).

## Configuración y comprobación técnica

- El `.env` local está en `/home/acer/projects/nutriapp/.env` dentro de WSL en la PC.
  No usar el `.env` de Vesper.
- Las variables del sitio publicado están en el proyecto Vercel **nutriapp**,
  equipo **horpassoftjuancho-4825**, ambiente Production. Cambiar el `.env` local
  no actualiza Vercel. Un cambio en Vercel requiere un nuevo despliegue para
  llegar al runtime.
- `PAYMENT_ENCRYPTION_KEY` está preparada en local y Vercel como secreto.
  No rotarla sin migrar las credenciales cifradas. La clave de Correo existente
  se conserva.
- Credenciales ingresadas en el panel: Supabase, cifradas. Prex guarda datos del
  destinatario, no una contraseña.
- `npm run integrations:check` inspecciona configuración local y presencia de
  registros en Supabase. Solo emite indicadores; no imprime claves, datos de
  pacientes ni números de cuenta. No migra, no escribe y no llama a los
  proveedores. No certifica que las credenciales estén vigentes.
- Los ensayos automatizados usan proveedores simulados y bases aisladas.
  Esos resultados no sustituyen Sandbox ni una prueba real de cotización.
- SMTP se configuró el 21/10/2026 con remitente `nutriappmanager@gmail.com`
  en local y Vercel Production; Gmail aceptó la autenticación TLS desde la PC.
  El correo autorizado del panel sigue siendo `nutrivaninaalaniz@gmail.com`.
  No se enviaron códigos durante las pruebas; falta confirmar la entrega
  efectiva cuando Vanina lo solicite desde el sitio publicado.
