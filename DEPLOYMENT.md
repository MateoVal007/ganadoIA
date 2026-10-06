# Despliegue gratuito de GanadoIA

La arquitectura preparada usa servicios que conservan las tecnologías actuales del proyecto:

- **Frontend y API:** Render mediante `render.yaml`.
- **Base de datos MySQL:** Aiven for MySQL Free.
- **APK Android:** Expo EAS Build y un release de GitHub llamado `ganadoia.apk`.

## 1. Base de datos

1. Crear una cuenta en Aiven y un servicio **MySQL Free**.
2. Crear la base de datos `ganado_ia`.
3. Importar en Aiven una copia de la base local. No subir el volcado SQL al repositorio porque contiene cuentas y datos privados.
4. Guardar los valores entregados por Aiven: host, puerto, nombre, usuario y contraseña.

## 2. Web y API

1. En Render, elegir **New > Blueprint** y conectar este repositorio.
2. Render detectará `render.yaml` y creará `ganadoia-web` y `ganadoia-api`.
3. Completar las variables marcadas como `sync: false`, especialmente las cinco `DB_*`.
4. Configurar `BREVO_API_KEY` y un `SMTP_FROM` verificado en Brevo. También configurar Gemini y Stripe si se usarán esos flujos.
5. Confirmar que `https://ganadoia-api.onrender.com/api/health` responda con `status: ok`.

Render Free suspende la API después de un periodo sin tráfico; la primera solicitud puede tardar aproximadamente un minuto. Como Render Free bloquea los puertos SMTP habituales, el backend usa la API HTTP de Brevo cuando existe `BREVO_API_KEY` y conserva SMTP como alternativa para otros entornos.

## 3. APK Android

La opción principal no requiere una cuenta de Expo. En GitHub, abrir **Actions > Publicar APK Android > Run workflow**. El workflow `.github/workflows/android-apk.yml` compila el APK, crea un release y publica el archivo con el nombre estable `ganadoia.apk`.

Como alternativa, también queda disponible Expo EAS desde la raíz del repositorio:

```powershell
npx eas-cli login
npx eas-cli build --platform android --profile production
```

Descargar el APK generado y publicarlo en un release de GitHub con el nombre exacto `ganadoia.apk`. La landing ya apunta a la URL estable del último release:

```text
https://github.com/CB-PROYECTO-SISTEMAS-2026/PR3A-Sistema-de-Registro-de-Ganado-GSILVA/releases/latest/download/ganadoia.apk
```

## 4. Verificación mínima

- Landing, planes, registro y login cargan mediante HTTPS.
- La API responde en `/api/health`.
- Registro, confirmación de correo y recuperación de contraseña entregan mensajes reales.
- Inicio de sesión funciona desde web y APK.
- El APK instala, consulta datos, trabaja sin conexión y sincroniza al recuperar internet.
- La descarga del APK desde la landing responde con un archivo instalable.
