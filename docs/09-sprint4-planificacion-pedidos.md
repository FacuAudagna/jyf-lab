# Sprint Backlog – Sprint 4: Entidad Transaccional "Pedidos"

**Proyecto:** JYF Lab – Laboratorio de Diseño Gráfico e Impresión  
**Materia:** Práctica Profesionalizante III  
**Alumno:** Facundo Audagna  

---

## Tabla de Sprint Backlog (Sprint 4)

| Nro | Historia de Usuario | Prioridad | Estimación | Dependencias |
| :--- | :--- | :---: | :---: | :--- |
| **HU19** | **Consulta de Pedidos**: Como operador/administrador, quiero listar y filtrar las órdenes de trabajo por estado, cliente o fecha para monitorear la producción y acceder a cada orden. | Alta | 4hs | Ninguna |
| **HU20** | **Alta de Pedido (Maestro-Detalle)**: Como operador/administrador, quiero registrar un nuevo pedido seleccionando un cliente y agregando productos dinámicamente con cálculo automático de totales para formalizar la orden de trabajo. | Alta | 6hs | HU19 |
| **HU21** | **Detalle de Pedido**: Como operador/administrador, quiero visualizar la ficha técnica y el desglose de productos con precios históricos congelados para consultar los datos del trabajo sin riesgo de edición. | Media | 3hs | HU19, HU20 |
| **HU22** | **Transición de Estados del Pedido**: Como operador/administrador, quiero actualizar el estado de un pedido según el flujo de taller para coordinar el avance del trabajo gráfico. | Alta | 4hs | HU20 |
| **HU23** | **Descuento Automático de Stock de Productos**: Como sistema, quiero validar disponibilidad y descontar automáticamente del inventario los productos solicitados cuando la orden pasa a producción para evitar quiebres de stock. | Alta | 4hs | HU20, HU22 |
| **HU24** | **Cancelación de Pedido y Reintegro de Stock**: Como administrador/operador, quiero cancelar un pedido ingresando un motivo obligatorio y reponiendo el stock de productos al inventario si ya estaba en producción para registrar la baja lógica de la orden. | Media | 3hs | HU22, HU23 |

---

## Historias de Usuario de Pedidos

### HU19: Como operador/administrador, quiero listar y filtrar las órdenes de trabajo por estado, cliente o fecha para monitorear la producción y acceder a cada orden.

* **Criterios de Aceptación**:
  * **Dado** que existen pedidos registrados, **cuando** el usuario ingresa a la sección Pedidos, **entonces** el sistema muestra una tabla con N° de Orden, Cliente, Fecha de Registro, Fecha de Entrega, Total Presupuestado, Estado y Acciones, paginada de a 5 pedidos.
  * **Dado** que el usuario está en el listado de pedidos, **cuando** escribe parte del nombre del cliente o del N° de Orden en el buscador, **entonces** la tabla se actualiza en tiempo real y muestra solo los pedidos que coinciden.
  * **Dado** que el usuario está en el listado de pedidos, **cuando** elige un estado en el filtro ("Pendiente", "En Diseño", "En Producción", "Completado", "Entregado" o "Cancelado"), **entonces** el sistema muestra solo los pedidos que se encuentran en ese estado.
  * **Dado** que el usuario está en el listado de pedidos, **cuando** elige filtrar por Fecha de Registro o por Fecha de Entrega e indica un rango Desde / Hasta, **entonces** el sistema muestra solo los pedidos cuya fecha está dentro de ese rango.
  * **Dado** que el listado muestra pedidos, **cuando** el usuario observa cada fila, **entonces** el estado aparece con una etiqueta de color distintivo y, si la fecha de entrega ya pasó y el pedido sigue en curso, se indica "Atrasado N días".
  * **Dado** que el usuario aplicó una búsqueda o filtros, **cuando** ningún pedido coincide, **entonces** el sistema muestra el mensaje "Sin resultados para los filtros seleccionados".

* **Prototipo de Interfaz/Mockup**:

```text
+---------------------------------------------------------------------------------------------------------+
|  ÓRDENES DE TRABAJO Y PEDIDOS                                                [ + Nueva Orden ]          |
|  Gestión integral de trabajos gráficos y seguimiento en taller                                          |
+---------------------------------------------------------------------------------------------------------+
|  Buscar: [ Q Ingrese cliente o N° orden...  ]   Estado: [ Todos los estados v ]   Desde/Hasta: [dd/mm/aa]|
+---------------------------------------------------------------------------------------------------------+
|  N° ORDEN  | CLIENTE           | FECHA REG. | ENTREGA    | TOTAL ($)   | ESTADO          | ACCIONES     |
+------------+-------------------+------------+------------+-------------+-----------------+--------------+
|  ORD-00104 | Estudio Creativo  | 05/09/2026 | 10/09/2026 | $ 48.500,00 | [🟡 PENDIENTE ] | [👁][✏️][🚫]   |
|  ORD-00103 | GraficArte S.R.L. | 04/09/2026 | 08/09/2026 | $ 32.100,00 | [🟣 EN DISEÑO ] | [👁][✏️][🚫]   |
|  ORD-00102 | Mariana Gómez     | 03/09/2026 | 06/09/2026 | $ 94.200,00 | [🔵 EN PROD.  ] | [👁][✏️][🚫]   |
|  ORD-00101 | Imprenta Central  | 01/09/2026 | 04/09/2026 | $ 18.000,00 | [🟢 COMPLETADO] | [👁][✏️][  ]   |
|  ORD-00098 | Distribuidora Sur | 28/08/2026 | 02/09/2026 | $ 76.000,00 | [⚪ ENTREGADO ] | [👁][  ][  ]   |
+---------------------------------------------------------------------------------------------------------+
|  Mostrando 5 de 48 pedidos                                                  Páginas: [ < ] [ 1 ] 2 3 [ > ]|
+---------------------------------------------------------------------------------------------------------+
```

* **Subtareas Técnicas (Estimación Total: 4hs)**:
  * Crear el endpoint de consulta con soporte para filtros por estado, cliente y fechas (1.5h).
  * Desarrollar el componente de tabla dinámica con badges de estado en el Frontend (React) (1.5h).
  * Implementar la lógica de filtrado en tiempo real y el manejo de estados de carga/vacío (1h).

---

### HU20: Como operador/administrador, quiero registrar un nuevo pedido seleccionando un cliente y agregando productos dinámicamente con cálculo automático de totales para formalizar la orden de trabajo.

* **Criterios de Aceptación**:
  * **Dado** que el usuario abrió el formulario "Nueva Orden", **cuando** intenta guardar sin seleccionar un cliente registrado o sin indicar la fecha estimada de entrega, **entonces** el sistema no guarda la orden e indica el dato que falta.
  * **Dado** que el cliente todavía no está registrado, **cuando** el usuario presiona "+ Nuevo Cliente", **entonces** puede darlo de alta sin salir del formulario (nombre y teléfono obligatorios, email opcional) y el cliente queda seleccionado en la orden.
  * **Dado** que el formulario está abierto, **cuando** el usuario presiona "+ Agregar Producto", **entonces** el sistema agrega un renglón para elegir un producto del catálogo e indicar su cantidad.
  * **Dado** que el catálogo tiene productos activos e inactivos, **cuando** el usuario despliega el selector de un renglón, **entonces** solo puede elegir productos en estado "Activo".
  * **Dado** que el usuario está cargando un renglón, **cuando** selecciona un producto o modifica la cantidad, **entonces** el sistema completa el precio unitario vigente y recalcula en tiempo real el subtotal del renglón y el total presupuestado.
  * **Dado** que la orden no tiene productos o algún renglón tiene una cantidad menor o igual a cero, **cuando** el usuario intenta guardar, **entonces** el sistema no guarda la orden e informa el error.
  * **Dado** que la fecha estimada de entrega es anterior a la fecha actual, **cuando** el usuario intenta guardar, **entonces** el sistema muestra una advertencia y le permite elegir entre "Guardar igual" o "Revisar fecha".
  * **Dado** que todos los datos son válidos, **cuando** el usuario guarda la orden, **entonces** el sistema registra la cabecera y el detalle de productos en una única transacción atómica, congela el precio unitario histórico de cada producto y le asigna un número de orden correlativo.

* **Prototipo de Interfaz/Mockup**:

```text
+---------------------------------------------------------------------------------------------------------+
|  NUEVA ORDEN DE TRABAJO                                                                             [X] |
+---------------------------------------------------------------------------------------------------------+
|  Cliente (*): [ Seleccione cliente... (ej: Estudio Creativo)   v ]   Fecha Entrega (*): [ 15/09/2026 ]  |
|  Observaciones: [ Cartelería y papelería corporativa para inauguración de sucursal.                  ]  |
+---------------------------------------------------------------------------------------------------------+
|  DETALLE DE PRODUCTOS                                                              [ + Agregar Producto ]|
+---------------------------------------------------------------------------------------------------------+
|  PRODUCTO                       | CANTIDAD  | UNIDAD | PRECIO UNIT. HISTÓRICO| SUBTOTAL     | ACCIÓN    |
|  [ Banner Roll-Up 0.85x2.00m  v]| [ 2.00  ] | unid.  | $ 35.000,00           | $ 70.000,00  | [ 🗑️ ]    |
|  [ Tarjetas Personales x 1000 v]| [ 1.00  ] | pack   | $ 18.500,00           | $ 18.500,00  | [ 🗑️ ]    |
|  [ Folletos A5 Full Color x500v]| [ 2.00  ] | pack   | $ 24.000,00           | $ 48.000,00  | [ 🗑️ ]    |
+---------------------------------------------------------------------------------------------------------+
|                                                           TOTAL PRESUPUESTADO:  $ 136.500,00            |
+---------------------------------------------------------------------------------------------------------+
|  [ Cancelar ]                                                                   [ 💾 Guardar Pedido ]   |
+---------------------------------------------------------------------------------------------------------+
```

* **Subtareas Técnicas (Estimación Total: 6hs)**:
  * Crear la tabla relacional `order_products` en la base de datos PostgreSQL con claves foráneas (1h).
  * Crear el endpoint POST para el registro de pedidos con manejo de transacción SQL atómica (/api/orders) (2h).
  * Diseñar e implementar el formulario modal de alta en React con selector de cliente y tabla dinámica de productos (2h).
  * Implementar la lógica de cálculo automático de importes y validaciones del formulario en tiempo real (1h).

---

### HU21: Como operador/administrador, quiero visualizar la ficha técnica y el desglose de productos con precios históricos congelados para consultar los datos del trabajo sin riesgo de edición.

* **Criterios de Aceptación**:
  * **Dado** que el usuario está en el listado de pedidos, **cuando** presiona el botón "Ver Ficha Técnica" de un pedido, **entonces** el sistema abre la ficha técnica en modo solo lectura.
  * **Dado** que la ficha técnica está abierta, **cuando** el usuario consulta la cabecera, **entonces** ve el nombre, teléfono y email del cliente, la fecha de emisión, la fecha estimada de entrega, el usuario que registró el pedido, el estado actual y las observaciones.
  * **Dado** que el precio de un producto cambió en el catálogo después del alta del pedido, **cuando** el usuario consulta la ficha técnica, **entonces** el desglose muestra las cantidades y el precio unitario histórico aplicado al momento del alta, sin verse afectado por el cambio.
  * **Dado** que la ficha técnica está abierta, **cuando** el usuario consulta la línea de tiempo, **entonces** ve cada cambio de estado del pedido con su fecha y hora, el usuario que lo hizo y las observaciones registradas.
  * **Dado** que la ficha técnica está abierta, **cuando** el usuario presiona "Descargar Comprobante PDF", **entonces** el sistema genera el comprobante de la orden de trabajo y lo descarga como archivo PDF.

* **Prototipo de Interfaz/Mockup**:

```text
+---------------------------------------------------------------------------------------------------------+
|  FICHA TÉCNICA DE ORDEN #ORD-00104                                               ESTADO: [🟡 PENDIENTE] |
+---------------------------------------------------------------------------------------------------------+
|  CLIENTE: Estudio Creativo                               |  FECHA EMISIÓN: 05/09/2026 10:30 hs          |
|  TELÉFONO: +54 9 351 456-7890                            |  FECHA ENTREGA: 10/09/2026                   |
|  EMAIL: contacto@estudiocreativo.com                     |  REGISTRADO POR: operador_taller             |
+---------------------------------------------------------------------------------------------------------+
|  OBSERVACIONES: Cartelería y papelería corporativa para inauguración de sucursal.                       |
+---------------------------------------------------------------------------------------------------------+
|  DESGLOSE DE PRODUCTOS SOLICITADOS:                                                                     |
|  #  | PRODUCTO                   | CANTIDAD | UNIDAD | PRECIO UNIT. HISTÓRICO| SUBTOTAL                 |
|  1  | Banner Roll-Up 0.85x2.00m  | 2.00     | unid.  | $ 35.000,00           | $ 70.000,00              |
|  2  | Tarjetas Personales x 1000 | 1.00     | pack   | $ 18.500,00           | $ 18.500,00              |
|  3  | Folletos A5 Full Color x500| 2.00     | pack   | $ 24.000,00           | $ 48.000,00              |
+---------------------------------------------------------------------------------------------------------+
|                                                           TOTAL PRESUPUESTADO:  $ 136.500,00            |
+---------------------------------------------------------------------------------------------------------+
|  [ Imprimir Comprobante ]                                                               [ Cerrar Vista ]|
+---------------------------------------------------------------------------------------------------------+
```

* **Subtareas Técnicas (Estimación Total: 3hs)**:
  * Crear el endpoint GET (/api/orders/:id) que devuelva la cabecera y el detalle de productos vinculados (1h).
  * Diseñar el componente modal de Ficha Técnica en el Frontend (React) con formato tipo comprobante (1.5h).
  * Implementar la función y estilos para la impresión de la orden de trabajo (0.5h).

---

### HU22: Como operador/administrador, quiero actualizar el estado de un pedido según el flujo de taller para coordinar el avance del trabajo gráfico.

* **Criterios de Aceptación**:
  * **Dado** un pedido en curso, **cuando** el usuario abre "Actualizar Estado", **entonces** el sistema le ofrece avanzar únicamente al estado siguiente de la secuencia Pendiente → En Diseño → En Producción → Completado → Entregado.
  * **Dado** un pedido en cualquier estado, **cuando** se intenta pasarlo a un estado que no es el siguiente de la secuencia (por ejemplo, de Pendiente directamente a Entregado), **entonces** el sistema rechaza el cambio e informa que la transición no está permitida.
  * **Dado** un pedido en estado "Entregado" o "Cancelado", **cuando** el usuario abre el cambio de estado, **entonces** el sistema no permite avanzarlo: un pedido entregado solo puede volver a un estado anterior y uno cancelado solo puede reactivarse.
  * **Dado** un pedido que no está en "Pendiente", **cuando** el usuario elige "Volver orden a" un estado anterior (también desde "Entregado"), **entonces** el sistema cambia el estado y, si la orden deja de estar en producción, reintegra al stock las cantidades descontadas.
  * **Dado** un pedido cancelado, **cuando** el usuario elige "Reactivar orden en", **entonces** solo puede elegir estados hasta el que tenía al momento de cancelarse y, si lo reactiva en "En Producción" o "Completado", el sistema vuelve a descontar el stock aplicando las reglas de HU23.
  * **Dado** que el usuario vuelve atrás o reactiva un pedido, **cuando** deja el motivo vacío o con menos de 10 caracteres, **entonces** el sistema le advierte que se recomienda indicarlo y le permite confirmar igual.
  * **Dado** cualquier cambio de estado, **cuando** el usuario lo confirma, **entonces** el sistema registra en el historial del pedido la fecha y hora, el usuario y las observaciones, y muestra un mensaje de confirmación.

* **Prototipo de Interfaz/Mockup**:

```text
+---------------------------------------------------------------------------------------------------------+
|  ACTUALIZAR ESTADO DE PEDIDO: #ORD-00104                                                            [X] |
+---------------------------------------------------------------------------------------------------------+
|  LÍNEA DE TIEMPO:                                                                                       |
|   (✓) PENDIENTE  ───▶  (●) EN DISEÑO  ───▶  ( ) EN PRODUCCIÓN  ───▶  ( ) COMPLETADO  ───▶  ( ) ENTREGADO|
|   05/09 10:30 hs       [ Paso Actual ]          [ Próximo Paso ]                                        |
+---------------------------------------------------------------------------------------------------------+
|  Seleccione el nuevo estado:                                                                            |
|  (o) Avanzar orden a: [ 🔵 EN PRODUCCIÓN ]                                                             |
|  ( ) Cancelar orden de trabajo [ 🔴 CANCELAR ]                                                          |
|                                                                                                         |
|  Observaciones de la etapa:                                                                              |
|  [ Diseño aprobado por el cliente por correo electrónico el 06/09. Pasa a producción.                ]  |
+---------------------------------------------------------------------------------------------------------+
|  [ Cancelar ]                                                                    [ Confirmar Cambio ]   |
+---------------------------------------------------------------------------------------------------------+
```

* **Subtareas Técnicas (Estimación Total: 4hs)**:
  * Crear el endpoint PATCH (/api/orders/:id/status) con validación de la máquina de estados permitida (1.5h).
  * Diseñar el modal de cambio de estado en React con selector de avance secuencial (1.5h).
  * Implementar confirmaciones visuales y actualización del listado en el Frontend (1h).

---

### HU23: Como sistema, quiero validar disponibilidad y descontar automáticamente del inventario los productos solicitados cuando la orden pasa a producción para evitar quiebres de stock.

* **Criterios de Aceptación**:
  * **Dado** un pedido en "En Diseño", **cuando** el usuario lo pasa a "En Producción", **entonces** el sistema verifica que el stock actual de cada producto solicitado sea mayor o igual a la cantidad requerida, bloqueando esos productos durante la operación para evitar inconsistencias.
  * **Dado** que todos los productos tienen stock suficiente, **cuando** se confirma el avance a "En Producción", **entonces** el sistema descuenta las cantidades del stock (`products.current_stock`) en una transacción atómica y registra cada consumo en el historial de movimientos de stock.
  * **Dado** que algún producto no tiene stock suficiente, **cuando** el usuario intenta avanzar a "En Producción", **entonces** el sistema muestra una advertencia con la tabla de faltantes (stock actual, requerido y diferencia) y los botones "Cancelar" y "Avanzar igual"; si cancela, la orden queda en su estado anterior sin cambios.
  * **Dado** que se muestra la advertencia de stock insuficiente, **cuando** el usuario elige "Avanzar igual", **entonces** el sistema pasa la orden a "En Producción", descuenta lo requerido, el stock de los productos faltantes queda en negativo (se muestra como "Faltante") y se deja constancia en el historial del pedido.
  * **Dado** que se muestra la advertencia de stock insuficiente, **cuando** el usuario es administrador, **entonces** también ve el botón "Ir a Productos" para registrar la carga de stock; si es operador, el sistema le indica que avise a un administrador.
  * **Dado** que se descontó el stock, **cuando** algún producto queda con stock menor o igual a su stock mínimo, **entonces** el sistema muestra la alerta de stock crítico indicando los productos afectados.

* **Prototipo de Interfaz/Mockup**:

```text
+---------------------------------------------------------------------------------------------------------+
|  ALERTA: STOCK DE PRODUCTO INSUFICIENTE                                                             [X] |
+---------------------------------------------------------------------------------------------------------+
|  ⚠️ No se puede avanzar la orden #ORD-00104 a [ EN PRODUCCIÓN ] debido a faltantes de stock:             |
+---------------------------------------------------------------------------------------------------------+
|  PRODUCTO                       | STOCK ACTUAL     | REQUERIDO          | DIFERENCIA FALTANTE           |
+---------------------------------+------------------+--------------------+-------------------------------+
|  Banner Roll-Up 0.85x2.00m      | 1.00 unid.       | 2.00 unid.         | ⚠️ Faltan 1.00 unid.          |
|  Tarjetas Personales x 1000     | 5.00 packs       | 1.00 pack          | OK                            |
|  Folletos A5 Full Color x500    | 8.00 packs       | 2.00 packs         | OK                            |
+---------------------------------------------------------------------------------------------------------+
|  Por favor, ingrese una carga de stock en el módulo de Productos antes de enviar la orden a taller.     |
+---------------------------------------------------------------------------------------------------------+
|  [ Ir a Productos ]                                                                     [ Entendido ]   |
+---------------------------------------------------------------------------------------------------------+
```

* **Subtareas Técnicas (Estimación Total: 4hs)**:
  * Implementar la verificación y descuento de existencias de productos en PostgreSQL con bloqueo transaccional (`FOR UPDATE`) (2h).
  * Desarrollar el modal de advertencia en React que liste los productos faltantes en caso de stock insuficiente (1.5h).
  * Realizar pruebas de consistencia transaccional y activación de alertas de stock crítico (0.5h).

---

### HU24: Como administrador/operador, quiero cancelar un pedido ingresando un motivo obligatorio y reponiendo el stock de productos al inventario si ya estaba en producción para registrar la baja lógica de la orden.

* **Criterios de Aceptación**:
  * **Dado** un pedido que no está entregado ni cancelado, **cuando** el usuario confirma la cancelación, **entonces** el sistema cambia el estado a "Cancelado" sin eliminar el registro (baja lógica) y guarda el motivo en el historial del pedido.
  * **Dado** que el usuario está en el modal de cancelación, **cuando** deja el motivo vacío o con menos de 10 caracteres, **entonces** el sistema le advierte que se recomienda indicarlo y le permite confirmar igual.
  * **Dado** un pedido en estado "Entregado", **cuando** el usuario intenta cancelarlo, **entonces** el sistema no ofrece la opción de cancelar y rechaza la operación.
  * **Dado** un pedido en "En Producción" o "Completado", **cuando** el usuario abre la cancelación, **entonces** el sistema le muestra los productos que se van a reintegrar y, al confirmar, devuelve esas cantidades al stock en una transacción atómica.

* **Prototipo de Interfaz/Mockup**:

```text
+---------------------------------------------------------------------------------------------------------+
|  CONFIRMAR CANCELACIÓN DE PEDIDO #ORD-00102                                                         [X] |
+---------------------------------------------------------------------------------------------------------+
|  ⚠️ ATENCIÓN: Esta orden se encuentra actualmente [ 🔵 EN PRODUCCIÓN ].                                 |
|                                                                                                         |
|  Al cancelar este pedido se reintegrarán automáticamente al stock los siguientes productos:             |
|  • 2.00 unid. de Banner Roll-Up 0.85x2.00m                                                              |
|  • 1.00 pack de Tarjetas Personales x 1000                                                              |
|  • 2.00 packs de Folletos A5 Full Color x500                                                            |
+---------------------------------------------------------------------------------------------------------+
|  Motivo de Cancelación (* Obligatorio):                                                                 |
|  [ Cliente canceló el evento y solicitó anular el trabajo antes de terminar la producción.           ] |
+---------------------------------------------------------------------------------------------------------+
|  [ Volver Atrás ]                                                             [ 🔴 Confirmar Cancelar ] |
+---------------------------------------------------------------------------------------------------------+
```

* **Subtareas Técnicas (Estimación Total: 3hs)**:
  * Crear el endpoint POST (/api/orders/:id/cancel) con reposición atómica de stock de productos y guardado del motivo (1.5h).
  * Diseñar el modal de confirmación en React con validación de motivo obligatorio y resumen de reintegro (1h).
  * Realizar pruebas de verificación de restitución de stock en base de datos (0.5h).
