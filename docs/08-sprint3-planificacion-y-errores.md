# Planificación y Análisis de Requerimientos - Sprint 3

Este documento detalla la planificación, historias de usuario del núcleo transaccional, tareas pendientes y análisis de errores/deuda técnica correspondientes al **Sprint 3** del proyecto **JYF Lab**.

---

## 1. Tabla de Control y Seguimiento – Sprint 3

A continuación se lista el conjunto de requerimientos, módulos transaccionales y errores analizados para su ejecución durante el Sprint 3:

| ID Tarea/HU | Descripción de la HU | Estado Anterior | Estado Actual | Acción de Ajuste / Observaciones |
| :--- | :--- | :--- | :--- | :--- |
| **HU12** | **Gestión Integral de Clientes (`customers`)**: Registrar, consultar, editar y buscar clientes con sus datos de contacto y preferencias de diseño (`preferences JSONB`). | Pendiente | Pendiente | Se desarrollará `server/routes/customers.js` y la vista `InDevelopment.jsx` se reemplazará por `Clientes.jsx` con validación de formato de teléfono y email único. |
| **HU13** | **Núcleo Transaccional de Pedidos (`orders`)**: Crear y administrar órdenes de trabajo asociadas a clientes, con seguimiento de estados (`pendiente`, `en diseño`, `en producción`, `completado`, `entregado`) y cálculo del presupuesto total. | Pendiente | Pendiente | Se creará el módulo `server/routes/orders.js` y la interfaz `Pedidos.jsx`, calculando el total presupuestado en base a los insumos y servicios aplicados. |
| **HU14** | **Gestión y Versionado de Diseños (`designs`)**: Subir y vincular archivos gráficos a un pedido, registrando número de versión, tipo (mockup/final) y metadatos técnicos en JSONB (DPI, dimensiones, perfil de color). | Pendiente | Pendiente | Requiere configurar middleware `multer` en Express para almacenamiento seguro de archivos en el servidor y gestión de extensiones gráficas permitidas (AI, PSD, PDF, TIFF, PNG). |
| **HU15** | **Consumo y Descuento Automático de Insumos (`supplies`)**: Descontar automáticamente el stock de materias primas al confirmar o poner en producción un pedido, emitiendo alertas si se alcanza el stock mínimo. | Pendiente | Pendiente | Se implementará mediante transacciones SQL (`BEGIN ... COMMIT`) para garantizar consistencia entre el cambio de estado del pedido y el inventario de insumos. |
| **HU16** | **Dashboard Operativo con Métricas en Tiempo Real**: Visualización de KPIs dinámicos: cantidad de pedidos pendientes, insumos en stock crítico, facturación presupuestada del mes y trabajos terminados. | Con Errores | Pendiente | `Dashboard.jsx` cuenta actualmente con datos estáticos (mockeados); se creará el endpoint `/api/dashboard/stats` para alimentar los contadores desde PostgreSQL. |
| **HU17** | **Actualización de Perfil y Contraseña Personal**: Permitir a cualquier usuario autenticado ver y editar sus datos personales y actualizar su contraseña ingresando la clave actual. | Pendiente | Pendiente | Postergada de sprints anteriores; se implementará la vista `Profile.jsx` y el endpoint `PUT /api/auth/profile` con validación de credenciales previas vía `bcrypt`. |
| **HU18** | **Baja Lógica de Usuarios y Bloqueo de Acceso**: Permitir al administrador desactivar cuentas de operadores/administradores (`is_active = false`), impidiendo su inicio de sesión sin perder la auditoría de registros pasados. | Pendiente | Pendiente | Postergada de sprints anteriores; se agregará el botón de cambio de vigencia en `Users.jsx` y validación en `auth.js` que rechace credenciales si la cuenta está inactiva. |
| **BUG-S3-01** | **Deficiencia Estructural en `schema.sql` (Falta de Tabla Intermedia de Insumos por Pedido)**: La tabla `orders` no posee una relación N:M para detallar qué insumos y qué cantidades exactas consume cada pedido. | Con Errores | Corregido | Se incorporó en `schema.sql` la tabla asociativa `order_supplies (id_order, id_supply, quantity, unit_cost_applied)` con borrado en cascada desde `orders`. Migración: `server/db/setup_sprint3.js`. |
| **BUG-S3-02** | **Falta de Interceptor Global de Axios para Token Expirado (HTTP 401)**: Cuando expira la cookie/token JWT durante la navegación, la UI queda en estado de carga indefinido o emite errores silenciosos de red. | Con Errores | Corregido | Se implementó en `AuthContext.jsx` un interceptor de respuestas que captura el error `401`, borra la sesión y redirige a `/login` con el aviso de sesión caducada. |
| **BUG-S3-03** | **Cálculo de Stock Crítico sin Notificación Global**: Si un insumo cae por debajo del `minimum_stock` tras un pedido, no existe una alerta global fuera del catálogo de insumos. | Con Errores | Corregido | Se agregó el endpoint `GET /api/supplies/critical-count` y un badge numérico en el ítem "Insumos" del menú lateral (`Layout.jsx`) que se actualiza al navegar y al guardar cambios en Insumos. |

---

## 2. Detalle de Requerimientos y Alcance

### A. Módulo de Clientes (HU12)
* **Objetivo**: Proveer un padrón unificado de clientes particulares y corporativos.
* **Modelo**: Tabla `customers` con almacenamiento extendido en columna `preferences JSONB` (preferencias de entrega, perfiles de color preferidos, datos de facturación).
* **Endpoints**:
  * `GET /api/customers` (Búsqueda y listado)
  * `POST /api/customers` (Creación con validación de email)
  * `PUT /api/customers/:id` (Actualización)
  * `DELETE /api/customers/:id` (Baja de cliente)

### B. Módulo Transaccional de Pedidos (HU13, HU15)
* **Objetivo**: Administrar el ciclo de vida de los pedidos desde la cotización inicial hasta la entrega del producto final impreso.
* **Flujo de Estados**:
  1. `pendiente`: Cotización inicial o solicitud entrante.
  2. `en_diseno`: Asignación de assets y validación de mockups.
  3. `en_produccion`: Impresión/confección activa (se ejecuta el descuento de stock de insumos).
  4. `completado`: Trabajo terminado listo para entrega.
  5. `entregado` / `cancelado`: Cierre del pedido.
* **Ajuste de Base de Datos Necesario**:
  ```sql
  CREATE TABLE order_supplies (
      id_order_supply SERIAL PRIMARY KEY,
      id_order INT REFERENCES orders(id_order) ON DELETE CASCADE,
      id_supply INT REFERENCES supplies(id_supply),
      quantity DECIMAL(10,2) NOT NULL,
      unit_cost_applied DECIMAL(10,2) NOT NULL
  );
  ```

### C. Módulo de Diseños y Assets (HU14)
* **Objetivo**: Almacenar y versionar los archivos adjuntos a cada orden de trabajo.
* **Aspectos Técnicos**:
  * Uso de `multer` para guardar archivos en `server/uploads/designs/`.
  * Persistencia en `designs.metadata JSONB`:
    ```json
    {
      "dpi": 300,
      "color_mode": "CMYK",
      "dimensions": "100x70cm",
      "format": "PDF/X-1a"
    }
    ```

### D. Métricas y KPIs en Dashboard (HU16)
* **Objetivo**: Transformar la interfaz estática actual en un panel de control operativo conectado a PostgreSQL:
  * Conteo de órdenes por estado.
  * Insumos con `current_stock <= minimum_stock`.
  * Total facturado en el mes en curso.

---

## 3. Especificación Detallada de Mejoras Planificadas (A Implementar)

A continuación se detalla la especificación técnica de las 3 mejoras prioritarias del Sprint 3, documentadas como requerimientos listos para su desarrollo:

### **Mejora 1: Extensión Estructural del Modelo de Datos para Consumo de Insumos por Pedido (`order_supplies`)**
* **Tipo de Ajuste:** Base de Datos
* **Descripción del Problema:** La tabla `orders` en el esquema relacional actual (`schema.sql`) no dispone de una relación asociativa N:M para desglosar la cantidad exacta de materias primas consumidas en cada trabajo gráfico, ni permite congelar el costo histórico al momento de emitir la cotización, impidiendo un cálculo transparente de presupuestos y el descuento automático de stock.
* **Solución a Implementar:** 
  1. Diseñar y ejecutar la creación de la tabla relacional `order_supplies` en `schema.sql` con la siguiente estructura:
     ```sql
     CREATE TABLE order_supplies (
         id_order_supply SERIAL PRIMARY KEY,
         id_order INT REFERENCES orders(id_order) ON DELETE CASCADE,
         id_supply INT REFERENCES supplies(id_supply),
         quantity DECIMAL(10,2) NOT NULL,
         unit_cost_applied DECIMAL(10,2) NOT NULL
     );
     ```
  2. Asegurar que las claves foráneas mantengan la integridad referencial y permitan el borrado en cascada al eliminar pedidos en estado de borrador o cotización.
* **Validación Planificada:**
  * Ejecutar el script DDL en PostgreSQL y verificar que la tabla se cree correctamente sin colisiones de claves.
  * Realizar inserciones de prueba asociando un pedido con múltiples insumos.
  * Validar el cálculo del presupuesto total mediante consulta SQL agregada: `SELECT SUM(quantity * unit_cost_applied) FROM order_supplies WHERE id_order = $1`.
  * Comprobar que al eliminar un pedido de prueba, sus registros en `order_supplies` se eliminen automáticamente.

---

### **Mejora 2: Interceptor Global de Respuestas para Expiración de Sesión JWT (HTTP 401)**
* **Tipo de Ajuste:** Código de Frontend
* **Descripción del Problema:** Al caducar la cookie o token de sesión JWT mientras el usuario navega en la plataforma, las peticiones HTTP posteriores devuelven errores 401 no interceptados a nivel global, lo que ocasiona que los componentes se queden en estado de carga infinito (`loading = true`) o con errores silenciosos en la consola del navegador sin redirigir al usuario.
* **Solución a Implementar:**
  1. Configurar un interceptor de respuesta en la instancia central de Axios (`axios.interceptors.response.use`) dentro de la inicialización de la app o el contexto de autenticación (`src/context/AuthContext.jsx`).
  2. Al recibir un código `401 Unauthorized`:
     * Limpiar el estado de usuario autenticado (`setUser(null)`).
     * Redirigir de forma programática a la ruta `/login`.
     * Desplegar una notificación o alerta visual informando: *"Tu sesión ha expirado. Por favor, inicia sesión nuevamente."*
* **Validación Planificada:**
  * Iniciar sesión en la plataforma y alterar/eliminar intencionalmente la cookie de sesión o esperar su tiempo de expiración.
  * Intentar realizar una acción autenticada (ej. listar insumos o cambiar de pestaña).
  * Verificar que el interceptor capture el error 401, limpie el estado en memoria y redireccione al usuario a `/login` mostrando el mensaje correspondiente sin arrojar excepciones no controladas en consola.

---

### **Mejora 3: Alertas Globales de Stock Crítico en Menú de Navegación (Sidebar)**
* **Tipo de Ajuste:** Diseño UX / Backend
* **Descripción del Problema:** No existe visibilidad periférica ni alertas tempranas cuando el stock de un insumo cae por debajo del nivel de seguridad (`minimum_stock`), obligando al operador a entrar y revisar manualmente toda la tabla del catálogo para detectar qué insumos se están agotando.
* **Solución a Implementar:**
  1. Crear un endpoint ligero en backend (`GET /api/supplies/critical-count` en `server/routes/supplies.js`) que ejecute:
     ```sql
     SELECT COUNT(*) AS critical_count 
     FROM supplies 
     WHERE is_active = TRUE AND current_stock <= minimum_stock;
     ```
  2. Modificar el componente de navegación lateral (`Sidebar` / `Layout.jsx`) para consultar este endpoint al montar y tras acciones de actualización.
  3. Renderizar un badge dinámico con estilo de alerta (píldora roja/ámbar con la cantidad de insumos críticos) junto al ícono y texto del menú "Insumos".
* **Validación Planificada:**
  * Crear o actualizar un insumo en la base de datos para que su `current_stock` sea menor o igual a su `minimum_stock`.
  * Recargar o navegar en la aplicación y verificar que el badge en el Sidebar muestre el número exacto de insumos en alerta.
  * Cargar stock a dicho insumo para superar el mínimo y constatar que el contador se actualice y el badge se oculte si el conteo llega a cero.

---

## 4. Resumen de Estados del Sprint 3

* **Nuevas Historias Transaccionales**: 4 (`HU12`, `HU13`, `HU14`, `HU15`) - *Pendientes*.
* **Historias de Soporte y Deuda Previa**: 3 (`HU16`, `HU17`, `HU18`) - *Pendientes*.
* **Bugs y Mejoras Técnicas**: 3 (`BUG-S3-01`, `BUG-S3-02`, `BUG-S3-03`) - *Corregidos*.
* **Total de Tareas Analizadas**: 10 elementos planificados.
