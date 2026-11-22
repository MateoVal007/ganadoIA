# Arquitectura MVC de GanadoIA

La API Express, la web React y el móvil Expo organizan sus responsabilidades según Modelo–Vista–Controlador. La API es la autoridad sobre permisos, reglas de negocio y persistencia. Los clientes capturan los datos, avisan de errores y presentan el resultado.

## Dónde hacer un cambio

| Responsabilidad | API · backend/src | Web · frontend/src | Móvil · mobile/src |
| --- | --- | --- | --- |
| Modelo | `models/` agrupa lecturas, escrituras transaccionales y reglas del dominio por recurso. | `models/` guarda contratos, preferencias y cálculos como filtros de ganado y consumo por corral. | `models/` y `types/` definen contratos y preferencias. `storage/` conserva la sesión y `services/offline/` mantiene la copia SQLite y la cola. |
| Vista | `views/` representa la respuesta JSON o la página HTML de retorno de pago. | `views/` contiene páginas, formularios y secciones del panel del propietario. | `screens/` y `components/` presentan pantallas y controles de React Native. |
| Controlador | `controllers/` recibe la petición, valida sus parámetros y entrega el resultado a la vista. | `controllers/` expone acciones por dominio y coordina cargas como `useOwnerDashboard`. | `controllers/` expone las acciones para cada dominio. Los contextos coordinan la sesión y el rancho activo. |

Las rutas Express seleccionan controladores y middleware. Un controlador puede invocar directamente un modelo para una operación del dominio. Cuando un caso de uso coordina varios modelos, correo o Stripe, lo hace un servicio en `backend/src/services/`. Por ejemplo, el servicio de colaboradores guarda la membresía mediante el modelo y luego envía la invitación.

Los clientes usan `frontend/src/infrastructure/api/` y `mobile/src/services/api/` para el transporte. Los contratos de entrada que ambos reutilizan están en `backend/src/validators/`. El catálogo de ubicaciones y la lectura de Excel están en `shared/`.

## Ejemplo de un pesaje

1. `mobile/src/screens/cattle/WeightsScreen.tsx` presenta el formulario. `mobile/src/controllers/useWeightHistory.ts` coordina sus acciones y llama a `weights.controller.ts`.
2. El cliente móvil envía el cambio o lo deja en la cola si trabaja sin conexión. Al llegar a la API se aplica la misma validación del servidor.
3. `backend/src/routes/owner-dashboard.routes.ts` dirige la petición al controlador del panel. `backend/src/models/veterinary.model.ts` comprueba el acceso y registra el cambio junto con las reglas de `animal-validation.model.ts`.
4. `backend/src/views/json.view.ts` devuelve el resultado. En la web, la pantalla equivalente es `frontend/src/views/owner/WeightsSection.tsx`.

## Cómo verificar las capas

Desde la raíz, `npm run validar:mvc` comprueba las dependencias de las tres aplicaciones. Se ejecuta también con `npm run lint`. Detecta, entre otros casos, una vista que usa directamente el cliente HTTP, un controlador que importa MySQL o un modelo que depende de una vista. `npm run test:seguridad` comprueba reglas de negocio, permisos, movimientos y sincronización. `npm run build` verifica tipos y compilación.

## Seguridad y carga

- **Límite de peticiones** (`middleware/rate-limit.ts`, en memoria): 600/min por IP en toda la API; login y códigos, 10 intentos cada 15 min por IP y correo; envío de correos, 5 cada 15 min; preguntas a la IA, 15/min por usuario. Responde `429` con `code: RATE_LIMITED`. Es por instancia: si se escala a varias, cada una aplica su límite.
- **Cabeceras de seguridad** (`middleware/security-headers.ts`): `nosniff`, `X-Frame-Options`, CSP restrictiva y HSTS en producción.
- **Sesiones:** JWT firmado solo con HS256; en producción la API no arranca si `JWT_SECRET` es el valor de ejemplo.
- **Contraseñas temporales** aleatorias; imágenes solo como mapa de bits (sin SVG).
- **Resistencia:** pool MySQL configurable (`DB_POOL_LIMIT`) con keep-alive y cierre de ociosas, tiempos máximos en correo y servicios externos, `trust proxy` para Render y cierre ordenado con `SIGTERM` en cada despliegue.
- **Web:** los paneles pesados se cargan por ruta (`React.lazy`), reduciendo el bundle inicial.
- **TLS con MySQL verificado:** `database/certs/aiven-ca.pem` (CA pública del proyecto de Aiven) con `DB_SSL_REJECT_UNAUTHORIZED=true`.
- **Sesiones:** al cambiar la contraseña se cierran las sesiones de otros dispositivos (la actual sigue abierta); al recuperarla por correo se cierran todas (migración `030`).
- **Conexiones cortadas:** las lecturas (`SELECT`) se reintentan una vez con otra conexión; las escrituras no, para no duplicarlas.
- **Sesiones (2):** "Cerrar sesión" anula el token en el servidor (migración `031`, tabla `revoked_sessions` con la huella SHA-256); las sesiones de cuentas desactivadas o eliminadas dejan de valer; el login tarda lo mismo exista o no el correo.
- **Panel admin:** `/api/admin` exige rol de administrador de plataforma a nivel de ruta (`middleware/require-platform-admin.ts`), además de la comprobación en cada operación del modelo, con límite propio de 120 peticiones por minuto.
- **XSS:** la web compilada incluye una política CSP (`frontend/vite.config.ts`) que solo permite scripts propios y de Stripe. No hay claves secretas en el navegador: Gemini, Stripe (secreta), Brevo y MySQL viven solo en la API.
- **Pendiente:** reemplazar `xlsx`, que no tiene versión corregida en npm.
