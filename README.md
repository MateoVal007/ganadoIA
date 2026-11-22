# GanadoIA

Plataforma web y móvil para la gestión de ganado bovino, ranchos, colaboradores y actividad veterinaria. La API da servicio a ambos clientes y la aplicación móvil permite registrar operaciones de campo sin conexión.

## Tecnologías

- Frontend: React, TypeScript, Vite, React Router, Axios y Lucide React.
- Aplicación Android: React Native, Expo y TypeScript.
- Backend: Node.js, Express, TypeScript, MySQL2, Zod, JWT y bcrypt.
- Calidad: ESLint, Prettier y TypeScript en modo estricto.
- Organización: monorepo con npm workspaces.

## Arquitectura

```text
GanadoIA/
├── frontend/          Aplicación web React
├── mobile/            Aplicación Android React Native + Expo
├── backend/           API REST modular
├── database/          Migraciones, seeds y scripts SQL
├── docs/              Decisiones de arquitectura y colaboración
├── .env.example       Variables de entorno documentadas
└── package.json       Scripts y workspaces del monorepo
```

La API, la web y la aplicación móvil siguen MVC. Los modelos organizan los datos y las reglas del dominio, las vistas presentan la información y los controladores coordinan las acciones. Ejecuta `npm run validar:mvc` desde la raíz para comprobar las dependencias entre capas. [Guía de arquitectura y ejemplo de pesajes](docs/architecture.md).

Los flujos y endpoints de seguridad están documentados en [docs/authentication.md](docs/authentication.md).

## Requisitos

- Node.js 22 LTS o superior
- npm 10 o superior
- Expo Go en un dispositivo Android o un emulador Android configurado
- MySQL 8 para la persistencia de la API

## Instalación

```bash
cp .env.example .env
npm install
npm run dev
```

`npm run dev` inicia la web y el backend en paralelo. La aplicación móvil se inicia en otra terminal para poder controlar Expo y elegir el dispositivo:

```bash
npm run dev:frontend
npm run dev:backend
npm run dev:mobile
# o abre Android directamente
npm run android
```

- Frontend: `http://localhost:5173`
- API: `http://localhost:3000`
- Salud de la API: `http://localhost:3000/api/health`

En un teléfono físico, cambia `EXPO_PUBLIC_API_URL` por la IP local de la computadora; `localhost` dentro de Android no representa la computadora donde corre el backend.

## Variables de entorno

Copia `.env.example` como `.env` y modifica los valores locales. Nunca subas `.env`, contraseñas, tokens ni claves reales. La API puede iniciar sin una conexión activa a MySQL; la conexión se utilizará cuando los repositorios la necesiten.

## Comandos

```bash
npm run dev       # frontend y backend
npm run dev:mobile # servidor de desarrollo Expo
npm run android   # abre la aplicación en Android
npm run build     # compila ambos workspaces
npm run lint      # analiza ambos workspaces
npm run format    # aplica Prettier
```

## Trabajo en equipo

La rama de integración inicial es `master`; `main` se mantiene intacta por decisión del equipo. Cada integrante debe trabajar en su propia rama y abrir un Pull Request hacia la rama de integración acordada.

```text
master
├── rama-integrante-1
├── rama-integrante-2
├── rama-integrante-3
└── rama-integrante-4
```

Antes de un Pull Request:

1. Actualiza tu rama desde `master`.
2. Ejecuta `npm run lint` y `npm run build`.
3. No incluyas secretos ni archivos generados.
4. Describe claramente el alcance y las pruebas realizadas.
