# TacoOS Product Spec

## Producto

TacoOS es un sistema operativo POS para taquerias: pedidos, mesas, cocina, caja, pagos, inventario, empleados y analitica.

## Usuarios

Owner, Admin, Manager, Cashier, Waiter, Kitchen, Inventory y Viewer.

## Flujos core

- Mesero crea pedido para mesa, llevar o delivery interno.
- Cocina recibe el pedido en tiempo real y cambia estado.
- Caja recibe pedidos listos, cobra pagos simples o divididos.
- Inventario descuenta por movimientos derivados de recetas.
- Owner ve ventas, tiempos de cocina, mesas, productos e inventario.

## No negociables

- Offline-first.
- PostgreSQL local y PostgreSQL cloud.
- Backend valida permisos; el frontend nunca decide seguridad.
- Auditoria inmutable.
- Sin polling para tiempo real.
- Sin datos simulados en runtime.
