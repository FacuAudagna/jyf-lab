# JYF Lab — Sistema de Gestión Integral

Aplicación web full-stack para la gestión de clientes, catálogo de productos, inventario de insumos, pedidos, control de stock e informes exportables en PDF para el taller **JYF Lab**.

## Stack Tecnológico

- **Frontend:** React 19, Vite 8, React Router 7, Axios, Lucide Icons.
- **Backend:** Node.js, Express 5, PostgreSQL (`pg`), JWT en cookies `HttpOnly`, `bcryptjs`, `pdfkit`, `nodemailer`.
- **CI/CD y Cloud:** GitHub Actions (CI), Vercel + Neon PostgreSQL (Fase 1 piloto), con migración planificada a Cloudflare Pages + Railway + Neon para producción comercial (Fase 2).

## Desarrollo Local

### 1. Configurar variables de entorno
Copiar `server/.env.example` a `server/.env` y completar credenciales de PostgreSQL local y `JWT_SECRET`.

### 2. Instalar dependencias
```bash
npm install
npm --prefix server install
```

### 3. Inicializar base de datos
```bash
npm --prefix server run db:init
```

### 4. Iniciar backend y frontend
```bash
# Terminal 1 — API Express (puerto 3001)
npm --prefix server run dev

# Terminal 2 — Frontend Vite (puerto 5173 con proxy a /api)
npm run dev
```

## Calidad y Pruebas

```bash
# Lint (frontend, api serverless y backend)
npm run lint

# Build de producción del frontend
npm run build

# Suite de pruebas de integración del backend (usa base aislada *_test)
npm --prefix server test
```

## Documentación

- [Arquitectura General](docs/01-arquitectura-general.md)
- [Autenticación y Roles](docs/02-autenticacion.md)
- [Base de Datos](docs/03-base-de-datos.md)
- [Despliegue Cloud, CI/CD y Plan de Migración (Fase 1 y Fase 2)](docs/12-despliegue-cicd-y-arquitectura-cloud.md)
