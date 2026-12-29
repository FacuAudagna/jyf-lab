# Arquitectura General de JYF Lab

Este documento describe la arquitectura de alto nivel del sistema JYF Lab.

## Stack Tecnológico

El proyecto utiliza un stack moderno de JavaScript/TypeScript, dividido en dos partes principales que conviven en el mismo repositorio (Monorepo lógico):

- **Frontend**: React 19 + Vite (Rápido empaquetado y HMR)
- **Backend**: Express.js (Node.js) para la API REST
- **Base de Datos**: PostgreSQL
- **Estilos**: Vanilla CSS con variables y flexbox/grid moderno

## Estructura de Carpetas

```text
jyf-lab/
├── .github/workflows/
│   └── ci.yml          # Pipeline CI (ESLint, Vite build y tests contra PostgreSQL)
├── api/
│   └── index.js        # Entrypoint serverless de Vercel que expone server/app.js
├── vercel.json         # Configuración de build y rewrites SPA + /api/* en Vercel
├── schema.sql          # Estructura de la base de datos PostgreSQL
├── package.json        # Dependencias de frontend y scripts de Vite
├── vite.config.js      # Configuración de Vite (incluye Proxy al backend en local)
│
├── server/             # 🛠️ BACKEND (Express)
│   ├── app.js          # Definición de la app Express (reutilizable en local, tests y Vercel)
│   ├── index.js        # Entry point local/servidor persistente (app.listen)
│   ├── package.json    # Dependencias del backend (express, pg, bcrypt, pdfkit, nodemailer...)
│   ├── db/
│   │   ├── pool.js        # Conexión a PostgreSQL (soporta DATABASE_URL cloud y DB_* local)
│   │   ├── migrate.js     # Runner de migraciones versionadas
│   │   └── setup_cloud.js # Inicialización idempotente para bases en la nube
│   ├── middleware/
│   │   └── verifyToken.js # Middleware JWT para proteger rutas
│   └── routes/            # Endpoints REST (/api/auth, /api/orders, /api/reports, etc.)
│
└── src/                # 🎨 FRONTEND (React)
    ├── main.jsx        # Punto de montaje de React
    ├── App.jsx         # Router y Layout principal
    ├── index.css       # Estilos globales
    ├── components/
    │   └── ProtectedRoute.jsx # Guard de seguridad para rutas
    ├── context/
    │   └── AuthContext.jsx # Estado global de sesión de usuario y baseURL de Axios
    └── pages/
        ├── Login.jsx   # Pantalla de acceso
        └── Dashboard.jsx # Panel principal (protegido)
```

## Flujo de Datos

1. El usuario interactúa con la interfaz en React (`http://localhost:5173`).
2. Cuando el frontend necesita datos o autenticación, hace una petición HTTP mediante Axios a `/api/...`.
3. Vite intercepta esa llamada (gracias al proxy en `vite.config.js`) y la reenvía transparente al backend en `http://localhost:3001`.
4. Express procesa la solicitud, consulta PostgreSQL si es necesario usando `pg` (node-postgres), y devuelve JSON.
5. El frontend recibe el JSON, actualiza sus estados (usando Context o estados locales) y re-renderiza la interfaz.

## Despliegue en la Nube y CI/CD

El proyecto cuenta con una estrategia de publicación en dos fases documentada en detalle en [12-despliegue-cicd-y-arquitectura-cloud.md](./12-despliegue-cicd-y-arquitectura-cloud.md):

- **Fase 1 (Piloto / adopción en el negocio — \$0/mes):** Frontend + Backend Express en **Vercel Hobby** (mismo dominio, cookies `HttpOnly` + `SameSite=Strict`) + base de datos PostgreSQL en **Neon Free** + CI en **GitHub Actions**.
- **Fase 2 (Producción comercial — ~\$5–\$10/mes):** Frontend en **Cloudflare Pages** + Backend Express *always-on* en **Railway Hobby**, conservando la misma base de datos en **Neon** sin cambios de código ni migración de datos.
