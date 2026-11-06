# Documento de Implementación – Sprint 4: Entidad Transaccional "Pedidos"

**Proyecto:** JYF Lab – Laboratorio de Diseño Gráfico e Impresión  
**Materia:** Práctica Profesionalizante III  
**Alumno:** Facundo Audagna  
**Fecha:** Septiembre 2026  

> **Actualización 05/11/2026:** el descuento y reintegro de stock descriptos en este documento corresponden a la entrega del Sprint 4. Fueron corregidos (reintegro según recuperabilidad, faltantes por orden con bloqueo de entrega, trabajo conservado y conciliación): ver `docs/sprint-5/implementacion-stock-y-sprint5.md`.

---

## 1. Resumen Ejecutivo del Sprint

El **Sprint 4** comprende el desarrollo del núcleo transaccional de negocio para **JYF Lab**, centrado en la entidad **Órdenes de Trabajo y Pedidos** (`orders`). Este módulo articula el catálogo de productos terminados (`products`), la base de clientes (`customers`), la emisión y congelamiento histórico de cotizaciones (`order_products`), el seguimiento secuencial en taller gráfico mediante una máquina de estados con auditoría (`order_status_history`), el control y descuento automático de existencias físicas (`HU23`), la baja lógica con reposición de inventario (`HU24`), y la generación oficial de comprobantes de taller en formato PDF (`HU21`). Además, toda la interfaz se adaptó a la tablet de referencia del taller, la Samsung Galaxy Tab A11, en ambas orientaciones (sección 7.10).

---

## 2. Historias de Usuario Desarrolladas y Criterios de Aceptación

A continuación se detalla la correspondencia entre las especificaciones planificadas y la solución técnica implementada:

| Código | Historia de Usuario | Estado | Componentes Involucrados |
| :--- | :--- | :---: | :--- |
| **HU19** | **Consulta y Filtros de Pedidos**: Listar órdenes con badges distintivos de estado, buscador en tiempo real (por Cliente o N° Orden) y filtro flexible de fechas (Registro o Entrega). | **Completada** | `src/pages/Pedidos.jsx`, `GET /api/orders` |
| **HU20** | **Alta de Pedido Maestro-Detalle**: Registro de orden con selección obligatoria de cliente registrado (con soporte de alta rápida), fecha de entrega y tabla dinámica de renglones con congelamiento de precios históricos unitarios en transacción atómica. | **Completada** | `src/pages/Pedidos.jsx`, `POST /api/orders`, `PUT /api/orders/:id` |
| **HU21** | **Detalle y Ficha Técnica de Orden**: Ficha técnica solo lectura con información de contacto del cliente, desglose de productos con importes históricos, línea de tiempo de taller y emisión de comprobante oficial en PDF (`pdfkit`). | **Completada** | `src/pages/Pedidos.jsx`, `GET /api/orders/:id`, `GET /api/orders/:id/pdf` |
| **HU22** | **Transición de Estados de Taller**: Avance secuencial (`Pendiente ➔ En Diseño ➔ En Producción ➔ Completado ➔ Entregado`) impidiendo saltos inválidos hacia adelante, registrando observaciones y marcas temporales. Desde la auditoría de octubre también permite volver a estados anteriores y reactivar órdenes canceladas (sección 7.4). | **Completada** | `src/pages/Pedidos.jsx`, `PATCH /api/orders/:id/status`, `order_status_history` |
| **HU23** | **Descuento Automático de Stock**: Al pasar a "En Producción", se valida disponibilidad con bloqueo transaccional (`FOR UPDATE`). Ante faltantes, emite alerta con tabla de faltantes y botón de acceso a `/productos`; si alcanza, descuenta existencias automáticamente. | **Completada** | `server/routes/orders.js`, `src/pages/Pedidos.jsx`, `src/pages/Productos.jsx` |
| **HU24** | **Cancelación y Reintegro de Stock**: Baja lógica de la orden con motivo (si falta o tiene menos de 10 caracteres se advierte, sin bloquear; sección 7.9). Si la orden estaba en producción o completada, repone de inmediato las cantidades al stock físico en una transacción SQL atómica. | **Completada** | `server/routes/orders.js`, `POST /api/orders/:id/cancel` |

---

## 3. Modelo Relacional de Base de Datos (PostgreSQL)

Se implementó y migró la siguiente estructura en la base de datos `jyf-lab-db`:

### 3.1. Tabla `products` (Catálogo Comercial de Imprenta)
```sql
CREATE TABLE products (
    id_product SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    unit_of_measurement VARCHAR(20) DEFAULT 'unid.',
    price DECIMAL(15,2) NOT NULL DEFAULT 0,
    current_stock DECIMAL(10,2) NOT NULL DEFAULT 0,
    minimum_stock DECIMAL(10,2) NOT NULL DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### 3.2. Tabla `orders` (Cabecera de Órdenes de Trabajo)
```sql
CREATE TABLE orders (
    id_order SERIAL PRIMARY KEY,
    order_number VARCHAR(20) UNIQUE NOT NULL, -- Correlativo formal ej: ORD-00104
    id_customer INT REFERENCES customers(id_customer),
    creation_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    delivery_date DATE NOT NULL,
    status VARCHAR(30) DEFAULT 'pendiente',
    total_budgeted DECIMAL(15,2) DEFAULT 0,
    observaciones TEXT,
    cancellation_reason TEXT,
    created_by INT REFERENCES users(id_user),
    updated_by INT REFERENCES users(id_user),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### 3.3. Tabla `order_products` (Renglones y Precios Históricos)
```sql
CREATE TABLE order_products (
    id_order_product SERIAL PRIMARY KEY,
    id_order INT NOT NULL REFERENCES orders(id_order) ON DELETE CASCADE,
    id_product INT NOT NULL REFERENCES products(id_product),
    quantity DECIMAL(10,2) NOT NULL,
    unit_price_applied DECIMAL(15,2) NOT NULL, -- Precio congelado al momento del alta
    subtotal DECIMAL(15,2) NOT NULL
);
```

### 3.4. Tabla `order_status_history` (Bitácora de Taller y Trazabilidad)
```sql
CREATE TABLE order_status_history (
    id_history SERIAL PRIMARY KEY,
    id_order INT NOT NULL REFERENCES orders(id_order) ON DELETE CASCADE,
    previous_status VARCHAR(30),
    new_status VARCHAR(30) NOT NULL,
    notes TEXT,
    created_by INT REFERENCES users(id_user),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

---

## 4. Endpoints y Lógica de Negocio (Backend)

Todos los endpoints residen en `server/routes/orders.js`, `server/routes/products.js` y `server/routes/customers.js` protegidos por el middleware `verifyToken`:

1. **`GET /api/orders`**:
   * Soporta filtros combinados por query params: `search`, `status`, `date_type` (`creation` o `delivery`), `from` y `to`.
   * Realiza `LEFT JOIN` con `customers` y `users` para entregar información lista para renderizar.
2. **`GET /api/orders/:id`**:
   * Entrega la cabecera completa, el desglose de productos con precios unitarios congelados y la lista cronológica de hitos de taller para renderizar la línea de tiempo.
3. **`GET /api/orders/:id/pdf`**:
   * Genera dinámicamente un comprobante formal con encabezado institucional, datos de cliente, desglose de ítems, total presupuestado y observaciones mediante la librería `pdfkit`.
4. **`POST /api/orders`**:
   * Ejecuta una transacción SQL (`BEGIN ... COMMIT`).
   * Calcula subtotales con los precios vigentes del catálogo y genera el código correlativo `ORD-XXXXX` a partir del último número emitido (después de `ORD-00104` sigue `ORD-00105`), independientemente del `id_order` interno.
   * La generación del número toma un bloqueo consultivo de transacción (`pg_advisory_xact_lock`), por lo que las altas simultáneas se serializan y nunca reciben el mismo número.
   * Inserta en `orders`, `order_products` y el hito inicial en `order_status_history`.
   * **Validaciones comunes al alta y la edición** (error 400 con mensaje claro): el cliente debe existir; la fecha estimada de entrega es obligatoria, tiene que ser una fecha real (`2026-02-30` se rechaza); si es anterior a hoy responde 409 `PAST_DELIVERY_DATE` y se guarda solo si el usuario confirma (`confirm_past_date: true`); cada renglón necesita un producto y una cantidad mayor a cero; y no se admite el mismo producto en dos renglones (hay que unificarlos sumando las cantidades).
5. **`PUT /api/orders/:id`**:
   * Permite editar datos y renglones **únicamente si la orden se encuentra en estado 'pendiente'**. Si ya avanzó de estado, rechaza la solicitud con error 400.
   * **Precios congelados en la edición**: los productos que ya estaban en la orden conservan el precio unitario del alta aunque el catálogo haya cambiado; solo los productos agregados en la edición toman el precio vigente, y deben estar activos.
   * Una orden atrasada (fecha de entrega ya vencida) puede editarse sin cambiar la fecha; si se cambia por otra fecha pasada, se pide la misma confirmación que en el alta.
6. **`PATCH /api/orders/:id/status`**:
   * Valida la secuencia estricta: `pendiente` ➔ `en_diseno` ➔ `en_produccion` ➔ `completado` ➔ `entregado`.
   * **Descuento de Stock (HU23)**: Al avanzar a `en_produccion`, suma las cantidades por producto y bloquea los registros con `FOR UPDATE` en orden de `id_product`, para que dos órdenes que comparten productos no se bloqueen mutuamente. Si algún producto no cuenta con existencias, deshace la transacción y responde 409 `INSUFFICIENT_STOCK` con `missing` (solo los faltantes) y `stock_check` (todos los productos de la orden con stock actual, requerido, unidad y diferencia, para mostrar "OK" en los que alcanzan). Si el usuario confirma (`allow_negative_stock: true`), descuenta igual y el stock puede quedar negativo; el faltante se anota en el historial de la orden y en el movimiento de stock. Si hay stock, descuenta automáticamente y emite alertas de stock crítico si `stock <= stock_minimo`.
   * Los mensajes de respuesta y las notas automáticas del historial usan el nombre legible del estado (`EN DISEÑO`, `EN PRODUCCIÓN`) en lugar del código interno (`en_diseno`).
7. **`POST /api/orders/:id/cancel`**:
   * El motivo es opcional: si no se informa, el historial registra "Cancelada sin motivo informado." (la interfaz advierte antes de confirmar).
   * Impide cancelar órdenes en estado `entregado` (este bloqueo se mantiene).
   * **Reintegro de Stock (HU24)**: Si la orden estaba en `en_produccion` o `completado`, restituye automáticamente las cantidades consumidas a `products.current_stock` y registra un movimiento de tipo `reintegro` por producto en `product_stock_movements`.
8. **Órdenes Inexistentes**: Todos los endpoints con `:id` responden **404 "Orden no encontrada."** si el identificador no es numérico o si la orden no existe (antes algunos devolvían 400 o 500).
9. **Arranque del Servidor**: Si el puerto configurado ya está ocupado, `server/index.js` informa "No se pudo iniciar el servidor: el puerto 3001 ya está en uso por otro proceso." y termina con código 1, en lugar de anunciar que el servidor está corriendo.
10. **Cierre de Transacciones en Rechazos Tempranos**: Todo `return` anticipado dentro de una transacción (transición inválida, orden en estado terminal, orden ya cancelada o entregada) ejecuta `ROLLBACK` antes de responder. Sin esto, la conexión volvía al pool en estado *idle in transaction* manteniendo el bloqueo `FOR UPDATE` sobre la orden, y las operaciones siguientes sobre la misma orden quedaban esperando indefinidamente.
11. **Autenticación**: el login devuelve el usuario con la misma forma que `/api/auth/me` (`id_user`, `username`, `email`, `role`) y rechaza con 403 las cuentas desactivadas (`is_active = false`).

---

## 5. Diseño de Interfaz y Experiencia de Usuario (Frontend)

Siguiendo las directrices de la cátedra y las decisiones de diseño del proyecto:
1. **Librería de Íconos Vectoriales**: Se integró **`lucide-react`**, eliminando por completo cualquier uso de emojis del sistema. Todos los botones de acción (`Eye`, `Pencil`, `FastForward`, `Ban`, `Trash2`), estados de taller y alertas utilizan íconos vectoriales SVG nítidos y escalables.
2. **Componente `Pedidos.jsx`**:
   * Barra de filtros multifunción con buscador en tiempo real, selector de estados con badges cromáticos y rango de fechas.
   * Tabla dinámica de órdenes con botones de acción contextuales según el estado de la orden.
   * Paginación de 5 pedidos por página con botones numerados (`< 1 2 3 >`) y contador "Mostrando X de Y pedidos", más control de estados vacíos ("Sin resultados").
   * Modales modulares para Alta/Edición, Ficha Técnica con línea de tiempo interactiva, Transición de Estados, Alerta de Stock Insuficiente con acceso directo a `/productos`, Confirmación de Cancelación con advertencia de reintegro y Alta Rápida de Clientes.
   * **Alta de pedido**: el selector de cliente arranca en "-- Seleccione un cliente registrado --" (sin preselección), tal como indica el mockup de HU20.
   * **Transición de Estados (HU22)**: la línea de tiempo muestra los cinco estados con su nombre completo, la fecha y hora en que se alcanzó cada paso cumplido (`05/10 17:10 hs`) y las marcas "Paso Actual" y "Próximo Paso". El usuario elige entre las opciones de radio "Avanzar orden a: [próximo estado]", "Volver orden a: [estado anterior]" (ver sección 7.4) o "Cancelar orden de trabajo"; esta última abre la confirmación de cancelación de HU24 y usa las observaciones escritas como motivo inicial.
   * **Alerta de Stock Insuficiente (HU23)**: la tabla lista todos los productos de la orden con sus unidades, marcando "Faltan X" en los que no alcanzan y "OK" en el resto.
   * **Confirmación de Cancelación (HU24)**: si la orden está en producción o completada, muestra el estado actual como badge y la lista de productos y cantidades que se reintegrarán al stock.
   * Los estados se muestran siempre con su nombre legible (`EN DISEÑO`, `EN PRODUCCIÓN`) en avisos, línea de tiempo e historial.
   * Fechas con formato fijo independiente del navegador: `05/09/2026` en el listado y `05/09/2026 10:30 hs` en la ficha técnica y el historial, como en el mockup de HU21.
   * El alta de pedido usa los encabezados del mockup de HU20 ("PRECIO UNIT. HISTÓRICO" y "ACCIÓN").
   * En el alta y la edición, un producto ya elegido en un renglón aparece deshabilitado en los demás selectores, y "Agregar producto" propone el primero que todavía no está en la orden. Al editar, los productos existentes muestran su precio congelado; si un producto fue desactivado del catálogo, sigue apareciendo marcado como "(inactivo)".
   * La fecha estimada de entrega se propone a tres días calculada en hora local (antes se usaba UTC y después de las 21 hs podía correrse un día) Si se elige una fecha anterior a hoy, el formulario lo indica y al guardar pide confirmación ("Guardar igual" / "Revisar fecha"); conservar la fecha original de una orden atrasada no la pide.
   * En pantallas angostas, la tabla de órdenes y las tablas de los modales se desplazan horizontalmente en lugar de cortar columnas.
   * Los botones primarios y secundarios deshabilitados se ven atenuados (opacidad reducida y cursor `not-allowed`), por ejemplo mientras se está guardando.
3. **Componente `Productos.jsx`**:
   * Vista agregada al menú lateral (`Sidebar`) para consultar el catálogo de productos terminados y su stock. Las acciones de alta, edición, stock y baja son exclusivas del administrador (ver sección 7.2).

---

## 6. Pruebas de Integración y Validación

Se ejecutaron pruebas automatizadas de base de datos verificando:
* Creación atómica de pedidos y cálculo exacto de subtotales y presupuestos totales.
* Avance secuencial entre estados y persistencia en `order_status_history`.
* Rechazo de avance a producción ante stock insuficiente y emisión del detalle de faltantes.
* Descuento físico verificado en `products.current_stock` al ingresar a producción.
* Restitución exacta de stock al inventario al ejecutar la cancelación de una orden en producción.
* Compilación limpia en Vite (`npm run build`) con 0 advertencias de sintaxis y 0 errores.

Además se realizó una prueba integral de punta a punta (API + base de datos + interfaz):
* **API**: 54 verificaciones sobre autenticación, HU19–HU24 y BUG-S3-01/02/03, todas exitosas. Al finalizar no quedaron conexiones *idle in transaction* ni bloqueos pendientes.
* **Interfaz**: alta de orden, filtros y búsqueda, paginación, ficha técnica, descarga del comprobante PDF, avance de estados con descuento de stock, alerta de stock insuficiente, cancelación con reintegro, badge de insumos críticos actualizado en vivo y aviso de sesión caducada (que no aparece al cerrar sesión manualmente).
* **Ajustes posteriores a la prueba integral** (19 verificaciones de API y revisión en la interfaz): numeración correlativa desde `ORD-00105`, cuatro altas simultáneas con números distintos (con la versión anterior dos de ellas fallaban por número duplicado), 404 en todos los endpoints con órdenes inexistentes, nombres legibles de estados y modales alineados a los mockups de HU20, HU22, HU23 y HU24.
* **Auditoría de lógica de negocio** (19 verificaciones de API, todas exitosas): rechazo de productos repetidos, fechas pasadas o inexistentes y clientes inexistentes; edición con precios congelados y total recalculado; rechazo de productos inactivos agregados en la edición; edición de órdenes atrasadas; faltante de stock calculado sobre el total por producto; descuento y reintegro exactos; forma unificada del usuario en login y `/me`.
* **Usuarios**: la pantalla de gestión reconoce al usuario conectado (muestra "(vos)" y no permite cambiar su propio rol ni deshabilitarse) y la ruta `/usuarios` solo es accesible para administradores también desde la URL, no solo ocultando el enlace del menú.
* La base de datos se restauró a su estado previo al terminar las pruebas.

---

## 7. Estandarización de Interfaz y Ajustes de Flujo de Trabajo (Octubre 2026)

Revisión general orientada a que todas las pantallas se vean y se comporten igual, y a que el sistema acompañe el trabajo real del taller (correcciones de stock, errores de carga, clientes que llegan por mostrador).

### 7.1. Capa de interfaz compartida
* **Estilos globales** en `src/styles/ui.css` (importado en `main.jsx`): barra de herramientas, buscador, filtros, botones (`btn-primary`, `btn-secondary`, `btn-danger`, botones de acción con ícono), tablas (`custom-table`), paginación, etiquetas (`pill-*`, `badge-stock-*`, badges de estado), mensajes (`alert-*`), modales, formularios, fichas de detalle y reglas responsive. Se eliminó `Productos.css` y `Pedidos.css` quedó solo con lo propio de pedidos (línea de tiempo, historial, opciones de estado, alerta de faltantes).
* **Utilidades**: `src/utils/format.js` (moneda `$ 1.234,50`, cantidades, fechas `dd/mm/aaaa`, horas `HH:mm hs`, fecha local para inputs, días hasta una fecha) y `src/utils/orderStatus.js` (nombres, colores, estado siguiente y anterior).
* **Componentes**: `AlertMessage` (éxito, advertencia, error, información), `ConfirmModal` (confirmaciones, con variante peligrosa), `Pagination` ("Mostrando X de Y" + páginas) y `StatusBadge`.
* **Hooks**: `usePagination` (5 por página en Pedidos según el mockup; 10 en Insumos, Productos y Usuarios) y `useFlash` (mensajes de éxito que se cierran solos a los 5 s; los errores quedan hasta que el usuario los cierra).
* **Sin `alert()` ni `confirm()` del navegador**: todos los avisos se muestran dentro del sistema, en el lugar donde ocurre la acción (por ejemplo, un error al guardar la orden aparece dentro del modal de la orden).
* **Insumos y Usuarios** se rehicieron con los mismos componentes que Pedidos y Productos: íconos `lucide-react`, montos en formato argentino, buscador, paginación, confirmación antes de desactivar/reactivar y ficha de detalle.

### 7.2. Permisos: precios y stock solo los modifica un administrador
* Nuevo middleware `server/middleware/requireAdmin.js` (403 "Acceso denegado. Se requiere rol de administrador."), usado en usuarios, insumos y productos.
* En productos, las consultas (`GET`) son para todos los usuarios; el alta, la edición, el stock y la activación/desactivación requieren rol `admin`.
* El operador ve el catálogo con un aviso informativo y puede consultar el historial de stock. Si al pasar una orden a producción falta stock, puede avanzar igual (sección 7.9) y se le sugiere avisar a un administrador para que registre la carga (el botón "Ir a Productos" solo se muestra al admin).
* `verifyToken` consulta en cada solicitud el rol y el estado de la cuenta en la base de datos: si un admin deshabilita una cuenta o le quita el rol de administrador, el cambio se aplica de inmediato, sin esperar a que venza el token.

### 7.3. Auditoría de movimientos de stock
* Nueva tabla `product_stock_movements` (ver `schema.sql` §5.2 y `docs/03-base-de-datos.md`), creada con `node server/db/setup_stock_movements.js`.
* Cada cambio de stock queda registrado con tipo, cantidad con signo, stock anterior y resultante, motivo, orden relacionada y usuario:
  * `alta`: stock inicial de un producto nuevo.
  * `carga`: ingreso de mercadería (referencia opcional, por ejemplo el número de remito).
  * `ajuste`: corrección por conteo físico; el motivo es recomendado (se advierte si falta o es corto). Si el conteo coincide con el stock, se registra con cantidad 0 como "Conteo verificado sin diferencias."
  * `consumo`: descuento automático al pasar una orden a producción.
  * `reintegro`: devolución por cancelación o retroceso de una orden.
* La edición de datos del producto ya no modifica el stock: se hace únicamente desde "Cargar o ajustar stock", para que nunca quede un cambio sin registrar.
* Endpoints: `PATCH /api/products/:id/stock` (`mode: carga | ajuste`), `PATCH /api/products/:id/status`, `GET /api/products/:id/movements`. En la interfaz, el botón "Historial de stock" muestra la tabla de movimientos.

### 7.4. Retroceso de estado y reactivación de órdenes canceladas
* Endpoint `POST /api/orders/:id/revert` con `target_status`, `reason` (opcional) y `allow_negative_stock`. Si no se indica destino, vuelve al estado inmediato anterior.
* **Destinos permitidos** (`GET /api/orders/:id` los devuelve en `revert_targets`):
  * Desde cualquier estado del flujo, incluido `entregado`, a **cualquier estado anterior** (por ejemplo, `completado` → `pendiente`).
  * Una orden `cancelada` se **reactiva** en el estado que tenía al cancelarse o en uno anterior (se toma del historial).
  * Desde `pendiente` no hay retroceso posible.
* **Stock**: la orden tiene el stock descontado mientras está en `en_produccion`, `completado` o `entregado`.
  * Si pasa de uno de esos estados a `pendiente` o `en_diseno`, se reintegra lo descontado (movimientos `reintegro`).
  * Si una cancelada se reactiva en `en_produccion` o `completado`, se vuelve a descontar (movimientos `consumo`); si falta stock aplica la misma advertencia que al avanzar.
  * Entre estados que ya tienen el stock descontado (por ejemplo, `entregado` → `completado`) el stock no cambia.
* El historial guarda `Retroceso: <motivo>` o `Reactivación: <motivo>` con el autor; sin motivo, anota que no se informó.
* En la interfaz, el modal de estado ofrece "Volver orden a:" con un selector de destinos y una explicación del efecto sobre el stock. Las órdenes canceladas muestran el botón "Reactivar orden".
* Contempla errores reales de carga (avanzar o cancelar por equivocación) y cambios del cliente después de aprobar el diseño, sin tener que cargar la orden de nuevo.

### 7.5. Cliente rápido con email opcional
* En el alta rápida desde la orden, el teléfono es obligatorio y el email pasa a ser opcional (muchos clientes de mostrador no lo dan). Si se carga, se valida el formato y que no esté repetido.

### 7.6. Dashboard con datos reales
* Nuevo endpoint `GET /api/dashboard/summary`.
* Tarjetas: pedidos activos, pedidos atrasados (pendiente, en diseño o en producción con entrega vencida), listos para entregar y stock crítico (insumos + productos).
* Paneles: pedidos atrasados, entregas de los próximos 3 días, pedidos listos para entregar (si la fecha pasó se indica "Entrega vencida hace X días"), distribución de pedidos por estado y tabla de stock crítico.
* En el listado de pedidos, las órdenes activas con fecha vencida muestran la etiqueta "Atrasado X días".

### 7.7. Gestión de usuarios
* Nuevo endpoint `PATCH /api/users/:id/status` para habilitar o deshabilitar el acceso (el admin no puede deshabilitarse a sí mismo). El cambio de rol y el de acceso piden confirmación.

### 7.8. Verificación
* **API**: 44 verificaciones exitosas (permisos por rol, carga/ajuste/historial de stock, cliente sin email, ciclo completo de retroceso con la secuencia de movimientos consumo → reintegro → consumo → reintegro, dashboard, corte inmediato de sesión al deshabilitar una cuenta y al quitar el rol de admin, sin transacciones colgadas).
* **Interfaz**: Dashboard, Insumos, Productos (ajuste por conteo e historial), Pedidos (etiqueta de atraso y modal de retroceso), Usuarios y vista restringida del operador.
* `npx eslint src` sin errores y `npm run build` exitoso. La base de datos se restauró a su estado previo.

### 7.9. Validaciones convertidas en advertencias
Por decisión del equipo, las validaciones que frenaban el trabajo del taller ahora advierten y el usuario decide. Cuando la decisión afecta datos, el backend responde **409** con `requires_confirmation: true`, un `code` y el texto de la advertencia; la interfaz muestra la advertencia y reenvía la solicitud con la confirmación.

| Situación | Comportamiento actual |
| :--- | :--- |
| Stock insuficiente al pasar a producción (HU23) | 409 `INSUFFICIENT_STOCK`. Modal "ADVERTENCIA" con la tabla de faltantes y los botones "Cancelar" / "Avanzar igual" (`allow_negative_stock`). El stock queda negativo y se anota en el historial. |
| Fecha de entrega anterior a hoy | 409 `PAST_DELIVERY_DATE`. Confirmación "Guardar igual" / "Revisar fecha" (`confirm_past_date`). |
| Retroceso de estados | Varios pasos, desde Entregado y reactivación de canceladas (sección 7.4). |
| Insumo con stock 0 al reactivar | Se reactiva; el modal de confirmación avisa que quedará en stock crítico. |
| Motivos de cancelación, retroceso y ajuste | Opcionales. Si faltan o tienen menos de 10 caracteres se muestra una advertencia y se puede confirmar. |
| Conteo igual al stock actual | Se registra como "Conteo verificado sin diferencias" (cantidad 0). |

**Bloqueos que se mantienen:** productos inactivos en renglones nuevos, edición de órdenes fuera de "Pendiente", cancelar una orden entregada y los datos obligatorios o con formato (cliente, fecha válida, productos, cantidades, teléfono, proveedor, costos y precios).

En los productos, un stock negativo se muestra como "(Faltante)" en rojo y cuenta como stock crítico en el Dashboard.

**Verificación**: 33 pruebas de API exitosas. Cubren las advertencias de fecha y de stock (sin confirmar devuelven 409 y no modifican nada; confirmadas guardan y anotan el faltante), el retroceso de varios pasos y desde Entregado con el reintegro de stock correcto, la cancelación sin motivo, la reactivación limitada al estado previo con nuevo descuento de stock, el conteo verificado, el ajuste sin motivo, la reactivación de un insumo con stock 0, que cancelar una orden entregada sigue bloqueado y que no quedan transacciones colgadas.

### 7.10. Diseño responsive para tablet (Samsung Galaxy Tab A11)
El sistema se adaptó al dispositivo de referencia del taller, la **Galaxy Tab A11** (pantalla de 1340×800 px con escala ≈1,33). En el navegador eso equivale a una ventana de **≈1006×601 px en horizontal** y **≈601×1006 px en vertical**. Se trabajó solo con CSS y con cambios mínimos en los componentes. En escritorio, por encima de 1100 px, la interfaz no cambia.

| Rango de ancho | Orientación de la tablet | Comportamiento |
| :--- | :--- | :--- |
| 721 a 1100 px | Horizontal | El menú lateral pasa de 260 px a un **riel de 92 px** con ícono y nombre corto, y entra completo en la altura de la pantalla, incluido "Cerrar Sesión". Las tablas reducen el padding de las celdas y permiten encabezados en dos líneas, así que las 7 columnas de Pedidos, Productos, Insumos y Usuarios entran **sin scroll horizontal**. |
| Hasta 720 px | Vertical | El menú lateral se oculta y se abre con el botón **☰** de la barra superior, como **panel desplegable** con fondo oscurecido. Se cierra con la X, tocando afuera o al elegir una sección. Si hay insumos en stock crítico, el botón muestra un punto rojo. Las tablas principales muestran **cada fila como una tarjeta**: el nombre como título, los datos en 3 columnas con su etiqueta y las acciones al pie. Buscadores y filtros ocupan el ancho completo. |
| Pantallas táctiles | Ambas | Los botones de acción de las filas pasan de 32 a **40 px**, y los botones principales y los campos de formulario tienen al menos 44 px de alto, para tocarlos con el dedo sin errores. |

**Modales:** en tablet, el encabezado y el pie de cada modal quedan fijos y solo se desplaza el contenido. Así los botones "Guardar", "Confirmar" y "Cancelar" están siempre visibles, aunque la altura útil en horizontal es de solo ≈520 px. La ficha técnica, la línea de tiempo de estados y el historial también se ajustan al ancho vertical.

**Archivos modificados:** `src/components/Layout.jsx` (menú armado desde una lista de secciones, botón ☰ y panel desplegable), `src/pages/Dashboard.css` (riel y panel desplegable), `src/styles/ui.css` (tablas como tarjetas, filtros, modales y áreas táctiles), `src/pages/Pedidos.css` (historial y línea de tiempo), y las tablas de `Pedidos.jsx`, `Productos.jsx`, `Insumos.jsx` y `Users.jsx`, que reciben la clase `table-stack` y el atributo `data-label` en cada celda.

**Verificación:** se probó en el navegador emulando la tablet en ambas orientaciones, con escala 1,33 y modo táctil. Se revisaron Dashboard, Pedidos (tabla, Nueva Orden, ficha técnica y cambio de estado), Productos, Insumos y Usuarios. En ninguna pantalla hay desborde horizontal de la página y los modales entran en la altura disponible. `npx eslint src` no muestra errores y `npm run build` es exitoso.
