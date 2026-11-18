# Arquitectura MVC de GanadoIA

## Patrón adoptado

GanadoIA usa MVC en el backend y en la aplicación web. La lógica de negocio no vive en las vistas ni en las rutas. React continúa siendo la tecnología de interfaz y Express la API HTTP.

El recorrido de una operación es:

`Vista → Controlador → Ruta API → Controlador backend → Servicio → Modelo → MySQL`

La respuesta vuelve mediante una vista JSON y actualiza la vista React.

## Backend

```text
backend/src/
├── app.ts           # Crea Express, monta el webhook de Stripe (cuerpo crudo) y el router /api
├── server.ts        # Punto de entrada: arranca el servidor y las tareas periódicas
├── config/          # Configuración de entorno y MySQL
├── controllers/     # Entrada HTTP y coordinación de respuestas (auth, billing, chat, health…)
├── middleware/      # Autenticación, suscripción activa, async/idempotencia y errores
├── models/          # Entidades, tipos y persistencia MySQL (incluye billing y límites de plan)
├── routes/          # index.ts es el punto central; cada archivo solo asocia rutas y middleware
├── services/        # Casos de uso y reglas de negocio (incluye facturación y purga)
├── validators/      # Esquemas zod de entrada por recurso
└── views/           # Representación HTTP: JSON y la página HTML de retorno de Stripe
```

- **Modelo:** representa los datos y concentra el acceso a Aiven/MySQL.
- **Vista:** construye la representación JSON (o HTML de retorno de pago) que recibe el cliente.
- **Controlador:** transforma la petición HTTP, valida con `validators/`, invoca el caso de uso y selecciona la vista.
- **Servicio:** mantiene reglas como registro, primer acceso, códigos, contraseñas, facturación y acceso por suscripción fuera del controlador.
- **Rutas:** `routes/index.ts` monta cada router bajo `/api`; los archivos de rutas no contienen handlers en línea.

Deuda conocida: varios servicios (`role-actions`, `collaborator`, `feeding-consumption`, `ranch-chat`, `idempotency`, `notification`, `phone-validation`, `animal-validation`, `subscription-purge`) todavía ejecutan SQL directamente. Al modificarlos, mover esas consultas a un archivo de `models/`.

## Frontend web

```text
frontend/src/
├── controllers/     # Acciones de autenticación y comunicación con la API
├── infrastructure/  # Cliente HTTP y detalles externos
├── models/          # Tipos, contratos y reglas puras del estado de la aplicación
├── hooks/, utils/   # Utilidades de presentación sin acceso a la API
├── App.tsx          # Punto central de rutas (react-router-dom)
└── views/           # Páginas y componentes React
    ├── components/  # Componentes reutilizables (PlanCard, FeedbackToast, chat…)
    ├── admin/  auth/  commerce/  home/  onboarding/  owner/  support/
```

- **Modelo:** contratos del usuario y de los formularios.
- **Vista:** componentes React responsables únicamente de presentar y capturar datos.
- **Controlador:** ejecuta las acciones solicitadas por la vista y comunica con la API.

## Aplicación móvil

`mobile/` conserva las convenciones de Expo/React Native en lugar de carpetas MVC literales, porque así lo esperan sus herramientas:

- **Vista:** `screens/` y `components/`.
- **Controlador / acceso a la API:** `services/*/*.api.ts` y los `context/` que coordinan datos de pantalla.
- **Modelo:** `types/`, `storage/` y `services/offline/` (base local y sincronización).
- **Rutas:** `navigation/` (React Navigation).

Consume la misma API que la web sin compartir componentes visuales, porque React Native usa primitivas diferentes.

## Reglas de dependencia

1. Las vistas no acceden directamente a MySQL.
2. Las rutas no contienen reglas de negocio.
3. Los controladores no escriben consultas SQL.
4. Los modelos no conocen React ni Express.
5. Los servicios coordinan reglas y adaptadores, pero no presentan interfaz.
6. Contraseñas, certificados y credenciales permanecen en `.env` y nunca se versionan.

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
