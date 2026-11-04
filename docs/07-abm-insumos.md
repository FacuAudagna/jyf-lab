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
* **`unit_of_measurement`** (VARCHAR(20)): Unidad de medida (unidades, ml, mts, etc.).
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
| **GET** | `/api/supplies` | Operador | Obtiene la lista de insumos (admite filtros de búsqueda y devuelve nombres de usuarios creador/modificador en la respuesta). |
| **GET** | `/api/supplies/:id` | Operador | Detalla un insumo específico y su trazabilidad histórica de usuarios. |
| **POST** | `/api/supplies` | Administrador | Registra un nuevo insumo guardando automáticamente el `created_by` y `updated_by`. |
| **PUT** | `/api/supplies/:id` | Operador | Actualiza la información del insumo (costos, stocks, proveedor) registrando el `updated_by` del usuario autenticado (cualquier operador puede cargar stock). |
| **PATCH** | `/api/supplies/:id/status` | Administrador | Realiza la baja lógica (desactivar) o reactivación del insumo, actualizando su trazabilidad. |

---

## 4. Reglas de Negocio y Validaciones
* **Unicidad**: No se permiten dos insumos activos con el mismo nombre.
* **Campos Obligatorios**: El nombre del insumo, el proveedor, el costo unitario y el stock actual son obligatorios al crear o editar. El stock mínimo sigue siendo un valor numérico opcional (por defecto 0).
* **Rangos Numéricos**: El stock actual (`current_stock`) y el stock mínimo (`minimum_stock`) deben ser mayores o iguales a cero. El costo unitario (`unit_cost`) debe ser estrictamente mayor a cero (`costo > 0`) y admite números decimales.
* **Trazabilidad Automática**: El backend asocia automáticamente el ID de usuario del token JWT decodificado en las peticiones de creación y modificación, evitando que se puedan alterar de forma manual desde el cliente.
* **Alta siempre activa**: Todo insumo nuevo se crea activo (`is_active = true`), aunque su stock inicial sea 0; en ese caso aparece en las alertas de stock crítico.
* **Desactivación solo manual**: Quedarse sin stock no desactiva el insumo; si al modificarlo su stock queda en 0, sigue activo y aparece en las alertas de stock crítico. Solo se da de baja con la acción manual "Dar de Baja".
* **Reactivación Automática por Carga de Stock**: Si un insumo inactivo recibe carga de stock (el stock actual pasa de 0 a mayor que 0 o su stock aumenta), el sistema restablece automáticamente su estado a activo (`is_active = true`).
* **Restricción de Activación Manual**: No se permite activar manualmente (vía PATCH) un insumo cuyo stock sea 0. El sistema retornará un mensaje indicando que primero se debe cargar stock.
* **Baja Lógica / Desactivación**: La desactivación voluntaria de un insumo cambia el atributo `is_active` a `false`.
* **Control de Consumo en Frontend**: Los insumos en estado `is_active = false` no deben figurar como opciones elegibles al crear nuevas órdenes de trabajo o recetas de productos finales.

---

## 5. Interfaz de Usuario (Frontend)
El componente `src/pages/Insumos.jsx` implementa una vista unificada que comprende:
1. **Buscador y Filtros**: Búsqueda por texto en tiempo real y selector de estado (Activos / Inactivos / Todos).
2. **Tabla Dinámica**: Presenta existencias, costos y proveedores con indicadores visuales de alerta si el stock actual es menor al stock mínimo.
3. **Formulario Modal**: Modal único para acciones de Alta y Edición, agregando campos para descripción y proveedor.
4. **Modal de Ficha Técnica**: Al hacer clic en cualquier insumo de la tabla, se abre una ficha técnica con toda su descripción detallada, stock, costo y la sección de **Trazabilidad e Historial** (quién lo creó, cuándo y quién fue el último usuario en modificarlo).
5. **Acciones Contextuales**: Botones de Edición y Alta deshabilitados u ocultos para usuarios con rol `operador`, limitando su uso exclusivamente al `admin`.
