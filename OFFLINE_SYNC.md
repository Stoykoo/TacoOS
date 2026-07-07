# TacoOS Offline Sync

## Modelo

El Local Edge Server siempre acepta operaciones locales. Cada escritura crea un evento en `sync_outbox`.

## Estados

- `pending`: creado localmente y no enviado.
- `synced`: confirmado por cloud.
- `conflict`: requiere resolucion.

## Reglas de conflicto

- Ventas y pagos: gana operacion local.
- Configuracion: puede ganar cloud si el cambio remoto es mas reciente y autorizado.
- Inventario: se resuelve por movimientos; nunca se sobrescribe stock directo.

## Transporte

La primera version deja cola persistida y endpoints internos. El worker cloud puede agregarse sin cambiar el modelo de datos.
