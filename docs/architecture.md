# Arquitectura MVC de GanadoIA

## Patrón adoptado

GanadoIA usa MVC en el backend y en la aplicación web. La lógica de negocio no vive en las vistas ni en las rutas. React continúa siendo la tecnología de interfaz y Express la API HTTP.

El recorrido de una operación es:

`Vista → Controlador → Ruta API → Controlador backend → Servicio → Modelo → MySQL`

La respuesta vuelve mediante una vista JSON y actualiza la vista React.

## Backend

```text
backend/src/
├── config/          # Configuración de entorno y MySQL
├── controllers/     # Entrada HTTP y coordinación de respuestas
├── middleware/      # Autenticación y tratamiento de errores
├── models/          # Entidades, tipos y persistencia MySQL
├── routes/          # Endpoints y middleware de cada endpoint
├── services/        # Casos de uso y reglas de negocio
├── validators/      # Contratos y validaciones de entrada
└── views/           # Representación HTTP/JSON
```

- **Modelo:** representa los datos y concentra el acceso a Aiven/MySQL.
- **Vista:** construye la representación JSON que recibe el cliente.
- **Controlador:** transforma la petición HTTP, invoca el caso de uso y selecciona la vista.
- **Servicio:** mantiene reglas como registro, primer acceso, códigos y contraseñas fuera del controlador.

## Frontend web

```text
frontend/src/
├── controllers/     # Acciones de autenticación y comunicación con la API
├── infrastructure/  # Cliente HTTP y detalles externos
├── models/          # Tipos y contratos del estado de la aplicación
└── views/            # Páginas y componentes React
    ├── auth/
    └── home/
```

- **Modelo:** contratos del usuario y de los formularios.
- **Vista:** componentes React responsables únicamente de presentar y capturar datos.
- **Controlador:** ejecuta las acciones solicitadas por la vista y comunica con la API.

## Aplicación móvil

`mobile/` conserva pantallas, navegación y servicios separados. Consumirá los mismos controladores HTTP y modelos conceptuales de la web sin compartir componentes visuales, porque React Native utiliza primitivas diferentes.

## Reglas de dependencia

1. Las vistas no acceden directamente a MySQL.
2. Las rutas no contienen reglas de negocio.
3. Los controladores no escriben consultas SQL.
4. Los modelos no conocen React ni Express.
5. Los servicios coordinan reglas y adaptadores, pero no presentan interfaz.
6. Contraseñas, certificados y credenciales permanecen en `.env` y nunca se versionan.
