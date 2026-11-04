# Módulo de Base de Datos

La aplicación utiliza PostgreSQL como motor de base de datos relacional. La interacción con la base de datos se realiza en crudo mediante sentencias SQL (sin ORMs como Prisma o Sequelize), usando la librería `pg` (node-postgres).

## El esquema (`schema.sql`)

El archivo raíz `schema.sql` es la única fuente de la verdad para la estructura de la base de datos.
Actualmente cuenta con las siguientes tablas:

1. **`users`**: Administra los usuarios del sistema (operadores, administradores). Gestiona credenciales, roles y acceso.
2. **`customers`**: Base de clientes del laboratorio. Soporta campos flexibles vía `preferences JSONB`.
3. **`supplies`**: Control de stock e inventario de materias primas e insumos de producción.
4. **`products`**: Catálogo de productos finales comercializables (Banners, Tarjetas, Folletos, Talonarios, Vinilos) con stock actual, stock mínimo y precio de venta.
5. **`orders`**: Registro transaccional de órdenes de trabajo asociadas a clientes, con fecha de registro, fecha de entrega, correlativo formal (`ORD-XXXXX`), estado operativo, total presupuestado y trazabilidad de usuario.
6. **`order_products`**: Renglones del pedido (relación N:M) que congelan el precio unitario histórico (`unit_price_applied`) al momento de la venta y calculan subtotales.
7. **`order_supplies`**: Insumos consumidos por cada pedido (relación N:M entre `orders` y `supplies`) con la cantidad (`quantity`) y el costo unitario histórico congelado (`unit_cost_applied`). Se elimina en cascada junto con la orden. Agregada en el Sprint 3 (BUG-S3-01); en bases existentes se crea con `node server/db/setup_sprint3.js`.
8. **`order_status_history`**: Bitácora cronológica de hitos de taller para auditar transiciones de estado, observaciones de etapa, usuario emisor y fecha/hora.
9. **`designs`**: Referencias a archivos/diseños vinculados a una orden de trabajo.
10. **`product_stock_movements`**: Auditoría de cada cambio de stock de productos. Guarda tipo (`alta`, `carga`, `ajuste`, `consumo`, `reintegro`), cantidad con signo, stock anterior y resultante, motivo, orden relacionada (`ON DELETE SET NULL`), usuario y fecha. Se registra desde `server/db/stockMovements.js` dentro de la misma transacción que modifica el stock. En bases existentes se crea con `node server/db/setup_stock_movements.js`.

## Conexión (Pool)

Ubicado en `server/db/pool.js`, se configura un Pool de conexiones.
Se usa un **Pool** en lugar de un cliente (Client) único porque Express atiende peticiones de forma asíncrona y concurrente. El Pool mantiene múltiples conexiones abiertas y las reutiliza, optimizando drásticamente los recursos y la velocidad de respuesta.

Requiere las siguientes variables de entorno en el archivo `server/.env`:
- `DB_USER`
- `DB_PASSWORD`
- `DB_HOST`
- `DB_PORT`
- `DB_NAME`

## Creación de Usuarios

Debido a que las contraseñas se almacenan en formato hash (nunca en texto plano), no se puede insertar un usuario directamente desde pgAdmin o la consola SQL sin antes hashear la clave.

Para facilitar esto, existe el script `server/create-test-user.js`.
Al ejecutar `node create-test-user.js`, el script importa `bcryptjs`, encripta la palabra "admin", y genera una entrada en la tabla de usuarios lista para usar.
