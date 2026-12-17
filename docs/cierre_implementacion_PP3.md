# JYF Lab · Informe de Cierre de Implementación Final (PP3)

## 1. Versión y Alcance Base

- **Rama local:** `main`
- **Commit base relevado previo a esta entrega:** `c78f46d` (cierre de Sprint 5: corrección de stock con migraciones `001`–`003`, informes HU25–HU30 con exportación PDF y mejoras UX de selección de productos en Pedidos).
- **Alcance ya existente en `c78f46d` (preservado intacto):**
  - Autenticación JWT en cookie `httpOnly`, registro/verificación/recuperación y ABM de Usuarios (`admin`).
  - ABM de Insumos (`supplies`, solo `admin` en escritura) y alerta de stock crítico en menú lateral.
  - ABM de Productos terminados (`products`), saldo disponible neto, cargas/conteos (`PATCH /api/products/:id/stock`), trazabilidad en `product_stock_movements`, cobertura FIFO de faltantes (`order_stock_lines`), conservación, conciliación e idempotencia (`stock_operations`).
  - Ciclo completo de Órdenes de Trabajo (HU19–HU24) y comprobante PDF del cliente.
  - Informes HU25–HU29 y exportación PDF HU30.
  - Alta rápida de clientes desde Pedidos (`GET/POST /api/customers` básico).
- **Incorporaciones posteriores a `c78f46d` (cuatro etapas implementadas en este cierre):**
  1. **Etapa 1 (JYF-02 · Coherencia operativa e Insumos `m2`):** alineación entre Dashboard, HU25 y PDF para pedidos `completado` bloqueados; prevención de filtros incompatibles en HU25; unidad `m2` (`Metros cuadrados (m²)`) en Insumos.
  2. **Etapa 2 (HU15 B1 · Consumo explícito de insumos por orden):** registro manual declarado por `admin` en órdenes `en_produccion`, descuento atómico de `supplies`, costo histórico congelado en `order_supplies`, alertas críticas, ocultamiento de costos internos al `operador` y al PDF del cliente, recordatorio no bloqueante antes de completar.
  3. **Etapa 3 (HU12 y HT-01 · Gestión completa de Clientes):** módulo `/clientes` con buscador, paginación, alta/edición/ficha, preferencias declaradas (`preferences JSONB` preservando claves existentes e inactivos históricos), compras entregadas con acceso directo a HU25 filtrado por cliente, baja lógica/reactivación (`is_active`), protección de nuevas órdenes y edición de pendientes con cliente inactivo, aviso de impacto en PDFs reemitidos.
  4. **Etapa 4 (HU17 A · Perfil propio con correo de solo lectura):** pantalla `/perfil` para ambos roles, edición de `username` con refresco inmediato de cabecera, cambio de contraseña sin cierre indebido de sesión ante clave incorrecta (`HTTP 400`), invalidación de enlaces de recuperación previos y validación de contraseña compartida en cliente y servidor.
- **Fuera de alcance (confirmado para etapas futuras):** HU14 (`designs`), recetas automáticas (`product_supplies`), lotes de fabricación/asignación dirigida/cambios a FIFO, edición de correo con reverificación, facturación/cobranzas, campañas e informes de frecuencia, tiempos o rentabilidad.

---

## 2. Cambios por Etapa e Historia

### Etapa 1 · JYF-02, Filtros HU25 y Unidad `m²`
- **Fuente única de verdad SQL para bloqueos de entrega:** `server/db/deliverySql.js` replica en SQL las reglas de `deliveryBlockers()` (`server/domain/stock.js`): faltante (`pending_qty > 0`), conciliación pendiente (`stock_review_required = TRUE`) o renglones sin afectación registrada.
- **Dashboard (`server/routes/dashboard.js`, `src/pages/Dashboard.jsx`):**
  - `ready_orders` incluye únicamente pedidos `completado` realmente entregables (`IS_DELIVERABLE_READY_SQL`).
  - Nueva lista separada `blocked_ready_orders` (`Completados con entrega bloqueada`) con motivos exactos (`Faltante de stock`, `Conciliación pendiente`, `Sin afectación registrada`), total calculado antes del límite visual (`slice(0, 6)`), y sin rotular órdenes bloqueadas como `Entrega vencida`.
- **HU25 y su PDF (`server/reports/definitions.js`, `src/pages/Informes.jsx`):**
  - `is_ready`, el contador `summary.ready` y el filtro `situation=ready` excluyen pedidos completados bloqueados.
  - Se incorporan `is_delivery_blocked`, `has_unregistered_stock`, `summary.blocked_ready` y etiquetas en pantalla y PDF que muestran todos los bloqueos simultáneos sin duplicar filas.
  - `getIncompatibleOrdersFilter(status, situation)` detecta combinaciones imposibles en ambos órdenes de selección (`Pendiente + Listos`, `Entregado + Atrasados`, `Cancelado + Atrasados`, `Completado + Atrasados`, etc.), muestra advertencia, deshabilita `Consultar` y preserva la última consulta válida y su descarga PDF.
- **Insumos (`src/pages/Insumos.jsx`, `server/routes/supplies.js`):**
  - Se agrega `m2` (`Metros cuadrados (m²)`) al selector sin convertir registros previos en `mts`, más una opción defensiva para no perder unidades personalizadas al editar.
  - Validación de parámetro numérico `router.param('id')` en `/api/supplies/:id` (`404` en lugar de `500`).

### Etapa 2 · HU15 B1 · Registro Explícito de Insumos en Producción
- **Diferencia respecto a HU15 original:** en lugar de descontar automáticamente al presupuestar/cotizar o por receta teórica, el consumo se declara explícitamente durante `en_produccion` y queda reservado al `admin`. Esto refleja las dos modalidades de JYF Lab (stock terminado + fabricación bajo pedido) y evita descontar materias primas cuando el pedido se cubre con stock existente, unidades conservadas o compra a terceros.
- **Dominio y API (`server/domain/orderSupplies.js`, `server/routes/orders.js`):**
  - Nuevo endpoint `POST /api/orders/:id/supplies-consumption` (`verifyToken`, `requireAdmin`), integrado con `runOrderOperation` (`stock_operations`, `expected_version`, `request_id`, mutex de inventario).
  - Valida estado `en_produccion` (`409 ORDER_NOT_IN_PRODUCTION`), cantidades positivas con hasta 2 decimales, suma por insumo ante ítems repetidos, bloqueo determinista `ORDER BY id_supply FOR UPDATE`, rechazo sin cambios parciales para inactivos (`400 SUPPLY_INACTIVE`) o stock insuficiente (`409 INSUFFICIENT_SUPPLY_STOCK`).
  - Descuenta `supplies.current_stock` e inserta en `order_supplies` dentro de la misma transacción ACID congelando `unit_cost_applied`, registrando `created_by`, `created_at`, `operation_key` y `notes`, y dejando traza sin costos en `order_status_history`.
  - `GET /api/orders/:id` devuelve `supplies_consumed` con `unit_cost_applied`, `subtotal` y `supplies_cost_total` **solo para `admin`**; para `operador` el servidor omite todos los campos de costo.
  - `GET /api/orders/:id/pdf` excluye materiales y costos internos.
  - Cancelar, retroceder, reactivar o cargar productos terminados (`PATCH /api/products/:id/stock`) conserva `order_supplies` y no repone ni vuelve a descontar insumos automáticamente.
- **Interfaz (`src/components/OrderSuppliesModal.jsx`, `src/components/OrderDetailModal.jsx`, `src/pages/Pedidos.jsx`, `src/pages/Pedidos.css`):**
  - Acción `Registrar consumo de insumos` visible solo para `admin` mientras la orden está en `en_produccion` (en listado y ficha técnica), admitiendo múltiples consumos parciales, previsualización de stock resultante, alerta crítica y costo interno estimado. Dispara `supplies:changed` para refrescar el contador del menú lateral.
  - Recordatorio no bloqueante al avanzar `en_produccion -> completado`.

### Etapa 3 · HU12 y HT-01 · Gestión Completa de Clientes
- **Backend (`server/routes/customers.js`, `server/routes/orders.js`, `server/routes/reports.js`):**
  - `GET /api/customers` con buscador (`name`, `last_name`, `phone`, `email`), filtro `is_active` y conteo de `orders_count` / `delivered_count`.
  - `GET /api/customers/:id` devuelve preferencias declaradas resueltas (`favorite_products`, incluyendo productos inactivos históricos), listado completo de pedidos (`orders`), compras entregadas (`delivered_orders` con ítems y `delivered_products_summary`, únicamente `status = 'entregado'`).
  - `POST /api/customers` (Admin y Operador) y `PUT /api/customers/:id` (solo Admin): `name` y `phone` obligatorios, `last_name` y `email` opcionales, teléfonos compartidos permitidos, control de email duplicado normalizado (`LOWER(BTRIM(email))`) y captura de PG `23505` (`409 EMAIL_ALREADY_EXISTS`) ante altas simultáneas. `PUT` fusiona `preferences` preservando claves previas (como `tipo`).
  - `PATCH /api/customers/:id/status` (solo Admin): baja lógica y reactivación preservando todo el historial.
  - `orders.js`: impide asignar un cliente inactivo en `POST /api/orders` o cambiar a otro cliente inactivo en `PUT /api/orders/:id` (`400 CUSTOMER_INACTIVE`), pero permite conservar el mismo cliente inactivo al editar una orden pendiente previa.
  - `reports.js`: `/api/reports/options` incluye `is_active` en clientes para mantener el filtro histórico en HU25 indicando `(inactivo)`.
- **Interfaz (`src/components/CustomerFormModal.jsx`, `src/pages/Clientes.jsx`, `src/pages/Clientes.css`, `src/pages/Pedidos.jsx`, `src/pages/Informes.jsx`, `src/hooks/useReport.js`, `src/App.jsx`):**
  - `CustomerFormModal` reutilizado entre `/clientes` (completo con preferencias) y `/pedidos` (alta rápida). Al modificar nombre/apellido en edición muestra aviso explícito sobre el reflejo en comprobantes PDF reemitidos (sin alterar archivos ya descargados ni precios históricos).
  - Pantalla `/clientes` paginada (10/pág.), con ficha que separa **Productos de interés (preferencias declaradas)** de **Compras entregadas** y botón **Ver seguimiento en Informes (HU25)** (`/informes?vista=seguimiento&customer=<id>`).

### Etapa 4 · HU17 A · Perfil Propio con Correo de Solo Lectura
- **Política compartida de contraseñas:** `server/domain/password.js` y `src/utils/password.js`, aplicada en cliente y servidor en registro (`POST /api/auth/register`), recuperación (`POST /api/auth/reset-password`) y cambio de contraseña (`PUT /api/auth/password`).
- **Backend (`server/routes/auth.js`):**
  - `GET /api/auth/me` y `POST /api/auth/login` incluyen `is_active`, `is_verified`, `created_at`.
  - `PUT /api/auth/profile`: edita únicamente `username` sobre `req.user.id`, ignora `role`/`email`/`is_active`/`id_user`, rechaza duplicados insensibles a mayúsculas (`409`).
  - `PUT /api/auth/password`: valida `current_password`, `new_password`, `confirm_password`; ante clave actual incorrecta devuelve `400 INVALID_CURRENT_PASSWORD` (evitando cierre de sesión en `AuthContext.jsx`); limpia `reset_token` y `reset_token_expires`.
  - **Sin migraciones** de base de datos en esta etapa.
- **Interfaz (`src/pages/Profile.jsx`, `src/context/AuthContext.jsx`, `src/components/Layout.jsx`, `src/pages/Register.jsx`, `src/pages/ResetPassword.jsx`, `src/App.jsx`):**
  - Ruta `/perfil` accesible desde menú lateral y cabecera para ambos roles; actualización inmediata de cabecera vía `updateUser`.

---

## 3. Tablas, Columnas e Índices Modificados

| Tabla | Cambio aplicado | Migración / Archivo |
| :--- | :--- | :--- |
| `order_supplies` | Se agregan `created_by INT REFERENCES users(id_user)`, `created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP`, `operation_key VARCHAR(80)`, `notes TEXT`; índice `idx_order_supplies_order (id_order, id_order_supply)`. | `004_order_supplies_consumption` / `schema.sql` |
| `customers` | Se agregan `is_active BOOLEAN NOT NULL DEFAULT TRUE`, `updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP`; índice `idx_customers_active_name (is_active, name, last_name)`; índice único parcial `idx_customers_email_lower ON customers (LOWER(BTRIM(email))) WHERE email IS NOT NULL AND BTRIM(email) <> ''` (condicionado a ausencia de duplicados preexistentes). | `005_customers_active_and_email_index` / `schema.sql` |
| `users` | Sin cambios de esquema (Etapa 4 sin migración). | — |
| `supplies`, `products`, `orders`, `order_products`, `order_stock_lines`, `order_stock_events`, `stock_operations`, `order_status_history` | Sin cambios de DDL respecto a `c78f46d`. | — |

### Migraciones versionadas (`server/db/migrate.js`)
Identificadores distintos registrados en orden:
1. `001_stock_allocation` *(base `c78f46d`)*
2. `002_stock_delivery_and_operation_scope` *(base `c78f46d`)*
3. `003_fix_delivered_cycle` *(base `c78f46d`)*
4. `004_order_supplies_consumption` *(Etapa 2 · HU15 B1)*
5. `005_customers_active_and_email_index` *(Etapa 3 · HU12 / HT-01)*

> Nota sobre datos preexistentes en Migración 005: antes de crear `idx_customers_email_lower`, la migración consulta duplicados normalizados (`LOWER(BTRIM(email))`). Si existen conflictos, no borra ni fusiona registros, registra `duplicate_emails` en el resultado y omite la creación del índice único hasta su resolución manual.

---

## 4. Matriz de Permisos Vigente

| Módulo / Acción | Administrador (`admin`) | Operador (`operador`) |
| :--- | :---: | :---: |
| Dashboard y consulta de Pedidos / Productos / Insumos | Sí | Sí |
| Insumos: alta, edición, baja lógica y reactivación | Sí | No (`403`) |
| Productos: alta, edición, carga/conteo de stock, baja/reactivación | Sí | No (`403`) |
| Pedidos: crear, editar (`pendiente`), avanzar, retroceder, cancelar, reactivar | Sí | Sí |
| Pedidos: conciliación de datos legacy (`stock-reconciliation`) | Sí | No (`403`) |
| Pedidos: registrar consumo de insumos en producción (HU15 B1) | Sí | No (`403`) |
| Pedidos: ver materiales y cantidades consumidas en ficha interna | Sí | Sí |
| Pedidos: ver costos internos de insumos (`unit_cost_applied`, `subtotal`, total) | Sí | No (omitidos por API y UI) |
| Clientes: buscar, listar, ver ficha/historial y crear | Sí | Sí |
| Clientes: editar datos/preferencias, desactivar y reactivar | Sí | No (`403`) |
| Informes: HU25 (seguimiento), HU26 (stock crítico), HU29 (movimientos) y PDF | Sí | Sí |
| Informes: HU27 (presupuestos) y HU28 (productos solicitados) y PDF | Sí | No (`403`) |
| Mi Perfil (`/perfil`): consultar, editar `username`, cambiar contraseña | Sí | Sí |
| Usuarios (`/usuarios`): listar, cambiar rol, habilitar/deshabilitar | Sí | No (`403`) |

---

## 5. Pruebas Ejecutadas y Resultados

Todas las pruebas se ejecutaron sobre bases aisladas (`jyf_lab_test`, `jyf_lab_schema_test` y bases temporales `*_test` eliminadas al finalizar) con datos ficticios. Las bases de trabajo y demo no fueron modificadas.

### 5.1. Calidad estática y compilación (ejecutado por CLI)
- `npx eslint .`: **OK** (0 errores, 0 advertencias).
- `npm run build` (`vite build`): **OK** (compilación de producción sin errores).

### 5.2. Pruebas automatizadas de API, dominio y migraciones (`npm --prefix server test`)
- **Total:** **64 pruebas / 64 exitosas / 0 fallos** (11 suites en `jyf_lab_test`):
  - Migraciones (`migration.test.js`, `migration-002.test.js`, `migration-003.test.js`, `migration-005.test.js`, `migration-duplicates.test.js`): esquema limpio desde `schema.sql`, equivalencia columna a columna contra base migrada desde Sprint 4 (`customers`, `products`, `orders`, `order_supplies`, etc.), actualización desde `c78f46d` aplicando únicamente `004` y `005` de forma idempotente, y detección de emails duplicados preexistentes en `005` sin borrar ni fusionar filas.
  - Regresión de stock e informes (`stock.test.js`, `regressions.test.js`, `reports.test.js`): 100% en verde.
  - Etapa 1 (`stage1-jyf02.test.js`): escenario 6/4 -> bloqueado -> carga 2 -> listo -> entregado; conciliación sin faltante; ambos bloqueos sin duplicar filas; múltiples renglones y 2 órdenes del mismo producto; `m2` alta/edición sin afectar `mts` y HU26/PDF.
  - Etapa 2 (`stage2-hu15.test.js`): orden 6/4 + 4 m² lona ($5.000 -> quedan 6 m², crítico, $20.000 interno, saldo producto `-2`), bloqueo a `operador` (`403`) y omisión de costos en `GET /api/orders/:id` y PDF, inmutabilidad del costo congelado, carga de producto sin segundo descuento, consumos parciales, idempotencia y conflicto de clave, conflicto de versión entre dos administradores, rechazo atómico de inactivos e insuficientes (incluyendo suma por insumo repetido), cobertura total, compra a terceros, reutilización de conservadas y cancelación/retroceso sin reponer insumos.
  - Etapa 3 (`stage3-hu12.test.js`): permisos por rol, validaciones, teléfonos compartidos, duplicado de email normalizado y altas simultáneas (`201` + `409`, sin `500`), preservación de `preferences.tipo` y productos inactivos históricos, separación de intereses vs. compras entregadas, reimpresión de PDF con nombre actualizado y precio histórico congelado, bloqueo de cliente inactivo en nuevas órdenes o cambio de cliente, conservación al editar orden pendiente previa, conservación en informes y reactivación.
  - Etapa 4 (`stage4-hu17.test.js`): perfil en ambos roles, bloqueo de escalación de `role`/`email`/`is_active`/`id_user`, duplicados de `username`, clave actual incorrecta devolviendo `400`, confirmación distinta, política compartida en registro/recuperación/cambio, invalidación de `reset_token`, login con nueva clave y rechazo de la anterior, y revocación inmediata de cuenta desactivada (`401`/`403`).

### 5.3. Verificación real en navegador (entorno aislado `http://localhost:5173`)
Ejecutada de punta a punta cubriendo los 40 pasos del recorrido completo (con capturas de pantalla inspeccionadas y cero errores de consola ni peticiones inesperadas):
- **Etapa 4:** login Admin y Operador, `/perfil` con correo/rol/vigencia de solo lectura, error inline ante clave actual incorrecta sin expulsar la sesión, cambio de nombre con actualización inmediata en cabecera, cambio de contraseña y reingreso, desactivación de cuenta separada en `/usuarios` impidiendo reingreso.
- **Etapa 1 y 2:** alta de `Lona Frontlight` (`10 m2`, mín. `6 m2`, `$5.000`), preservación de `mts` al editar `Vinilo Adhesivo`, verificación de `Banner Roll-Up 85x200` (`4 unid.`), pedido de `6` unidades sin alterar saldos, avance a producción confirmando faltante (`-2`), declaración de `4 m2` por Admin (previsualización crítica y `$20.000`, badge lateral en `1`, costo visible solo a Admin y oculto a Operador en Ficha Técnica), recordatorio no bloqueante al completar, Dashboard y HU25 mostrando `0` listos y advertencia separada de bloqueo, filtros incompatibles en ambos órdenes de selección, HU26 crítico (`-2 unid.` y `6 m2`), carga de `2` unidades por Admin (`0` saldo, `1` listo) y entrega posterior sin doble descuento ni segundo descuento de lona.
- **Etapa 3:** alta y edición en `/clientes` con aviso de reemisión de PDF al cambiar nombre, restricción de acciones para Operador, separación visual entre preferencias declaradas y compras entregadas (`ORD-00001`), acceso directo a HU25 filtrado por cliente, baja lógica y reactivación conservando historial, restricción de HU27/HU28 al Operador y acceso completo al Admin.
- **Ajustes visuales detectados en capturas y corregidos:** ancho completo de campos de contraseña en `/perfil`, clases de estado `pill-active`/`pill-inactive` en `/clientes` y `/perfil`, variante `danger` y texto en línea en el modal de baja de cliente, y `whiteSpace: 'nowrap'` en importes/fechas de consumo de insumos. *(Nota: los primeros tres ajustes fueron reconfirmados con capturas v2 en navegador; el último `whiteSpace: 'nowrap'` en `OrderDetailModal.jsx`/`OrderSuppliesModal.jsx` se aplicó luego y se verificó mediante inspección de código, lint y build).*

### 5.4. Verificación de PDFs generados (inspección de texto extraído de streams PDF)
Verificados los 4 archivos generados sobre el estado real del recorrido E2E:
- `comprobante-ORD-00001.pdf` (`%PDF-`, 2.838 bytes): contiene cliente, `ORD-00001`, producto y total `$ 108.000,00`; **no contiene** `Lona Frontlight`, `m2` ni el costo interno `$ 20.000`.
- `HU25-seguimiento.pdf` (`%PDF-`, 3.098 bytes): contiene `ORD-00001` y cliente filtrado.
- `HU26-stock-critico.pdf` (`%PDF-`, 3.061 bytes): contiene `Banner Roll-Up 85x200` y `Lona Frontlight` con unidad `m2`.
- `HU29-movimientos.pdf` (`%PDF-`, 3.461 bytes): contiene `ORD-00001` y los movimientos de producto (`consumo`, `carga`, `cobertura`).

---

## 6. Limitaciones Conocidas y Decisiones de Alcance

1. **Consumo manual de insumos (HU15 B1):** las cantidades consumidas dependen de la declaración del administrador; no hay recetas automáticas (`product_supplies`) ni trazabilidad de movimientos de insumos equivalente a `product_stock_movements` (el registro queda auditado por orden en `order_supplies` y `order_status_history`).
2. **Sin reposición automática de insumos al cancelar/retroceder:** una vez consumida la materia prima en taller, cancelar o retroceder la orden conserva `order_supplies` y no devuelve automáticamente el insumo a `supplies.current_stock`. Si hubiera material recuperable, el administrador lo ajusta en `/insumos`.
3. **Sesiones JWT sin estado (Etapa 4):** cambiar la contraseña desde `/perfil` invalida enlaces de recuperación previos (`reset_token`), pero no revoca otras sesiones JWT ya abiertas antes de su vencimiento de 8 h (para revocación inmediata existe la deshabilitación de cuenta desde `/usuarios`).
4. **Migración 005 con emails duplicados preexistentes:** si una base heredada contiene correos duplicados con distinta capitalización/espacios, la migración protege los datos (no borra ni fusiona) y pospone la creación de `idx_customers_email_lower` hasta sanearlos, manteniéndose igualmente la validación aplicativa en `POST`/`PUT /api/customers`.
5. **Pendientes declarados fuera de alcance:** gestión de archivos de diseño (HU14), recetas/BOM, lotes de producción, cambio de email con verificación y reportes de rentabilidad.

---

## 7. Guía Paso a Paso para la Demostración (30 minutos)

Preparar una base de demo limpia con `schema.sql` (o migrada con `npm run migrate` sobre copia), un producto estándar sin faltantes previos con stock `4` (`Banner Roll-Up 85x200`), un insumo previo en `mts` y cuentas de prueba separadas (`admin`, `operador` y cuenta auxiliar para desactivación).

1. **0–4 min · Contexto, roles y Mi Perfil (HU17 A):** ingresar como Admin, abrir `/perfil`, mostrar correo/rol/vigencia en solo lectura, ensayar clave actual incorrecta (error en formulario sin cerrar sesión), cambiar nombre de usuario (ver cabecera), cambiar clave y reingresar. Desactivar la cuenta auxiliar en `/usuarios` y mostrar el bloqueo de acceso.
2. **4–8 min · Insumos (`m²`) y Productos:** en `/insumos` mostrar conservación de `mts` y registrar `Lona Frontlight` con `10 m²`, mínimo `6 m²` y costo `$5.000/m²`. En `/productos` mostrar `4` unidades disponibles del producto terminado.
3. **8–13 min · Clientes y Pedido (HU12 / HT-01):** en `/clientes` dar de alta un cliente y editar preferencias como Admin (mostrar aviso de PDFs reemitidos al cambiar nombre). Ingresar como Operador, mostrar permisos diferenciados en `/clientes` y `/perfil`, y crear en `/pedidos` una orden por `6` unidades verificando que el presupuesto no modifica los saldos.
4. **13–18 min · Producción y Consumo de Insumos (HU15 B1):** avanzar a `EN PRODUCCIÓN` confirmando el faltante de `2` (saldo `-2`). Como Admin, abrir `Registrar consumo de insumos` en la orden y declarar `4 m²` de lona. Verificar `6 m²` restantes, badge de alerta, aparición en HU26, costo interno de `$20.000` visible solo al Admin (oculto al Operador y ausente en el PDF del cliente) y saldo del producto aún en `-2`.
5. **18–23 min · Bloqueo de Entrega y Regularización (JYF-02):** avanzar a `COMPLETADO` (mostrar recordatorio no bloqueante). Verificar en Dashboard y HU25 `0` listos y advertencia separada de completado bloqueado por faltante; mostrar prevención de filtros incompatibles (`Pendiente + Listos`, `Entregado + Atrasados`). Como Admin cargar `2` unidades en `/productos` -> saldo `0`, `1` pedido listo en Dashboard -> entregar sin doble descuento ni nuevo descuento de lona.
6. **23–28 min · Historial de Compras e Informes:** consultar la ficha del cliente en `/clientes` (preferencias separadas de compras entregadas), abrir HU25 filtrado por cliente y descargar PDF; mostrar HU26, HU29 y permisos de HU27/HU28; desactivar y reactivar el cliente verificando la conservación del historial.
7. **28–30 min · Cierre y evolución futura:** justificar el registro explícito de insumos al fabricar frente al modelo mixto (stock + encargo) y resumir los próximos pasos (HU14 Diseños y recetas de fabricación).
