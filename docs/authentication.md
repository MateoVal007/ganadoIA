# Autenticación

## Flujos disponibles

- `POST /api/auth/register`
- `POST /api/auth/verify-email`
- `POST /api/auth/verify-email/resend`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `POST /api/auth/password/forgot`
- `POST /api/auth/password/verify`
- `POST /api/auth/password/reset`
- `POST /api/auth/password/change` (Bearer token)
- `POST /api/auth/identity/request` (Bearer token)
- `POST /api/auth/identity/verify` (Bearer token)

Las contraseñas y códigos se guardan con bcrypt. Los códigos duran diez minutos por defecto, tienen un máximo de cinco intentos y quedan invalidados al utilizarse o solicitar uno nuevo.

En desarrollo, si SMTP no está configurado, las respuestas incluyen `debugCode` para probar la UI. En producción se requiere SMTP y el código nunca se incluye en la respuesta.

## Aiven

Configura `DB_SSL=true`. Para validar correctamente el certificado del servidor, descarga el certificado CA desde Aiven, guárdalo fuera de Git y define `DB_SSL_CA_PATH`. Solo para desarrollo local puede usarse `DB_SSL_REJECT_UNAUTHORIZED=false`.

La base se inicializa con:

```bash
DATABASE_SCHEMA_PATH=/ruta/al/esquema.sql npm run db:import
npm run db:migrate
```

`db:import` adapta el volcado para cargarlo en `DB_NAME` sin crear otra base, modificar GTID ni usar bloqueos de tablas. No debe ejecutarse sobre una base con información que se quiera conservar, porque el volcado contiene instrucciones `DROP TABLE`.
