# TacoOS

Sistema POS offline-first para taquerias y restaurantes de comida rapida.

## Requisitos

- Node.js 22 o superior.
- npm 10 o superior.
- PostgreSQL local corriendo.
- Git.

## Instalacion en laptop

1. Clona el repo y entra a la carpeta:

```bash
git clone git@github.com:Stoykoo/TacoOS.git
cd TacoOS
```

2. Instala dependencias:

```bash
npm install
```

3. Crea tu archivo `.env` desde el ejemplo:

```bash
cp .env.example .env
```

En Windows PowerShell tambien puedes usar:

```powershell
Copy-Item .env.example .env
```

4. Ajusta `.env` si tu PostgreSQL local no usa los defaults:

```env
DATABASE_URL=postgres://postgres:YOUR_PASSWORD@localhost:5432/tacoos
API_HOST=0.0.0.0
API_PORT=4000
WEB_ORIGIN=http://localhost:3000
VITE_API_URL=http://localhost:4000
SESSION_TTL_DAYS=30
```

5. Crea la base y aplica el esquema real:

```bash
npm run db:setup
npm run db:migrate
```

6. Levanta API y web en terminales separadas:

```bash
npm run dev:api
```

```bash
npm run dev:web
```

Web: `http://localhost:3000`
API: `http://localhost:4000`
OpenAPI: `http://localhost:4000/docs`

## Primer arranque

1. Abre `http://localhost:3000`.
2. Si la base esta vacia, TacoOS muestra la pantalla de configuracion inicial.
3. Crea la organizacion, sucursal y usuario owner.
4. Despues entra con el email y contrasena creados.

## Modo demo

La app web tiene un demo local con datos en memoria para revisar la interfaz si la API no esta disponible o si eliges "Ver demo con datos". Ese demo no escribe datos reales en PostgreSQL.

## Scripts utiles

```bash
npm run dev:api       # API Fastify en http://localhost:4000
npm run dev:web       # Web Vite en http://localhost:3000
npm run build         # Typecheck/build de todos los workspaces
npm run test          # Tests disponibles
npm run db:setup      # Crea la base configurada en DATABASE_URL
npm run db:migrate    # Aplica schema SQL
```

## Troubleshooting

- `password authentication failed`: revisa usuario/contrasena de `DATABASE_URL`.
- `database tacoos does not exist`: ejecuta `npm run db:setup`.
- `relation ... does not exist`: ejecuta `npm run db:migrate`.
- La web no conecta con API: revisa `VITE_API_URL`, `WEB_ORIGIN` y que `npm run dev:api` siga corriendo.
- Puerto ocupado: cambia `API_PORT` o el puerto en `apps/web/vite.config.ts`.

## Contexto para pedir ayuda a una IA

Si una IA te ayuda a instalar TacoOS, pasale:

- Sistema operativo y version.
- Versiones de `node --version`, `npm --version`, `psql --version`.
- Contenido de `.env` sin contrasenas reales.
- Salida completa del comando que falla.
- Resultado de `git status --short --branch`.

## Reglas del proyecto

- No hay seeds obligatorios en PostgreSQL.
- El demo de frontend es solo para revisar la interfaz y no reemplaza los datos reales.
- La primera pantalla es operacion POS, setup o login.
- Todo dato operativo pertenece a `organization_id` y `branch_id`.
- Toda entidad sincronizable incluye `id`, `created_at`, `updated_at`, `sync_status`, `synced_at` y `device_id`.
- La base local PostgreSQL es la fuente de verdad cuando no hay internet.
