# TacoOS API

Base path: `/api/v1`

## Publico

- `GET /health`
- `GET /setup/status`
- `POST /auth/bootstrap`
- `POST /auth/login`

## Protegido

- `GET /me`
- `GET /dashboard`
- `GET|POST /organizations`
- `GET|POST /branches`
- `GET|POST /tables`
- `GET|POST /products`
- `GET|POST /orders`
- `PATCH /orders/:id/status`
- `GET|POST /payments`
- `GET|POST /cash-register/sessions`
- `GET|POST /inventory/items`
- `GET|POST /inventory/movements`
- `GET /sync/outbox`

OpenAPI se publica en `/docs`.
