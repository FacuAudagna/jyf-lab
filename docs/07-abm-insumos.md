# Módulo de Insumos (ABM de Soporte)

Este documento describe la especificación técnica y de negocio para el módulo de Insumos (`supplies`), el cual ha sido seleccionado como la **Entidad de Soporte** para el Sprint 2 del proyecto JYF Lab.

---

## 1. Justificación como Entidad de Soporte
Según las directrices de la cátedra, una entidad de soporte debe:
1. **No ser el flujo central del negocio, sino habilitarlo**: En JYF Lab, el flujo central son los Pedidos y los Diseños. Los insumos son catálogos de materia prima necesarios para estimar costos y controlar el inventario.
2. **Tener estabilidad relativa**: Los tipos de insumos (ej. papel fotográfico, vinilo mate, tinta cian) cambian con muy poca frecuencia.
3. **Presentar cardinalidad de referencia**: Otras entidades transaccionales (como el detalle de los pedidos o recetas de productos) apuntan a ella mediante claves foráneas.

---

## 2. Estructura de Datos Modificada
Se complementa la tabla `supplies` definida en el `schema.sql` original con campos de vigencia (baja lógica) y control temporal:

```sql
-- Modificaciones sobre la tabla original de insumos
ALTER TABLE supplies ADD COLUMN is_active BOOLEAN DEFAULT TRUE;
ALTER TABLE supplies ADD COLUMN created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE supplies ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
```

### Modelo de la Tabla `supplies`
* **`id_supply`** (SERIAL, PK): Identificador único.
* **`name`** (VARCHAR(100), Unique, Not Null): Nombre identificatorio del insumo.
* **`description`** (TEXT): Notas y detalles técnicos sobre el insumo (gramaje, marca).
* **`provider`** (VARCHAR(150)): Proveedor principal del insumo.
* **`unit_of_measurement`** (VARCHAR(20)): Unidad de medida (`unidades`, `mts`, `m2`, `ml`, `litros`, `kg`, `gramos`, `planchas`, `resmas`, `rollos`). La unidad `m2` (`Metros cuadrados (m²)`) se incorporó en el cierre de PP3 sin convertir registros previos en metros lineales (`mts`).
* **`current_stock`** (DECIMAL(10,2)): Cantidad actual en inventario.
* **`minimum_stock`** (DECIMAL(10,2)): Punto de reorden / stock mínimo de seguridad.
* **`unit_cost`** (DECIMAL(10,2)): Costo unitario por unidad de medida.
* **`is_active`** (BOOLEAN): Estado de vigencia para baja lógica.
* **`created_by`** (INT, FK): Usuario que registró originalmente el insumo (vinculado a `users`).
* **`updated_by`** (INT, FK): Último usuario que modificó o desactivó el insumo (vinculado a `users`).
* **`created_at`** / **`updated_at`** (TIMESTAMP): Trazabilidad de creación y cambios.

---

## 3. Endpoints del API (Backend)
Las rutas se agrupan en `server/routes/supplies.js` y requieren autenticación JWT. La modificación de datos está restringida al rol de **Administrador**.

| Método | Ruta | Rol Mínimo | Descripción |
| :--- | :--- | :--- | :--- |
| **GET** | `/api/supplies` | Operador | Obtiene la lista de insumos (admite filtros `search` e `is_active` y devuelve nombres de usuarios creador/modificador). |
| **GET** | `/api/supplies/critical-count` | Operador | Devuelve la cantidad de insumos activos con `current_stock <= minimum_stock` para el indicador del menú lateral. |
| **GET** | `/api/supplies/:id` | Operador | Detalla un insumo específico y su trazabilidad histórica de usuarios (valida ID numérico; devuelve `404` si no existe). |
| **POST** | `/api/supplies` | Administrador | Registra un nuevo insumo guardando automáticamente `created_by` y `updated_by`. |
| **PUT** | `/api/supplies/:id` | Administrador | Actualiza la información del insumo (nombre, unidad, stock, mínimo, costo, proveedor, descripción) registrando `updated_by`. Restringido a `admin` (`requireAdmin`). |
| **PATCH** | `/api/supplies/:id/status` | Administrador | Realiza la baja lógica (desactivar) o reactivación manual del insumo, actualizando `updated_by`. |

> **Consumo por orden de trabajo (HU15 B1 · Cierre PP3):** el descuento de materias primas durante la fabricación propia se realiza exclusivamente mediante `POST /api/orders/:id/supplies-consumption` (solo `admin`, mientras la orden esté en `en_produccion`). La operación descuenta `supplies.current_stock` y registra cada consumo en `order_supplies` dentro de la misma transacción ACID, congelando `unit_cost_applied`, actualizando alertas críticas y HU26, y reservando los costos internos al administrador.

---

## 4. Reglas de Negocio y Validaciones
* **Unicidad**: No se permiten dos insumos activos con el mismo nombre.
* **Campos Obligatorios**: El nombre del insumo, el proveedor, el costo unitario y el stock actual son obligatorios al crear o editar. El stock mínimo sigue siendo un valor numérico opcional (por defecto 0).
* **Rangos Numéricos**: El stock actual (`current_stock`) y el stock mínimo (`minimum_stock`) deben ser mayores o iguales a cero. El costo unitario (`unit_cost`) debe ser estrictamente mayor a cero (`costo > 0`) y admite números decimales.
* **Trazabilidad Automática**: El backend asocia automáticamente el ID de usuario del token JWT decodificado en las peticiones de creación y modificación, evitando que se puedan alterar de forma manual desde el cliente.
* **Alta siempre activa**: Todo insumo nuevo se crea activo (`is_active = true`), aunque su stock inicial sea 0; en ese caso aparece en las alertas de stock crítico.
* **Desactivación solo manual**: Quedarse sin stock no desactiva el insumo; si al modificarlo su stock queda en 0, sigue activo y aparece en las alertas de stock crítico. Solo se da de baja con la acción manual "Dar de Baja".
* **Reactivación manual y por carga de stock**: Un insumo inactivo puede reactivarse manualmente desde `PATCH /api/supplies/:id/status` (validando que no exista otro insumo activo con el mismo nombre; en la implementación vigente se permite reactivar incluso con stock `0`, quedando marcado en stock crítico hasta reponer) o automáticamente al incrementar su stock vía `PUT /api/supplies/:id`.
* **Baja Lógica / Desactivación**: La desactivación voluntaria de un insumo cambia el atributo `is_active` a `false` y preserva su vínculo histórico en `order_supplies`.
* **Control de Consumo en Producción (HU15 B1)**: Los insumos en estado `is_active = false` no figuran como elegibles en el modal de consumo de insumos (`OrderSuppliesModal`) y el servidor rechaza cualquier intento de consumirlos (`400 SUPPLY_INACTIVE`). Tampoco se permite dejar `supplies.current_stock` en negativo (`409 INSUFFICIENT_SUPPLY_STOCK`, sin cambios parciales).

---

## 5. Interfaz de Usuario (Frontend)
El componente `src/pages/Insumos.jsx` implementa una vista unificada que comprende:
1. **Buscador y Filtros**: Búsqueda por texto en tiempo real y selector de estado (Activos / Inactivos / Todos).
2. **Tabla Dinámica**: Presenta existencias, costos y proveedores con indicadores visuales de alerta si el stock actual es menor al stock mínimo.
3. **Formulario Modal**: Modal único para acciones de Alta y Edición, agregando campos para descripción y proveedor.
4. **Modal de Ficha Técnica**: Al hacer clic en cualquier insumo de la tabla, se abre una ficha técnica con toda su descripción detallada, stock, costo y la sección de **Trazabilidad e Historial** (quién lo creó, cuándo y quién fue el último usuario en modificarlo).
5. **Acciones Contextuales**: Botones de Edición y Alta deshabilitados u ocultos para usuarios con rol `operador`, limitando su uso exclusivamente al `admin`.
