# Implementación - Corrección de stock y Sprint 5 (HU25 a HU30)

**Proyecto:** JYF Lab · **Fecha:** 05/11/2026 · **Orden:** `docs/sprint-5/prompt-claude-implementacion-sprint5.md`
**Verificación:** `docs/sprint-5/verificacion-stock-y-sprint5.md` · **Guion de demo:** `docs/sprint-5/guion-demo-stock-y-sprint5.md`

Este documento describe lo que quedó implementado. Las decisiones de negocio provienen de la orden; las técnicas se documentan acá.

---

## 1. Modelo de afectación de stock

### 1.1. Magnitudes

`products.current_stock` se conserva y pasa a definirse explícitamente como **saldo disponible neto**:

```
saldo neto = unidades libres - compromisos pendientes (faltantes) de pedidos
```

No es un conteo físico absoluto y puede ser negativo. Los datos existentes no se reconvirtieron.

Por cada renglón de orden (`order_stock_lines`, clave `id_order_product`):

| Campo | Significado |
| :--- | :--- |
| `demand_qty` | Demanda del ciclo de producción vigente (0 fuera de producción). |
| `backed_qty` | Unidades respaldadas afectadas a la orden en el ciclo vigente. |
| `pending_qty` | Faltante: cantidad comprometida sin cobertura. |
| `conserved_qty` | Unidades útiles conservadas para retomar esta misma orden, fuera del stock general. |
| `pending_since` | Antigüedad del compromiso; define la prioridad de cobertura. |

Las unidades devueltas al stock, descartadas/perdidas, reutilizadas y cubiertas quedan como eventos en `order_stock_events`, junto con la liberación de faltantes y la revisión de datos anteriores (`orders.stock_review_required`).

### 1.2. Invariantes (respaldadas por restricciones y transacciones)

1. Todas las cantidades son `NUMERIC(10,2)` no negativas (`CHECK`); la API rechaza NaN, infinitos, negativos, notación exponencial y más de dos decimales (`server/domain/qty.js`, operación en centésimos enteros).
2. Ciclo activo: `backed_qty + pending_qty = demand_qty` (`CHECK order_stock_lines_demand_explained`).
3. Fuera del ciclo no hay demanda y dentro del ciclo no quedan conservadas aparte: `demand_qty = 0 OR conserved_qty = 0`.
4. Un tratamiento de salida debe explicar exactamente las unidades respaldadas: `devueltas + conservadas + no utilizables = backed_qty`. El faltante se libera aparte y nunca se presenta como unidad física devuelta.
5. Mientras haya faltantes de un producto no quedan unidades libres: `saldo + Σ pending ≤ 0`. Toda entrada real de unidades (carga, conteo, reintegro, liberación de conservadas al stock) asigna primero a faltantes por `pending_since, id_order_product`.
6. Cada cambio de saldo genera un movimiento en `product_stock_movements`; los cambios de asignación sin cambio de saldo se registran como movimiento `cobertura` (cantidad 0, `allocated_qty`) y/o como evento de la orden.
7. No se entrega una orden con faltante, sin afectación registrada o con conciliación pendiente (control en servidor dentro de la transacción).
8. Precios y subtotales históricos no se modifican al tratar inventario.

### 1.3. Ecuaciones por operación

| Operación | Efecto |
| :--- | :--- |
| Entrada a producción (avance o reactivación) | `reuse = conserved`; `N = cantidad - reuse`; `cubierto = min(N, max(saldo, 0))`; `pendiente = N - cubierto`; `saldo -= N` (movimiento `consumo`); `backed = reuse + cubierto`. Sin cobertura total exige confirmar «Avanzar igual» (409 `INSUFFICIENT_STOCK`). |
| Avance a Completado / retrocesos dentro de En Producción-Completado-Entregado | Sin cambios de stock. |
| Avance a Entregado | Rechazado con 409 `ORDER_STOCK_UNRESOLVED` si hay faltante, renglón sin registro o conciliación pendiente. No es confirmable. |
| Cancelación desde producción o retroceso a Pendiente/En Diseño | `saldo += devueltas` (`reintegro`) `+ pendiente` (`liberacion`). Conservadas y no utilizables no cambian el saldo. `conserved += conservadas`. Desde Entregado, devolver o conservar exige `workshop_control_confirmed` y registra `devolucion_declarada`. |
| Cancelación desde Pendiente/En Diseño | Sin movimiento. Las conservadas siguen conservadas. |
| Reactivación con conservadas | Por renglón: `útiles + devueltas + no utilizables = conserved`, `útiles ≤ cantidad`. Devueltas suman saldo; útiles quedan como `conserved` y se aplican una sola vez en el próximo ingreso a producción. |
| Liberar conservadas (orden no activa) | `devolver + descartar ≤ conserved`; devolver suma saldo y cubre faltantes. |
| Carga real `q` | `saldo += q` (`carga`) y cobertura de faltantes hasta `min(q, P)`, sin nuevo descuento. |
| Conteo de libres `F` | `P = Σ pending del producto`; `saldo objetivo = F - P` (`ajuste`, puede ser 0); cobertura hasta `min(F, P)`. |
| Conciliación (Admin) | Ver 3.2. |

### 1.4. Ejemplos numéricos verificados por pruebas

- Saldo 10, pedido 4 → 6 (respaldadas 4). Completado y Entregado conservan 6.
- Cancelar 3 devueltas + 1 perdida → 9; reactivar en producción → 5.
- Cancelar 3 devueltas + 1 conservada → 9; reactivar reutilizando 1 → 6.
- Todo conservado: cancelar 6 → 6; reactivar → 6 sin nuevo movimiento.
- Saldo 4, demanda 6 confirmada → -2 (4 respaldadas, 2 pendientes); carga 1 → -1 / pendiente 1; carga 1 → 0 / pendiente 0 y se entrega.
- Saldo -2 por otra orden, nueva demanda 3 → faltante 3 (no 5).
- 4 respaldadas + 2 pendientes, cancelar 3 devueltas + 1 perdida desde -2 → +2 liberación +3 reintegro = 3.

### 1.5. Concurrencia e idempotencia

- Orden de bloqueos: `pg_advisory_xact_lock(240002)` (mutex de inventario) → orden `FOR UPDATE` → productos por id → renglones. Cargas, conteos, cancelaciones, retrocesos, entradas a producción, ediciones y conciliaciones lo adquieren primero, por lo que una carga que cubre varias órdenes no invierte el orden. `lock_timeout` 8 s → 409 `STOCK_BUSY`.
- `orders.row_version` se incrementa en cada operación; la interfaz envía `expected_version` y una versión vieja recibe 409 `STALE_ORDER_STATE`.
- `request_id` opcional (la interfaz lo genera por modal): la respuesta se guarda en `stock_operations` y un reintento devuelve la misma respuesta con `idempotent_replay: true`.
- Toda operación usa una única conexión, `ROLLBACK` ante error o rechazo y `release` en `finally`.

### 1.6. Edición de órdenes Pendiente

`PUT /api/orders/:id` ya no borra y reinserta renglones: actualiza por producto (conserva `id_order_product`), inserta nuevos y quita los eliminados. No permite quitar ni bajar un renglón por debajo de sus unidades conservadas (409 `ORDER_EDIT_CONSERVED`); primero se liberan.

## 2. Base de datos y migración

### 2.1. Cambios de esquema (`schema.sql` y Migración 001)

- `orders`: `row_version`, `stock_review_required`, `stock_review_note`; índices por `creation_date` y `delivery_date, id_order`.
- `product_stock_movements`: tipos `liberacion` y `cobertura`; columnas `legacy` (los movimientos previos quedan en `TRUE`) y `allocated_qty`; índice por fecha.
- Nuevas: `order_stock_lines`, `order_stock_events`, `stock_operations`, `schema_migrations`.

### 2.2. Ejecución

```bash
cd server
# 1) Respaldo comprobable (PostgreSQL 17)
pg_dump -h localhost -p 5433 -U postgres -F c -f backups/jyf-lab-db-<fecha>.dump jyf-lab-db
# 2) Migración versionada e idempotente (usa server/.env)
npm run migrate        # = node db/migrate.js
```

La migración corre en una transacción con advisory lock y se registra en `schema_migrations`; una segunda ejecución informa «Sin migraciones pendientes». Una base nueva creada con `schema.sql` ya trae el registro y no aplica nada. No se ejecutan seeds.

**Reconstrucción:** solo se crea la afectación de una orden activa cuando su último movimiento por producto es un `consumo` igual a la cantidad, el neto coincide y el saldo previo alcanzaba. En cualquier otro caso (sin movimientos, faltante histórico, renglones repetidos, descuento neto en una orden no activa) la orden queda con `stock_review_required` y un evento `revision`. No se infiere recuperabilidad ni cobertura a partir del estado.

**Estado de la base de trabajo (`jyf-lab-db`, 05/11/2026):** respaldada en `server/backups/jyf-lab-db-antes-migracion-001-20261105-223846.dump` (restauración comprobada en una base separada con conteos y saldo idénticos), migración ensayada dos veces sobre esa copia y luego aplicada. Saldos, órdenes, renglones e historial sin cambios. Quedan **3 órdenes reales pendientes de conciliación**: ORD-00098 (Entregado), ORD-00101 (Completado) y ORD-00102 (En Producción): no tienen movimientos registrados, por lo que no puede saberse si el saldo ya las descontó ni qué unidades existen. Deben conciliarse con verificación física.

## 3. API

### 3.1. Pedidos (ampliados)

| Endpoint | Roles | Cuerpo / cambios |
| :--- | :--- | :--- |
| `GET /api/orders` | Admin, Operador | Agrega `row_version`, `stock_review_required`, `stock_pending_total`, `stock_conserved_total`. Valida fechas. |
| `GET /api/orders/:id` | Admin, Operador | `items[]` con `backed_qty`, `pending_qty`, `conserved_qty`, `demand_qty`; `stock_events[]`; `delivery_blockers[]`. |
| `PUT /api/orders/:id` | Admin, Operador | `expected_version`, `request_id` opcionales. 409 `ORDER_EDIT_CONSERVED`. |
| `PATCH /api/orders/:id/status` | Admin, Operador | `next_status`, `notes`, `allow_negative_stock`, `expected_version`, `request_id`. 409 `INSUFFICIENT_STOCK` (confirmable, `stock_check[]` con `required`, `reused`, `missing`), 409 `ORDER_STOCK_UNRESOLVED` (`lines[]`). |
| `POST /api/orders/:id/cancel` | Admin, Operador | `cancellation_reason` (opcional), `treatment: [{ id_order_product, return_qty, conserve_qty, discard_qty }]` desde producción. Respuesta: `refunded_items`, `released_items`, `conserved_items`, `discarded_items`, `covered_orders`. |
| `POST /api/orders/:id/revert` | Admin, Operador | `target_status`, `reason`, `treatment`, `workshop_control_confirmed`, `conserved_decisions: [{ id_order_product, reuse_qty, return_qty, discard_qty }]`, `allow_negative_stock`. |
| `POST /api/orders/:id/conserved-release` | Admin, Operador | `lines: [{ id_order_product, return_qty, discard_qty }]`, `reason`. Solo Pendiente/En Diseño/Cancelado. |
| `POST /api/orders/:id/stock-reconciliation` | **Solo Admin** | `lines: [{ id_order_product, backed_qty \| conserved_qty, balance_reflects }]`, `notes`. |

Códigos adicionales: 400 `INVALID_TREATMENT` (con `field_errors[]` por renglón), 400 `INVALID_QUANTITY`, 400 `WORKSHOP_CONTROL_REQUIRED`, 409 `ORDER_STOCK_REVIEW_PENDING`, 409 `STALE_ORDER_STATE`, 409 `STOCK_BUSY`, 409 `ORDER_STOCK_NOT_IN_REVIEW`.

### 3.2. Regularización de cada faltante

- **Carga real** (`PATCH /api/products/:id/stock` con `add_quantity`, solo Admin): suma al saldo y cubre faltantes por antigüedad.
- **Conteo de unidades libres** (`counted_free`, alias compatible `current_stock`, solo Admin): saldo objetivo `F - P` y cobertura hasta `min(F, P)`.
- **Liberación** al cancelar o retroceder: cierra el compromiso (`liberacion`).
- No existe un parámetro que marque un faltante como resuelto sin unidades verificadas.
- **Conciliación de datos anteriores** (Admin): por renglón declara las respaldadas (activas) o conservadas (no activas) y si el saldo ya las descontaba. Si no, descuenta ahora con un `consumo` auditado; luego cubre faltantes con unidades libres existentes. Limpia la marca de revisión.

### 3.3. Informes (nuevos, `server/routes/reports.js`)

| Endpoint | HU | Roles |
| :--- | :--- | :--- |
| `GET /api/reports/options` | - | Admin, Operador (clientes, productos incluidos inactivos, usuarios) |
| `GET /api/reports/orders` | HU25 | Admin, Operador |
| `GET /api/reports/critical-stock` | HU26 | Admin, Operador |
| `GET /api/reports/budgets` | HU27 | Solo Admin |
| `GET /api/reports/requested-products` | HU28 | Solo Admin |
| `GET /api/reports/stock-movements` | HU29 | Admin, Operador |
| `GET /api/reports/:report/pdf` | HU30 | Mismo permiso que la consulta |

Respuesta JSON: `rows`, `total`, `pagination { page, page_size: 10, total_pages }`, `summary`, `summary_labels`, `filters` (normalizados), `filter_labels`, `notes`, `empty`, `empty_message`, `generated_at` (hora de Argentina). 401 sin sesión, 403 rol, 400 `INVALID_REPORT` / `INVALID_FILTER` (con `field`). PDF: `application/pdf`, `Content-Disposition` `jyf-<informe>-<AAAA-MM-DD>.pdf`, cabecera `X-Report-Rows`; 409 `REPORT_EMPTY` si al regenerar no hay filas.

Filtros: HU25 `from`, `to`, `date_type` (creation|delivery), `customer`, `status`, `situation` (all|overdue|due_today|ready); HU26 `type` (all|product|supply), `name`; HU27 `from`, `to`; HU28 `from`, `to`, `product`, `sort` (amount|quantity); HU29 `from`, `to`, `product`, `type`, `user` (id|none). `page` para la pantalla.

## 4. Decisiones técnicas de Informes

- Una definición por informe (`server/reports/definitions.js`) con normalización, SQL, resumen, etiquetas, aclaraciones y columnas PDF: pantalla y PDF comparten selección y cálculos.
- `runner.js` ejecuta resumen, filas y hora de generación en `REPEATABLE READ READ ONLY`.
- Sesión PostgreSQL con `timezone=America/Argentina/Buenos_Aires` (`db/pool.js`): `CURRENT_DATE` es el día del taller. Períodos `creation_date >= desde AND < hasta + 1 día`; fechas de entrega `BETWEEN`. Las fechas viajan como texto ya formateado en SQL para no depender del huso del host ni del navegador.
- Importes y cantidades se suman en `NUMERIC` y se devuelven como texto; HU27 suma la cabecera (`orders.total_budgeted`), HU28 los `subtotal` históricos.
- Columnas y ordenamientos por listas cerradas; texto con `ILIKE ... ESCAPE` y comodines escapados; ids validados y existentes.
- PDF (`reports/pdf.js`): A4 horizontal, PDFKit con Helvetica (WinAnsi: acentos, ñ, «»; otros caracteres se sustituyen por «?»), ajuste de líneas propio, encabezado de tabla repetido, filas que no se parten salvo que superen una página (entonces continúan sin pérdida), aclaraciones y «Página X de Y». Se genera completo en memoria: un error no entrega un PDF parcial.

## 5. Interfaz

- **Pedidos** (`src/pages/Pedidos.jsx`): etiquetas «Faltante», «Conservadas», «Conciliación pendiente»; tratamiento por renglón en cancelación y retroceso (`StockDistribution`), confirmación de control del taller desde Entregado, decisión sobre conservadas al reactivar, liberación de conservadas, conciliación (Admin), bloqueo de entrega con detalle, advertencia de faltante con «Reutiliza» y «A afectar». Envío de `expected_version` y `request_id`. Errores junto a cada renglón. Se agregó control de respuestas obsoletas al buscar.
- **Ficha técnica** extraída a `src/components/OrderDetailModal.jsx` (también usada en Informes): situación de inventario y tratamientos.
- **Productos**: columna «Saldo Neto» con faltantes/afectadas/conservadas; conteo de unidades libres con vista previa `F - P`; historial con nombres de negocio, «asigna X» y «Anterior a la corrección».
- **Informes** (`/informes`, `src/pages/Informes.jsx`, `hooks/useReport.js`, `Informes.css`): cinco vistas (tres para Operador), filtros con «Consultar» / «Limpiar filtros», aviso de filtros sin consultar, consulta aplicada y hora, resumen, carga/vacío/error con reintento, paginación de servidor, «Ver ficha», descarga PDF con aviso de datos actualizados.

## 6. Correspondencia HU - archivos - pruebas

| HU | Backend | Frontend | Pruebas |
| :--- | :--- | :--- | :--- |
| Corrección de stock | `server/domain/{stock,qty,errors}.js`, `routes/orders.js`, `routes/products.js`, `db/migrate.js`, `db/migrations/001_stock_allocation.js` | `Pedidos.jsx`, `Productos.jsx`, `OrderDetailModal.jsx`, `StockDistribution.jsx`, `utils/{distribution,stockLabels}.js` | `tests/stock.test.js`, `tests/migration.test.js` |
| HU25 | `reports/definitions.js` (orders) | `Informes.jsx` (OrdersView) | `tests/reports.test.js` HU25 |
| HU26 | critical-stock | CriticalView | HU26 |
| HU27 | budgets | BudgetsView | HU27 |
| HU28 | requested-products | RequestedView | HU28 |
| HU29 | stock-movements | MovementsView | HU29 |
| HU30 | `reports/pdf.js`, `routes/reports.js` | `hooks/useReport.js` | HU30 + revisión visual |

## 7. Fuera de alcance (sin cambios)

HU15 (consumo de insumos), facturación, pagos, ABM integral de Clientes y Diseños, perfil, CSV/Excel y envío por correo. `supplies` no se modifica desde el flujo de productos.
