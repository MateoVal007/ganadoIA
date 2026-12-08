# Reejecución de CFG-03, CFG-04, CFG-08, CFG-11, COL-04 y AUT-14

El asistente web tiene seis pasos. Primero confirma nombre, apellido y teléfono de la cuenta actual. Correo y país son de solo lectura. El perfil se guarda en la misma transacción que el rancho, sin crear otra cuenta. Los clientes anteriores pueden omitir `profile` y conservar sus datos de registro.

La importación inicial usa el mismo lector seguro de Excel que Ganado. El lote se valida completo, incluidos duplicados contra el borrador y capacidad de las zonas. Solo se incorpora cuando todas las filas son válidas. El resumen incluye superficie, producción y datos personales, antes de guardar.

## Verificación local

```powershell
npm run test:qa-regresion
npm run test:seguridad
npm run build --workspace frontend
npm run build --workspace backend
npm run lint
```

## Precondición de AUT-14

El operador puede reducir la duración de sesiones de cuentas específicas mediante variables del servidor:

```text
JWT_SHORT_SESSION_USER_IDS=<ID de una cuenta QA>
JWT_SHORT_SESSION_SECONDS=120
```

La lista acepta IDs separados por comas. Por defecto está vacía y no cambia ninguna sesión. El límite admite entre 30 y 900 segundos, nunca extiende `JWT_EXPIRES_IN` y solo afecta tokens emitidos después de aplicar la configuración. El cliente no decide el TTL.

Para la prueba: iniciar sesión normalmente con la cuenta QA, guardar evidencia de acceso, esperar el vencimiento real y solicitar una página protegida. La API debe responder 401 con `SESSION_INVALID`; la web debe volver a login y mostrar el aviso. Iniciar sesión de nuevo debe recuperar el acceso. No borrar almacenamiento, no cerrar sesión ni revocar el token para simular expiración. Al terminar, vaciar `JWT_SHORT_SESSION_USER_IDS` y desplegar de nuevo.

## Evidencias en Render

- CFG-03: datos válidos, avance, retorno con los mismos valores, resumen y persistencia del perfil al finalizar.
- CFG-04: tres variantes independientes, vaciando solo nombre, solo apellido y solo teléfono. Capturar cada mensaje y permanencia en el paso.
- CFG-08: archivo de dos animales, importación, revisión de filas, paso siguiente y persistencia tras finalizar. Adjuntar también el Excel utilizado.
- CFG-11: superficie 100, regreso y cambio a 120, resumen actualizado y rancho guardado con 120 ha.
- COL-04: correo válido, rol sin seleccionar, intento de envío y validación; comprobar que no se creó una invitación.
- AUT-14: acceso inicial, vencimiento real, rechazo y reingreso.

Los tests locales son controles de regresión del código; no sustituyen la ejecución manual ni las capturas de Render. Conservar los resultados originales en el historial de Testiny y actualizar solo después de verificar la nueva versión.
