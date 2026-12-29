# Arquitectura Cloud, Despliegue y CI/CD de JYF Lab

Este documento describe la arquitectura de despliegue elegida para **JYF Lab**, el pipeline de **CI/CD** implementado, la guía paso a paso para publicar el sistema y el **plan de evolución hacia producción comercial** sin quedar atado a un único proveedor.

---

## 1. Estrategia en dos fases

El proyecto ya completó la instancia académica y entra en una etapa de **piloto interno / adopción en el negocio** antes de pasar a operación comercial definitiva. Para equilibrar costo (\$0 en piloto), buena experiencia de uso para el equipo del taller y libertad futura, la arquitectura se organiza en dos fases:

| Aspecto | Fase 1 — Piloto y adopción (Actual) | Fase 2 — Producción comercial (Planeada) |
| :--- | :--- | :--- |
| **Objetivo** | Probar el sistema con el equipo del taller, recibir feedback e iterar rápido | Operación comercial diaria cumpliendo licencias y con backend siempre activo |
| **Frontend (React + Vite)** | **Vercel (Hobby)** | **Cloudflare Pages (Free)** |
| **Backend (Express 5 + PDFKit + Nodemailer)** | **Vercel Serverless Function** (`/api/index.js`) | **Railway (Hobby)** — servicio Node.js *always-on* |
| **Base de datos (PostgreSQL)** | **Neon (Free)** | **Neon (Free o Launch pay-as-you-go)** *(la misma BD, sin migrar datos)* |
| **CI/CD** | **GitHub Actions (CI)** + Deploy automático en **Vercel (CD)** | **GitHub Actions (CI)** + Deploy automático en **Cloudflare Pages** y **Railway** |
| **Correo SMTP** | **Brevo** o **Resend** (capa gratuita) | **Brevo** o **Resend** (capa gratuita o dominio propio) |
| **Dominio / Cookies** | Mismo dominio (`*.vercel.app`) → `COOKIE_SAMESITE=strict` | Dominios separados (o subdominios propios) → `COOKIE_SAMESITE=none` o subdominio compartido |
| **Costo mensual estimado** | **\$0 USD/mes** | **\$5 – \$10 USD/mes** *(alternativa todo-en-uno: Vercel Pro \$20/mes)* |

### Por qué esta decisión y no otras alternativas

* **Vercel + Neon en Fase 1:**
  * `server/app.js` ya está desacoplado de `server/index.js`, lo que permite ejecutar Express, `pg`, `pdfkit` y `nodemailer` en Node.js sin reescribir el backend.
  * Al servir frontend y `/api/*` bajo el **mismo dominio**, la autenticación por cookies `HttpOnly` con `SameSite=Strict` funciona sin fricciones en computadoras y celulares (incluido Safari/iOS).
  * Neon despierta en ~1–2 segundos tras 5 minutos de inactividad y **no pausa proyectos por 7 días** (como Supabase Free) ni **vence a los 30 días** (como Render Postgres Free).
  * A diferencia de Render Free (que duerme el backend y demora 30–60 s en responder), la experiencia para usuarios que recién adoptan el sistema es ágil.
* **Por qué no Cloudflare Workers para el backend:**
  * Cloudflare Workers usa V8 isolates (no un runtime Node.js tradicional), donde combinar `express`, `pg`, `pdfkit` y `nodemailer` sobre SMTP requiere reescrituras importantes. En cambio, **Cloudflare Pages** es excelente para el frontend estático en Fase 2 porque permite uso comercial gratuito con tráfico ilimitado.
* **Cero *vendor lock-in*:**
  * La base de datos vive desacoplada en **Neon**, y tanto la URL de la API (`VITE_API_URL`), CORS (`FRONTEND_URL`), política de cookies (`COOKIE_SAMESITE`) como la conexión SQL (`DATABASE_URL`) se controlan por variables de entorno. Pasar de Fase 1 a Fase 2 no requiere reescribir la lógica de negocio ni migrar tablas.

---

## 2. Arquitectura Fase 1 (Actual — Piloto en Vercel + Neon)

```text
[Navegador del taller (PC / Celular)]
                │
                │ HTTPS (mismo dominio: https://<app>.vercel.app)
                ▼
     ┌───────────────────────────────────────────────┐
     │                    Vercel                     │
     │                                               │
     │  /* (excepto /api/*) ──► CDN estático (dist/) │
     │                          React 19 + Vite SPA  │
     │                                               │
     │  /api/* ──────────────► Serverless Function   │
     │                         api/index.js          │
     │                         └─► server/app.js     │
     └───────────────────────┬───────────────┬───────┘
                             │               │
               PostgreSQL    │               │ SMTP (TLS)
               (Pooler+SSL)  ▼               ▼
                 ┌──────────────────┐  ┌───────────────────┐
                 │  Neon PostgreSQL │  │  Proveedor SMTP   │
                 │  (TZ Buenos Aires)  │  (Brevo / Resend) │
                 └──────────────────┘  └───────────────────┘
```

### Cómo funciona el enrutamiento en Vercel

Definido en `vercel.json`:
1. Las peticiones a archivos estáticos compilados en `dist/` (JS, CSS, imágenes) se sirven directamente desde el CDN de Vercel.
2. Toda petición a `/api/*` se reescribe a `/api/index.js`, que importa y exporta la aplicación Express de `server/app.js` sin abrir puertos (`app.listen()` solo se ejecuta en local vía `server/index.js`).
3. Cualquier otra ruta de navegación (`/pedidos`, `/insumos`, `/verify-email`, `/reset-password`, etc.) se reescribe a `/index.html` para que React Router resuelva la vista sin errores 404 al recargar.
4. La configuración `functions["api/index.js"].includeFiles` incluye explícitamente las fuentes AFM de `pdfkit` (`server/node_modules/pdfkit/js/data/**`) para asegurar la generación de PDFs en serverless.

---

## 3. Arquitectura Fase 2 (Planeada — Producción comercial)

Cuando el taller confirme la adopción definitiva y pase a uso comercial real, el plan es migrar el hosting de la aplicación a una arquitectura apta para uso comercial de bajo costo (~**\$5 – \$10 USD/mes**), manteniendo intacta la base de datos en Neon:

```text
[Navegador del taller]
        │
        ├──► Cloudflare Pages (Frontend Vite estático — $0/mes, comercial)
        │       https://jyflab.com (o *.pages.dev)
        │
        └──► Railway Hobby (Backend Express always-on — $5/mes)
                https://api.jyflab.com (o *.up.railway.app)
                        │
                        ├──► Neon PostgreSQL (misma BD de Fase 1)
                        └──► Proveedor SMTP (Brevo / Resend)
```

### Alternativa de Fase 2 (sin separar servicios)
Si el negocio prefiere no administrar dos plataformas de hosting y prioriza la máxima simplicidad operativa, puede quedarse exactamente con la arquitectura de Fase 1 actualizando el plan a **Vercel Pro (\$20 USD/mes)** + **Neon**.

### Checklist de migración Fase 1 → Fase 2 (Cloudflare Pages + Railway)

No requiere reescribir rutas ni migrar la base de datos. Los pasos serán:

1. **Backend en Railway:**
   * Conectar el mismo repositorio `FacuAudagna/jyf-lab` en Railway.
   * Configurar **Root Directory** = `server`.
   * Start command: `npm start` (usa `server/index.js` y el `PORT` inyectado por Railway).
   * Cargar las mismas variables de entorno (`DATABASE_URL`, `JWT_SECRET`, `SMTP_*`, `NODE_ENV=production`).
   * Configurar `FRONTEND_URL` con la URL de Cloudflare Pages (ej. `https://jyf-lab.pages.dev` o `https://app.tudominio.com`).
   * Configurar `COOKIE_SAMESITE`:
     * Si usan dominios distintos (`*.pages.dev` y `*.up.railway.app`): `COOKIE_SAMESITE=none`.
     * **Recomendado con dominio propio:** usar subdominios del mismo dominio (`app.tudominio.com` y `api.tudominio.com`) para evitar bloqueos de cookies de terceros en Safari/Chrome.
2. **Frontend en Cloudflare Pages:**
   * Conectar el repositorio `FacuAudagna/jyf-lab`.
   * Build command: `npm run build` | Output directory: `dist`.
   * Definir variable de entorno de build: `VITE_API_URL=https://<url-del-backend-railway>`.
   * Cloudflare Pages aplica fallback SPA automático si no existe un `404.html` personalizado (o mediante `public/_redirects`: `/* /index.html 200`).
3. **Verificación y corte:**
   * Probar login, persistencia de sesión al recargar, descarga de PDF y correos.
   * Cambiar el DNS (si hay dominio propio) y dar de baja el proyecto en Vercel Hobby.

---

## 4. Pipeline de CI/CD implementado

### Integración Continua (CI) — GitHub Actions
Archivo: `.github/workflows/ci.yml`

Se ejecuta automáticamente en cada `push` y `pull_request` hacia `main` con dos trabajos en paralelo:

1. **`lint-and-build`**:
   * Instala dependencias de raíz (`npm install --no-audit --no-fund`, compatible con dependencias opcionales multiplataforma de Vite 8) y de `server/` (`npm --prefix server ci`).
   * Ejecuta `npm run lint` (ESLint cubre `src/`, `api/` y `server/`).
   * Ejecuta `npm run build` (verifica que el bundle de Vite compile sin errores).
2. **`backend-tests`**:
   * Levanta un contenedor limpio de **PostgreSQL 16** (`postgres:16-alpine`).
   * Ejecuta la suite completa `npm --prefix server test` (creación de `schema.sql`, migraciones 001–006, pruebas de autenticación por usuario/correo opcional, stock, informes, PDFs y seguridad).

### Despliegue Continuo (CD) — Vercel
Al conectar el repositorio de GitHub a Vercel:
* Cada **`push` a `main`** dispara automáticamente un despliegue a producción.
* Cada **Pull Request** genera una URL aislada de **Preview Deployment** para validar cambios antes de integrarlos.
* `.vercelignore` excluye `server/.env`, `server/backups`, `server/tests` y `docs` del paquete desplegado.

---

## 5. Cambios técnicos aplicados para habilitar despliegue cloud

| Archivo | Cambio realizado |
| :--- | :--- |
| `src/context/AuthContext.jsx` | Se reemplazó `http://localhost:3001` fijo por `import.meta.env.VITE_API_URL \|\| ''`. En local usa el proxy de Vite; en Vercel usa mismo dominio; en Fase 2 usará `VITE_API_URL`. |
| `server/app.js` | Se agregó `app.set('trust proxy', 1)` y CORS dinámico desde `FRONTEND_URL` (admite múltiples orígenes separados por coma) + `VERCEL_URL` para previews. |
| `server/db/pool.js` | Se agregó soporte para `DATABASE_URL` con SSL automático (Neon/Railway/Supabase), `DB_POOL_MAX` (5 por defecto en Vercel) y zona horaria `America/Argentina/Buenos_Aires`, manteniendo `DB_*` para local. |
| `server/routes/auth.js` | Se centralizó `getAuthCookieOptions()` (usa `COOKIE_SAMESITE` y `secure` en producción/Vercel tanto en `login` como en `logout`) y `getFrontendUrl()` para enlaces de verificación y recuperación. |
| `server/utils/email.js` | Se agregó soporte para `SMTP_FROM` y parseo numérico de `SMTP_PORT`. |
| `server/db/migrate.js` | Soporte CLI para `DATABASE_URL` / `DATABASE_URL_UNPOOLED` sin exponer contraseñas en logs. |
| `server/db/setup_cloud.js` | Nuevo script idempotente (`npm --prefix server run db:init`): aplica `schema.sql` solo si la BD está vacía y luego corre migraciones pendientes sin borrar datos. |
| `server/tests/helpers/env.js` | Limpia `DATABASE_URL` durante pruebas automatizadas para garantizar que los tests nunca apunten a una base en la nube. |
| `api/index.js`, `vercel.json`, `.vercelignore` | Entrypoint serverless y configuración de build/rewrites/PDFKit para Vercel. |
| `.github/workflows/ci.yml` | Pipeline CI con lint, build y tests de integración sobre PostgreSQL 16. |
| `.env.example`, `server/.env.example`, `.gitignore` | Plantillas de variables de entorno y protección contra subida de archivos `.env` y `.vercel/`. |

---

## 6. Guía paso a paso para publicar Fase 1 (Neon + Vercel)

### Paso 1: Crear la base de datos en Neon
1. Crear cuenta gratuita en [neon.tech](https://neon.tech) y crear un nuevo proyecto (región recomendada: la más cercana disponible, ej. US East o São Paulo si está habilitada en el plan).
2. En el panel de conexión copiar **dos cadenas**:
   * **Pooled connection** (termina en `-pooler...`): usarla en Vercel como `DATABASE_URL`.
   * **Direct connection** (sin `-pooler`): usarla únicamente al correr inicialización y migraciones desde tu PC.

### Paso 2: Inicializar tablas y migraciones en Neon
Desde tu computadora, en la raíz del repositorio (PowerShell):

```powershell
$env:DATABASE_URL="postgresql://USUARIO:CLAVE@EP-DIRECTO.aws.neon.tech/neondb?sslmode=require"
npm --prefix server run db:init
Remove-Item Env:DATABASE_URL
```

El script detecta si la base está vacía, aplica `schema.sql` y registra las migraciones `001` a `006`. Si volvés a ejecutarlo más adelante tras agregar una migración nueva, conserva todos los datos y solo aplica lo pendiente.

### Paso 3: Conectar GitHub con Vercel y cargar variables de entorno
1. Ingresar a [vercel.com](https://vercel.com) → **Add New Project** → importar `FacuAudagna/jyf-lab`.
2. Vercel detectará `vercel.json` automáticamente (Framework: Vite, Output: `dist`).
3. Cargar estas **Environment Variables** (en *Production* y *Preview*):

| Variable | Obligatoria | Valor recomendado (Fase 1) |
| :--- | :---: | :--- |
| `DATABASE_URL` | Sí | Cadena **Pooled** de Neon (`...-pooler...`) |
| `JWT_SECRET` | Sí | Cadena aleatoria larga (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`) |
| `NODE_ENV` | Sí | `production` |
| `FRONTEND_URL` | Sí | `https://<tu-proyecto>.vercel.app` (una vez asignada la URL de Vercel) |
| `COOKIE_SAMESITE` | Opcional | `strict` (valor por defecto) |
| `SMTP_HOST` | Recomendada | Host SMTP (ej. `smtp-relay.brevo.com` o `smtp.gmail.com`) |
| `SMTP_PORT` | Recomendada | `587` (o `465`) |
| `SMTP_USER` | Recomendada | Usuario SMTP |
| `SMTP_PASS` | Recomendada | Clave / App Password SMTP |
| `SMTP_FROM` | Recomendada | `"JYF Lab" <tu-remitente-verificado@dominio.com>` |

4. Presionar **Deploy**. Luego de obtener la URL definitiva (`https://<tu-proyecto>.vercel.app`), verificar que `FRONTEND_URL` coincida exactamente y re-desplegar si se modificó.

### Paso 4: Verificación post-despliegue
1. Abrir `https://<tu-proyecto>.vercel.app/api/health` → debe responder `{"status":"ok","message":"API funcionando correctamente"}`.
2. Registrar inmediatamente el **primer usuario** desde `/register` (al ser el primero de la base, queda automáticamente con rol `admin`), verificar el correo y probar login + recarga de página (F5) en `/pedidos` o `/insumos`.
3. Generar un informe PDF desde `/informes` para confirmar que `pdfkit` y las fuentes funcionan en producción.

---

## 7. Seguridad y buenas prácticas para el piloto en el negocio

1. **Desvincular `server/.env` de Git (recomendado antes de hacer push público):**
   Actualmente `server/.env` estaba versionado en el repositorio. Ya se agregaron reglas a `.gitignore` para archivos `.env`, pero para dejar de rastrear el archivo existente sin borrarlo de tu PC ejecutá:
   ```powershell
   git rm --cached server/.env
   ```
   Si el repositorio en GitHub es público o contiene credenciales reales en el historial, rotá `JWT_SECRET` y las claves SMTP antes de usarlos en la nube.
2. **Control del registro público (`/register`):**
   El endpoint `/api/auth/register` permite registrar nuevos usuarios con rol `operador` (requiriendo verificación de email). Durante el piloto compartí la URL únicamente con el equipo del taller y revisá periódicamente la pantalla de **Usuarios** (como `admin`, podés desactivar cualquier cuenta). Si más adelante el taller necesita acceso cerrado, conviene restringir el alta de cuentas solo a administradores.
3. **Separación de datos de prueba vs. datos reales:**
   Al terminar el piloto y comenzar a usar el sistema en serio, podés crear una nueva base/rama limpia en Neon (o restaurar el esquema desde cero con `db:init`) para iniciar la operación sin pedidos ficticios mezclados en los informes.
