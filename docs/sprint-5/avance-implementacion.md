# Registro de avance - Stock y Sprint 5

Archivo breve para retomar el trabajo si se compacta el contexto. Orden: `prompt-claude-implementacion-sprint5.md`.

## Estado inicial (05/11/2026)

- Commit base `6ea8870`, rama `main`. Cambios ajenos sin commit en `docs/sprint-5/cambios-informe-sprint5*.md` y la orden (no tocar salvo la guía académica al final).
- Base de trabajo: PostgreSQL 17 local, puerto 5433, `jyf-lab-db` (6 órdenes, 0 movimientos, 2 usuarios). Binarios en `C:/Program Files/PostgreSQL/17/bin`.
- Lint inicial: 97 errores, todos de `server/` por entorno navegador.

## Decisiones técnicas

- Mutex de inventario: `pg_advisory_xact_lock(240002)` primero en toda operación que cambia stock/órdenes; luego orden(es) por id; luego productos por id.
- Cantidades en centésimos enteros (`server/domain/qty.js`).
- Estado por renglón en `order_stock_lines`; auditoría en `order_stock_events`; idempotencia en `stock_operations`; `orders.row_version` para solicitudes obsoletas.
- Tests: `node --test` contra `jyf_lab_test` (guarda impide otra base).

## Fases

- [x] A1 Migración (`server/db/migrate.js`, `migrations/001_stock_allocation.js`) + schema.sql
- [x] A2 Dominio (`server/domain/stock.js`, `qty.js`, `errors.js`) + rutas orders/products; `server/app.js` separado de index.js
- [x] A3 UI Pedidos/Productos: `OrderDetailModal`, `StockDistribution`, `utils/distribution.js`, `utils/stockLabels.js` (falta revisión en navegador)
- [x] A4 Pruebas: `server/tests/stock.test.js` (20 OK) y `migration.test.js` (3 OK). `cd server && npm test`
- [x] B Reportes HU25-HU29: `server/reports/{definitions,filters,format,runner}.js`, `routes/reports.js`; UI `src/pages/Informes.jsx`, `hooks/useReport.js`
- [x] C PDF HU30: `server/reports/pdf.js` (revisado visualmente: 5 vistas + caso de 13 páginas con fila > 1 página, sin pérdida)
- [x] Pruebas: `npm test` en server -> 35/35 (stock 20, migración 3, informes 12)
- [x] Lint (`npx eslint .` raíz, incluye server con entorno Node) y build OK
- [x] Navegador (Admin y Operador, escritorio + 1006x601 y 601x1006 por iframe): ver verificacion-stock-y-sprint5.md
- [x] Backup `server/backups/jyf-lab-db-antes-migracion-001-20261105-223846.dump` (restauración comprobada) + migración aplicada a jyf-lab-db; 3 órdenes en conciliación (ORD-00098/00101/00102)
- [x] Documentación: implementacion-, verificacion-, guion-demo-stock-y-sprint5.md; docs 03/04/10; guía académica actualizada
- [x] Commits locales (ver git log)

## Correcciones de la revisión de Codex (C1-C4)

- [x] Regresiones primero (`tests/regression-codex.test.js`, `migration-duplicates.test.js`, `migration-002.test.js`): 9/11 fallaban antes de corregir
- [x] Migración 002 + dominio + rutas + interfaz; `npm test` 47/47, lint y build OK
- [x] Navegador: C1 (casilla en cancelación tras retroceso), C2 (replay de carga), C4 (conciliación con duplicados)
- [x] Migración 002 aplicada a jyf-lab-db con respaldo verificado; 3 órdenes reales siguen sin conciliar (requieren verificación física)

## C5 (segunda revisión de Codex)

- [x] Regla única del ciclo `server/db/cycleSql.js` (002, 003 y conciliación); migración correctiva `003_fix_delivered_cycle`
- [x] `tests/migration-003.test.js` (3): fallan con la regla anterior; `npm test` 50/50, lint y build OK
- [x] 003 aplicada a jyf-lab-db con respaldo verificado (0 renglones corregidos); órdenes ORD-00098/00101/00102 siguen sin conciliar

## Notas de avance

