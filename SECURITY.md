# TacoOS Security

## Principios

- Autenticacion por sesiones opacas almacenadas como hash.
- Passwords con `scrypt` y salt unico por usuario.
- RBAC en backend por endpoint.
- Rate limiting global.
- Validacion Zod en entradas.
- Auditoria append-only para acciones sensibles.
- Tokens de sesion nunca se guardan en claro en base.

## Permisos iniciales

- Owner/Admin: acceso completo.
- Manager: operacion, reportes e inventario.
- Cashier: caja, pagos y lectura de pedidos.
- Waiter: mesas y pedidos.
- Kitchen: lectura y estados de cocina.
- Inventory: inventario, compras y recetas.
- Viewer: solo lectura.

## Riesgos pendientes

- TLS en red local antes de produccion.
- Gestion de refresh token por dispositivo.
- Hardening de headers HTTP.
- Backups cifrados.
