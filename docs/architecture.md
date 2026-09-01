# Arquitectura de GanadoIA

## Enfoque

GanadoIA usa un monorepo y una arquitectura modular por dominio. La meta es que cada equipo pueda modificar una capacidad sin acoplarla a las demás y que la estructura siga siendo comprensible para estudiantes.

Las aplicaciones web y Android son clientes independientes de una misma API. No comparten componentes visuales porque React DOM y React Native tienen primitivas distintas, pero sí siguen los mismos contratos HTTP y conceptos del dominio. Si se confirma una aplicación de escritorio, se añadirá como otro workspace consumidor de la API sin modificar el backend.

## Backend

El flujo previsto es `route → controller → service → repository`:

- **Route:** URL, middleware y contrato HTTP.
- **Controller:** traduce HTTP a una llamada de aplicación.
- **Service:** coordina el caso de uso y sus reglas.
- **Repository:** define el acceso a persistencia sin filtrar detalles de MySQL.

Los módulos iniciales son autenticación, usuarios, ranchos, ganado, veterinaria, colaboradores, suscripciones, invitaciones, reportes, archivos e IA. El módulo `ai` es únicamente una frontera reservada; no contiene IA todavía.

## Frontend

Las páginas se agrupan por capacidad y los elementos reutilizables por responsabilidad. `services/api` encapsula HTTP, mientras `geolocation` y `synchronization` son puntos de extensión. La futura sincronización deberá usar una cola local e identificadores idempotentes para evitar duplicados.

## Aplicación móvil

`mobile/` usa React Native con Expo. Las pantallas se agrupan por capacidad, `navigation/` queda preparada para el flujo de navegación y `storage/` junto con `services/synchronization/` delimitan el futuro soporte offline. La implementación offline se añadirá cuando se definan las operaciones que deben funcionar sin conexión.

## Decisiones

- La aplicación puede arrancar sin MySQL disponible. La conexión se realiza al ejecutar operaciones de repositorio.
- Roles y permisos se modelarán como datos, no como condicionales rígidos, para permitir nuevos roles.
- Suscripciones aplicarán límites mediante políticas configurables, no mediante valores repartidos en el código.
- Fotos, correo, pagos e IA se integrarán detrás de interfaces (adaptadores).
- Las capturas de Figma serán la fuente visual; esta base no anticipa un diseño final.
