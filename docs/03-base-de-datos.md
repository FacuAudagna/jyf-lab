# Módulo de Base de Datos

La aplicación utiliza PostgreSQL como motor de base de datos relacional. La interacción con la base de datos se realiza en crudo mediante sentencias SQL (sin ORMs como Prisma o Sequelize), usando la librería `pg` (node-postgres).

## El esquema (`schema.sql`)

El archivo raíz `schema.sql` es la única fuente de la verdad para la estructura de la base de datos.
Actualmente cuenta con las siguientes tablas:

1. **`users`**: Administra los usuarios del sistema (operadores, administradores). El acceso se realiza por `username` (único, obligatorio); `email` es opcional (`NULL` permitido) y cuenta con índice único normalizado `idx_users_email_lower` sobre correos no vacíos. Gestiona credenciales, roles, estado (`is_active`) y tokens de verificación/recuperación.
2. **`customers`**: Base de clientes del laboratorio (módulo completo HU12 / HT-01). Soporta campos flexibles vía `preferences JSONB` (conservando claves existentes como `tipo`, además de `favorite_products` y `notes`), baja lógica (`is_active BOOLEAN NOT NULL DEFAULT TRUE`), última actualización (`updated_at`) e índice único normalizado `idx_customers_email_lower` sobre `LOWER(BTRIM(email))` cuando el correo no es nulo/vacío (permitiendo teléfonos compartidos).
3. **`supplies`**: Control de stock e inventario de materias primas e insumos de producción.
4. **`products`**: Catálogo de productos finales comercializables (Banners, Tarjetas, Folletos, Talonarios, Vinilos) con stock actual, stock mínimo y precio de venta.
5. **`orders`**: Registro transaccional de órdenes de trabajo asociadas a clientes, con fecha de registro, fecha de entrega, correlativo formal (`ORD-XXXXX`), estado operativo, total presupuestado y trazabilidad de usuario.
6. **`order_products`**: Renglones del pedido (relación N:M) que congelan el precio unitario histórico (`unit_price_applied`) al momento de la venta y calculan subtotales.
7. **`order_supplies`**: Insumos consumidos por cada pedido (relación N:M entre `orders` y `supplies`) con cantidad (`quantity`), costo unitario histórico congelado al consumir (`unit_cost_applied`), trazabilidad de usuario y fecha (`created_by`, `created_at`), idempotencia (`operation_key`) y nota opcional (`notes`), más el índice `idx_order_supplies_order (id_order, id_order_supply)`. Se elimina en cascada junto con la orden. Creada en el Sprint 3 (BUG-S3-01) y extendida en la Migración 004 para el consumo explícito declarado por el administrador en órdenes en producción (HU15 B1).
8. **`order_status_history`**: Bitácora cronológica de hitos de taller para auditar transiciones de estado, observaciones de etapa, usuario emisor y fecha/hora.
9. **`designs`**: Referencias a archivos/diseños vinculados a una orden de trabajo.
10. **`product_stock_movements`**: Auditoría de cada cambio del **saldo disponible neto** de productos (`products.current_stock`, que descuenta compromisos de pedidos y puede ser negativo). Tipos: `alta`, `carga`, `ajuste`, `consumo` (afectación a pedido), `reintegro` (unidades reutilizables devueltas), `liberacion` (cierre de un faltante sin unidades físicas) y `cobertura` (asigna unidades libres a un faltante, cantidad 0 y `allocated_qty`). `legacy = TRUE` identifica los movimientos anteriores a la corrección de stock. Se registra desde `server/db/stockMovements.js` dentro de la misma transacción que modifica el stock.
11. **`order_stock_lines`**: afectación vigente por renglón de orden (`demand_qty`, `backed_qty`, `pending_qty`, `conserved_qty`, `pending_since`, `delivered_qty`) con restricciones que garantizan `respaldadas + faltante = demanda` y `entregadas ≤ respaldadas`. No exige un renglón por producto: las órdenes anteriores con renglones repetidos se concilian por renglón.
12. **`order_stock_events`**: auditoría de tratamientos por orden (afectación, reutilización, faltante, cobertura, devolución, conservación, descarte, liberación, conciliación, revisión, devolución declarada).
13. **`stock_operations`**: operaciones ya aplicadas por `request_id` (idempotencia), con alcance (`scope_type`, `scope_id`), tipo, actor y huella del contenido.
14. **`schema_migrations`**: migraciones versionadas aplicadas.

`orders` incorpora `row_version` (control de confirmaciones obsoletas) y `stock_review_required` / `stock_review_note` (órdenes anteriores a la corrección pendientes de conciliación). El modelo completo está en `docs/sprint-5/implementacion-stock-y-sprint5.md`.

## Migraciones

Las bases existentes se actualizan con `cd server && npm run migrate` (`server/db/migrate.js`, transaccional e idempotente). Para inicializar una base cloud vacía desde cero también existe `npm --prefix server run db:init` (`server/db/setup_cloud.js`). Antes de migrar una base con datos se debe crear un respaldo (`pg_dump -F c`). Los scripts `setup_sprint3.js`, `setup_sprint4.js` y `setup_stock_movements.js` son históricos: `setup_sprint4.js` además inserta datos de ejemplo, por lo que no debe usarse como migración. Una base nueva se crea con `schema.sql`, que ya incluye las migraciones `001` a `006`:

- `001_stock_allocation`: afectación de stock por orden, faltantes, conservación, auditoría e idempotencia.
- `002_stock_delivery_and_operation_scope`: unidades entregadas por renglón, alcance de operaciones idempotentes y renglones históricos repetidos.
- `003_fix_delivered_cycle`: corrige unidades entregadas heredadas de un ciclo anterior tras reactivar directamente en Completado.
- `004_order_supplies_consumption`: agrega `created_by`, `created_at`, `operation_key`, `notes` e índice por orden en `order_supplies` (HU15 B1).
- `005_customers_active_and_email_index`: agrega `is_active`, `updated_at`, índice de listado por vigencia/nombre e índice único normalizado `idx_customers_email_lower` en `customers` (HU12 / HT-01). Antes de crear el índice único verifica duplicados preexistentes y, si los detecta, los reporta sin borrar ni fusionar registros.
- `006_users_optional_email`: quita `NOT NULL` de `users.email`, normaliza cadenas vacías a `NULL` y crea el índice único normalizado `idx_users_email_lower` sobre correos no vacíos (acceso por nombre de usuario con correo opcional).

La sesión de PostgreSQL usa la zona `America/Argentina/Buenos_Aires` (`server/db/pool.js`).

## Conexión (Pool)

Ubicado en `server/db/pool.js`, se configura un Pool de conexiones.
Se usa un **Pool** en lugar de un cliente (Client) único porque Express atiende peticiones de forma asíncrona y concurrente. El Pool mantiene múltiples conexiones abiertas y las reutiliza, optimizando drásticamente los recursos y la velocidad de respuesta.

Requiere configurar en `server/.env` (o variables de entorno en la nube):
- **Nube (Neon / Railway / Supabase):** `DATABASE_URL` (SSL automático) y opcionalmente `DB_POOL_MAX`.
- **Desarrollo local:** `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, `DB_NAME`.

## Creación de Usuarios

Debido a que las contraseñas se almacenan en formato hash (nunca en texto plano), no se puede insertar un usuario directamente desde pgAdmin o la consola SQL sin antes hashear la clave.

Para facilitar esto, existe el script `server/create-test-user.js`.
Al ejecutar `node create-test-user.js`, el script importa `bcryptjs`, encripta la palabra "admin", y genera una entrada en la tabla de usuarios lista para usar.
