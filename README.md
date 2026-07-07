# TacoOS

Sistema POS offline-first para taquerias y restaurantes de comida rapida.

## Arranque local

1. Instala dependencias:

```bash
npm install
```

2. Ajusta `.env` si tu PostgreSQL local no usa los defaults.

3. Crea la base y aplica el esquema real:

```bash
npm run db:setup
npm run db:migrate
```

4. Levanta API y web:

```bash
npm run dev:api
npm run dev:web
```

Web: `http://localhost:3000`
API: `http://localhost:4000`
OpenAPI: `http://localhost:4000/docs`

## Reglas del proyecto

- No hay datos demo ni seeds.
- La primera pantalla es operacion POS, setup o login.
- Todo dato operativo pertenece a `organization_id` y `branch_id`.
- Toda entidad sincronizable incluye `id`, `created_at`, `updated_at`, `sync_status`, `synced_at` y `device_id`.
- La base local PostgreSQL es la fuente de verdad cuando no hay internet.
