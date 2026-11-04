# Guía de Cambios para el Informe de la Clase 2 (Sprint 3 y Sprint 4)

Este documento lista las modificaciones que hay que realizar en `GrupoFacundoAudagna_Clase2.pdf` para que el informe quede alineado con el desarrollo real del proyecto. Se va completando a medida que se revisa cada punto.

**Estados posibles:** `Pendiente` (falta corregir en el PDF) · `A definir` (requiere decisión antes de corregir) · `Corregido` (ya aplicado en el PDF) · `Sin cambios en el PDF` (se ajustó el sistema) · `Reemplazado` (lo cubre otro punto de la guía).

**Correcciones de la profesora (devolución del Sprint 4):**
1. Corregir la introducción del Sprint 4, que menciona el "primer Sprint" y "Autenticación y Gestión de Usuarios". Lo resuelve el **punto 4**.
2. Reformular los criterios de aceptación con la estructura **Dado – Cuando – Entonces**. Lo resuelve el **punto 10**, que reescribe todos los criterios de HU19 a HU24 y absorbe los cambios de criterios de los puntos 1.a, 8.a, 9.a, 9.c y 9.d.

## Cómo aplicar los cambios

El PDF fue exportado desde Google Docs, por lo que las correcciones se hacen en el documento original de Google Docs y después se vuelve a exportar con **Archivo > Descargar > Documento PDF (.pdf)**.

* Los números de página de esta guía son los que figuran al pie de cada hoja del PDF.
* Para cada cambio se indica el texto exacto a buscar. En Google Docs, **Ctrl + H** abre "Buscar y reemplazar": pegar el texto de "Buscar" y el de "Reemplazar por".

---

## 1. Comprobante de la Orden de Trabajo (HU21)

**Estado:** Pendiente

El sistema no imprime el comprobante desde el navegador: lo genera en el servidor con `pdfkit` y el usuario lo descarga como archivo PDF (`GET /api/orders/:id/pdf`). Hay que cambiar tres lugares.

### 1.a. Criterio de aceptación

**Reemplazado por el punto 10 (HU21).** No aplicar este reemplazo; queda como referencia.

* **Página:** 13
* **Ubicación:** Sección "Historias de Usuario de Pedidos", historia **"10. HU21"**, lista "Criterios de Aceptación", **cuarta y última viñeta** (justo antes de "Prototipo de Interfaz/Mockup").
* **Buscar:** `El sistema debe incluir un botón para imprimir el comprobante de la orden de trabajo.`
* **Reemplazar por:** `El sistema debe incluir un botón para descargar el comprobante de la orden de trabajo en formato PDF.`

### 1.b. Botón del mockup de la Ficha Técnica

* **Página:** 14
* **Ubicación:** Mockup "FICHA TÉCNICA DE ORDEN #ORD-00104", **última fila del recuadro**, a la izquierda del botón `[ Cerrar Vista ]`.
* **Buscar:** `[ Imprimir Comprobante ]`
* **Reemplazar por:** `[ Descargar Comprobante PDF ]`
* **Nota:** el texto nuevo es más largo; quitar espacios a la izquierda del botón para que el borde derecho del recuadro (`|`) siga alineado.

### 1.c. Subtarea técnica

* **Página:** 15
* **Ubicación:** **Primera viñeta de la página**, continuación de la lista "Subtareas Técnicas (Estimación Total: 3hs)" de HU21 que empieza en la página 14. Está justo arriba de "11. HU22".
* **Buscar:** `Implementar la función y estilos para la impresión de la orden de trabajo (0.5h).`
* **Reemplazar por:** `Implementar la generación y descarga del comprobante PDF de la orden de trabajo mediante el endpoint GET /api/orders/:id/pdf (0.5h).`

---

## 2. Paginación del Listado de Pedidos (HU19)

**Estado:** Sin cambios en el PDF

* **Página relacionada:** 11, mockup "ÓRDENES DE TRABAJO Y PEDIDOS", última fila (`Mostrando 5 de 48 pedidos  Páginas: [ < ] [ 1 ] 2 3 [ > ]`).

Se decidió ajustar el sistema al mockup (antes mostraba 6 pedidos por página con `Anterior` / `Siguiente`; ahora muestra 5 por página, el contador "Mostrando X de Y pedidos" y botones numerados). No hay que tocar el PDF.

---

## 3. Nombre de la Materia en el Encabezado

**Estado:** Pendiente

La materia es **Práctica Profesionalizante III** (6.º semestre), como indican la portada y el encabezado de las páginas impares. Las páginas pares tienen un encabezado distinto y dicen "I".

* **Páginas:** 2, 4, 6, 8, 10, 12, 14, 16 y 18 (todas las pares).
* **Ubicación:** Encabezado superior de la página, a la derecha de "Audagna Facundo".
* **Texto actual:** `Práctica Profesionalizante I`
* **Texto corregido:** `Práctica Profesionalizante III`
* **Cómo hacerlo:** el documento usa encabezados diferentes para páginas pares e impares, así que **basta con editarlo una sola vez**: hacer doble clic en el encabezado de la página 2, corregir el texto y salir. El cambio se aplica a todas las páginas pares. No usar Ctrl + H para este cambio, porque "Práctica Profesionalizante I" también coincide dentro de "Práctica Profesionalizante III".

---

## 4. Introducción del Sprint Backlog del Sprint 4

**Estado:** Pendiente

El párrafo fue copiado del Sprint 1 y no describe el contenido del Sprint 4. **La profesora lo marcó en su devolución.**

* **Página:** 9
* **Ubicación:** Debajo de los títulos "Sprint 4" y "Sprint Backlog", **primer párrafo**, inmediatamente antes de la tabla "ID Tarea/HU | Descripción de la HU | Prioridad | Estimación | Dependencias".
* **Buscar:** `Este Backlog contiene las Historias de Usuario (HU) planificadas para el primer Sprint. Está enfocado principalmente en la implementación completa del módulo de Autenticación y Gestión de Usuarios.`
* **Reemplazar por:** `Este Backlog contiene las Historias de Usuario (HU) planificadas para el Sprint 4 – Pedidos. Está enfocado principalmente en la implementación del ABM transaccional de Órdenes de Trabajo y Pedidos: consulta, alta maestro-detalle, ficha técnica, transición de estados, descuento automático de stock y cancelación con reintegro.`
* **Nota:** si Ctrl + H no encuentra la frase completa (por saltos de línea internos), buscar por partes: primero `el primer Sprint` → `el Sprint 4 – Pedidos`, y después reemplazar a mano la segunda oración.

---

## 5. Errores de Redacción y Formato

**Estado:** Pendiente

### 5.a. "par desglosar"

* **Página:** 6
* **Ubicación:** Sección "Registro de Mejoras Implementadas", bloque **"Mejora 1: Extensión Estructural del Modelo de Datos para Consumo de Insumos por Pedido"**, viñeta **"Descripción del Problema"**.
* **Buscar:** `par desglosar`
* **Reemplazar por:** `para desglosar`

### 5.b. "funciones agregada"

* **Página:** 6
* **Ubicación:** Mismo bloque "Mejora 1", viñeta **"Validación Realizada"** (tercera viñeta del bloque).
* **Buscar:** `funciones agregada`
* **Reemplazar por:** `funciones agregadas`

### 5.c. Nombre del interceptor de Axios

* **Página:** 6
* **Ubicación:** Bloque **"Mejora 2: Intercepción Global de Respuestas para Expiración de la Sesión JWT"**, viñeta **"Solución Implementada"**, primera oración.
* **Buscar:** `dentral de Axios (axios,interceptions.response.use)`
* **Reemplazar por:** `central de Axios (axios.interceptors.response.use)`

### 5.d. Numeración de las Historias de Usuario de Pedidos

La lista numerada de las historias del Sprint 4 continúa la lista de Historias Técnicas del Sprint 3 (HT-01 a HT-07, páginas 7 y 8), por eso arranca en 8.

| Página | Texto actual | Texto corregido |
| :--- | :--- | :--- |
| 10 | `8. HU19: Como operador/administrador, quiero listar y filtrar…` | `1. HU19: …` |
| 12 | `9. HU20: Como operador/administrador, quiero registrar un nuevo pedido…` | `2. HU20: …` |
| 13 | `10. HU21: Como operador/administrador, quiero visualizar la ficha técnica…` | `3. HU21: …` |
| 15 | `11. HU22: Como operador/administrador, quiero actualizar el estado…` | `4. HU22: …` |
| 16 | `12. HU23: Como sistema, quiero validar disponibilidad…` | `5. HU23: …` |
| 17 | `13. HU24: Como administrador/operador, quiero cancelar un pedido…` | `6. HU24: …` |

* **Ubicación:** Sección "Historias de Usuario de Pedidos", que empieza en la página 10 debajo de la tabla del Sprint Backlog.
* **Cómo hacerlo:** el número lo genera la lista automática, así que no se edita a mano. Hacer clic derecho sobre el número **"8."** de HU19 (página 10) y elegir **"Reiniciar numeración"** (comenzar en 1). Las demás historias se renumeran solas hasta "6. HU24".

---

## 6. Criterio de Stock Crítico (BUG-S3-03 / Mejora 3)

**Estado:** Pendiente

El badge del menú lateral cuenta los insumos activos con stock **menor o igual** al mínimo (`current_stock <= minimum_stock`), el mismo criterio que usa el catálogo de Insumos para marcar un insumo en rojo y el que pide HU23 para productos. El PDF dice "menor" en dos lugares.

### 6.a. Tabla de revisión del Product Backlog

* **Página:** 5
* **Ubicación:** Tabla "Informe de Revisión del Product Backlog", fila **BUG-S3-03**, columna **"Acción de Ajuste / Observaciones"**.
* **Buscar:** `contabilizar insumos con menor stock al mínimo`
* **Reemplazar por:** `contabilizar insumos con stock menor o igual al mínimo`

### 6.b. Validación de la Mejora 3

* **Página:** 6
* **Ubicación:** Bloque **"Mejora 3: Alertas Globales de Stock Crítico en Menú de Navegación"**, viñeta **"Validación Realizada"** (la oración continúa en la página 7).
* **Buscar:** `existencias menores al mínimo`
* **Reemplazar por:** `existencias menores o iguales al mínimo`

---

## 7. Borrado en Cascada de `order_supplies` (Mejora 1)

**Estado:** Pendiente

Los renglones de `order_supplies` se borran en cascada cuando se **elimina** una orden (`DELETE`). Cancelar una orden es una baja lógica (HU24: el estado pasa a "Cancelado" y no se borra el registro), por lo que no dispara la cascada. El PDF dice "al cancelar".

* **Página:** 6
* **Ubicación:** Bloque **"Mejora 1: Extensión Estructural del Modelo de Datos para Consumo de Insumos por Pedido"**, viñeta **"Validación Realizada"**, final de la oración.
* **Buscar:** `la eliminación limpia de registros al cancelar órdenes de prueba`
* **Reemplazar por:** `la eliminación limpia de registros al eliminar órdenes de prueba`

---

## 8. Funcionalidades Agregadas Después de la Auditoría de Flujo (Octubre 2026)

**Estado:** Pendiente

El sistema ahora incluye funciones que el PDF no describe (detalle técnico en `docs/10-sprint4-implementacion-pedidos.md`, sección 7). No contradicen ninguna historia, pero cambian dos mockups. **Se decidió incorporarlas al informe:** los criterios ya están en el punto 10 y acá quedan los cambios de mockups.

### 8.a. Retroceso de estado en el modal de HU22

* **Página:** 15
* **Ubicación:** Mockup "ACTUALIZAR ESTADO DE PEDIDO: #ORD-00104", bloque "Seleccione el nuevo estado:", entre la opción "Avanzar orden a" y la opción "Cancelar orden de trabajo".
* **Buscar:** `( ) Cancelar orden de trabajo [ 🔴 CANCELAR ]`
* **Insertar antes (nueva línea del recuadro):** `| ( ) Volver orden a: [ 🟣 EN DISEÑO ▾ ]             |`
* **Criterio de aceptación:** reemplazado por el punto 10 (HU22), que ya incluye el retroceso y la reactivación.

### 8.b. Botón "Ir a Productos" en la alerta de HU23

* **Página:** 17
* **Ubicación:** Mockup de la alerta de stock insuficiente, penúltima fila del recuadro.
* **Situación:** como ahora solo el administrador modifica el stock, el botón `[ Ir a Productos ]` se muestra únicamente al administrador; al operador se le indica que avise a un administrador. Si se quiere reflejar en el informe, agregar una nota debajo del mockup: `El botón "Ir a Productos" solo se muestra a usuarios con rol administrador.` Los demás botones del mockup cambian en el punto 9.b.

### 8.c. Otras mejoras sin mockup en el PDF

Estas mejoras se agregan como una sección nueva del Sprint 4, con el mismo formato que el "Registro de Mejoras Implementadas" del Sprint 3 (páginas 6 y 7).

**Dónde insertarla:**
* **Página:** 18, al final del documento, debajo de la última subtarea de HU24 (`Realizar pruebas de verificación de restitución de stock en base de datos (0.5h).`).
* **Título:** `Registro de Mejoras Implementadas`, con el **mismo estilo de título** que "Historias de Usuario de Pedidos". Para copiar el estilo, ubicar el cursor en ese título, usar el ícono **"Copiar formato"** (rodillo de pintura) y hacer clic sobre el título nuevo.
* **Formato de cada mejora:** igual que las Mejoras 1 a 3 del Sprint 3: el nombre en una línea (`Mejora 1: …`) y debajo cuatro viñetas `●` con **Tipo de Ajuste**, **Descripción del Problema**, **Solución Implementada** y **Validación Realizada**. Poner en negrita solo el rótulo de cada viñeta, como en las páginas 6 y 7.
* **Índice (página 2):** después de agregar la sección, hacer clic sobre el índice y presionar el ícono **"Actualizar índice"** (flecha circular). La entrada "Registro de Mejoras Implementadas" aparece debajo de "Historias de Usuario de Pedidos".

**Texto a insertar:**

> **Registro de Mejoras Implementadas**
>
> Durante el desarrollo del Sprint 4 se incorporaron mejoras que completan el módulo de Pedidos y resuelven funcionalidades que habían quedado postergadas en el Sprint 3.
>
> **Mejora 1: Auditoría de Movimientos de Stock de Productos**
> * **Tipo de Ajuste:** Base de Datos / Backend
> * **Descripción del Problema:** El stock de los productos terminados se modificaba directamente desde el formulario de edición, sin dejar registro de quién hizo el cambio, cuándo ni por qué. Ante una diferencia entre el sistema y el depósito no había forma de reconstruir lo ocurrido, y los descuentos y reintegros automáticos de los pedidos (HU23 y HU24) tampoco quedaban asentados.
> * **Solución Implementada:** Se creó la tabla "product_stock_movements", que registra cada cambio de stock con su tipo (alta, carga, ajuste, consumo o reintegro), la cantidad, el stock anterior y el resultante, el motivo, el pedido relacionado y el usuario que lo realizó. El stock ya no se edita desde los datos del producto: solo se modifica desde la opción "Cargar o ajustar stock" (PATCH /api/products/:id/stock), reservada a los administradores. Cada producto tiene un botón "Historial de stock" que muestra sus movimientos (GET /api/products/:id/movements).
> * **Validación Realizada:** Se registraron cargas de mercadería y ajustes por conteo físico, y se avanzaron, cancelaron y reactivaron pedidos de prueba. Se comprobó que cada operación generó su movimiento con el stock anterior y resultante correctos (secuencia consumo → reintegro → consumo → reintegro), y que un conteo igual al stock del sistema queda registrado como "Conteo verificado sin diferencias".
>
> **Mejora 2: Email Opcional en el Alta Rápida de Clientes**
> * **Tipo de Ajuste:** Regla de Negocio / Backend y Frontend
> * **Descripción del Problema:** Al registrar un cliente desde la orden de trabajo (botón "+ Nuevo Cliente"), el sistema exigía el email. Muchos clientes que llegan por mostrador solo dejan un teléfono, por lo que el operador no podía cargar el pedido o tenía que inventar un correo.
> * **Solución Implementada:** El nombre y el teléfono se mantienen obligatorios y el email pasa a ser opcional. Si se ingresa, se valida su formato y que no pertenezca a otro cliente. El cliente nuevo queda seleccionado automáticamente en la orden.
> * **Validación Realizada:** Se dieron de alta clientes sin email y con email, y se comprobó que ambos se guardan y que el cliente nuevo queda seleccionado en la orden. También se intentó registrar un email con formato inválido, un email repetido (incluso escrito con mayúsculas y espacios) y un cliente sin teléfono: en los tres casos el sistema rechazó el alta con un mensaje que explica el motivo, el modal quedó abierto para corregir el dato y no se creó ningún registro.
>
> **Mejora 3: Habilitación y Deshabilitación de Usuarios (HU18)**
> * **Tipo de Ajuste:** Seguridad / Backend y Frontend
> * **Descripción del Problema:** El administrador no tenía forma de quitarle el acceso a un usuario sin eliminarlo, lo que implicaba perder la auditoría de los registros que había creado. La funcionalidad estaba planificada como HU18 y había quedado postergada en el Sprint 3.
> * **Solución Implementada:** Se agregó el endpoint PATCH /api/users/:id/status y un botón en la pantalla de Usuarios para habilitar o deshabilitar cada cuenta, con confirmación previa. Una cuenta deshabilitada no puede iniciar sesión, y el middleware de autenticación verifica el estado de la cuenta y el rol en cada solicitud, por lo que el cambio se aplica de inmediato aunque el usuario tenga una sesión abierta. El administrador no puede deshabilitar su propia cuenta.
> * **Validación Realizada:** Se deshabilitó la cuenta de un operador mientras tenía la sesión iniciada y se comprobó que el sistema rechazó de inmediato su siguiente solicitud, sin esperar a que venciera el token, y lo llevó a la pantalla de login. Al intentar ingresar de nuevo, el sistema rechazó el acceso con el mensaje "Tu cuenta está deshabilitada. Contactá a un administrador." Además, se verificó que el administrador no puede deshabilitar su propia cuenta, que al rehabilitar al operador este puede volver a ingresar, y que al quitarle el rol de administrador a un usuario pierde en el acto el acceso a las funciones restringidas.
>
> **Mejora 4: Dashboard con Métricas Reales (HU16)**
> * **Tipo de Ajuste:** Backend / Diseño UX
> * **Descripción del Problema:** La pantalla de inicio mostraba datos estáticos de ejemplo, por lo que no servía para conocer el estado real del taller. La funcionalidad estaba planificada como HU16 y había quedado postergada en el Sprint 3.
> * **Solución Implementada:** Se creó el endpoint GET /api/dashboard/summary, que calcula los indicadores desde PostgreSQL cada vez que se ingresa al Dashboard. Muestra tarjetas con pedidos activos, pedidos atrasados, pedidos listos para entregar y stock crítico (insumos y productos), y paneles con los pedidos atrasados, las entregas de los próximos 3 días, la distribución de pedidos por estado y el detalle del stock crítico. En el listado de pedidos, las órdenes en curso con la fecha de entrega vencida muestran la etiqueta "Atrasado N días".
> * **Validación Realizada:** Se cargaron pedidos con fechas de entrega vencidas y próximas y productos e insumos por debajo de su stock mínimo, y se constató que los contadores y paneles del Dashboard coinciden con los datos registrados en la base.
>
> **Mejora 5: Diseño Responsive para la Tablet del Taller**
> * **Tipo de Ajuste:** Diseño UX / Frontend
> * **Descripción del Problema:** La interfaz estaba pensada para pantallas de escritorio. En la tablet que se usa en el taller (Samsung Galaxy Tab A11) el menú lateral ocupaba gran parte de la pantalla, las tablas obligaban a desplazarse hacia los costados y los botones de acción eran chicos para tocarlos con el dedo.
> * **Solución Implementada:** Se adaptó la interfaz a la tablet en ambas orientaciones. En horizontal, el menú lateral se reduce a una barra de íconos y las tablas entran completas sin desplazamiento lateral. En vertical, el menú se abre con un botón y cada fila de las tablas se muestra como una tarjeta. Los modales mantienen siempre visibles sus botones de confirmación, y los botones y campos se agrandan en pantallas táctiles.
> * **Validación Realizada:** Se emuló la tablet en el navegador con su resolución real en ambas orientaciones y con modo táctil, y se recorrieron todas las pantallas del sistema, incluidos los modales de pedidos. Se comprobó que ninguna pantalla se desborda hacia los costados y que todos los modales entran en la altura disponible.

**Nota sobre las validaciones de las Mejoras 2 y 3:** se confirmaron con pruebas de API y de interfaz el 06/10/2026, con todos los casos según lo esperado. Si a la cuenta se la deshabilita con la sesión abierta, la interfaz muestra el aviso genérico "Tu sesión caducó. Ingresá nuevamente para continuar."; el mensaje de cuenta deshabilitada aparece en el intento de login siguiente. Por eso el texto del informe dice que "lo llevó a la pantalla de login" y no cita el mensaje en ese paso.

**Nota:** la Mejora 5 es opcional. Si preferís que el informe del Sprint 4 se limite a lo que pidió la profesora, se puede omitir sin afectar el resto.

---

## 9. Validaciones que Pasaron de Bloqueo a Advertencia (Octubre 2026)

**Estado:** Pendiente

Por decisión del equipo, las validaciones que frenaban el trabajo del taller ahora muestran una advertencia y el usuario decide si sigue. Siguen bloqueando: productos inactivos en una orden, edición fuera de "Pendiente", cancelar una orden entregada y los datos obligatorios. Detalle técnico en `docs/10-sprint4-implementacion-pedidos.md`, sección 7.9.

### 9.a. HU23: criterio de stock insuficiente

**Reemplazado por el punto 10 (HU23).** No aplicar este reemplazo; queda como referencia.

* **Página:** 16
* **Ubicación:** Historia **"12. HU23"**, lista "Criterios de Aceptación", **segunda viñeta**.
* **Buscar:** `el sistema debe rechazar el cambio de estado, mostrar un mensaje de error detallando el producto faltante y mantener la orden en su estado anterior.`
* **Reemplazar por:** `el sistema debe mostrar una advertencia detallando los productos faltantes y permitir que el usuario cancele la operación o confirme el avance; si confirma, se descuenta lo requerido y el stock de los productos faltantes queda en negativo, dejando constancia en el historial.`

### 9.b. HU23: mockup de la alerta

* **Página:** 16 (título y primera línea) y 17 (última fila de botones).
* **Buscar:** `ALERTA: STOCK DE PRODUCTO INSUFICIENTE` · **Reemplazar por:** `ADVERTENCIA: STOCK DE PRODUCTO INSUFICIENTE`
* **Buscar:** `⚠ No se puede avanzar la orden #ORD-00104 a [ EN PRODUCCIÓN ] debido a faltantes de stock:` · **Reemplazar por:** `⚠ La orden #ORD-00104 no tiene stock suficiente para pasar a [ EN PRODUCCIÓN ]:`
* **Buscar:** `Por favor, ingrese una carga de stock en el módulo de Productos antes de enviar la orden a taller.` · **Reemplazar por:** `Si avanza igual, el stock de los productos faltantes quedará en negativo hasta que se registre la carga.`
* **Buscar:** `[ Ir a Productos ]  [ Entendido ]` · **Reemplazar por:** `[ Ir a Productos ]  [ Cancelar ]  [ Avanzar igual ]`
* **Nota:** ajustar espacios para que el borde derecho del recuadro (`|`) siga alineado.

### 9.c. HU24: motivo de cancelación

* **Página 10** (tabla del Sprint Backlog, fila HU24) y **página 17** (título de la historia "13. HU24"):
  * **Buscar:** `quiero cancelar un pedido ingresando un motivo obligatorio y reponiendo` · **Reemplazar por:** `quiero cancelar un pedido indicando el motivo y reponiendo`
* **Página 17**, criterios de HU24, **segunda viñeta** (**reemplazado por el punto 10**; no aplicar):
  * **Buscar:** `El sistema debe exigir obligatoriamente el ingreso de un motivo de cancelación (mínimo 10 caracteres) antes de confirmar.`
  * **Reemplazar por:** `El sistema debe solicitar un motivo de cancelación y, si se deja vacío o tiene menos de 10 caracteres, advertir al usuario antes de confirmar.`
* **Página 18**, mockup de la confirmación:
  * **Buscar:** `Motivo de Cancelación (* Obligatorio):` · **Reemplazar por:** `Motivo de Cancelación (recomendado):`
* **Página 18**, subtareas de HU24, segunda viñeta:
  * **Buscar:** `con validación de motivo obligatorio y resumen de reintegro` · **Reemplazar por:** `con advertencia de motivo faltante y resumen de reintegro`

### 9.d. HU22: estados terminales

**Reemplazado por el punto 10 (HU22).** No aplicar este reemplazo; queda como referencia.

* **Página:** 15
* **Ubicación:** Historia **"11. HU22"**, criterios de aceptación, **tercera viñeta**.
* **Buscar:** `Los pedidos en estado "Entregado" o "Cancelado" no deben permitir cambios posteriores de estado (estados terminales).`
* **Reemplazar por:** `Los pedidos en estado "Entregado" o "Cancelado" no pueden avanzar; solo pueden volver a un estado anterior (Entregado) o reactivarse (Cancelado), indicando el motivo.`

---

## 10. Criterios de Aceptación en Formato Dado – Cuando – Entonces (Corrección de la Profesora)

**Estado:** Pendiente

La profesora pidió reformular los criterios de aceptación del Sprint 4 con la estructura **Dado – Cuando – Entonces**. Los criterios de abajo reemplazan **completa** la lista "Criterios de Aceptación" de cada historia y describen el comportamiento actual del sistema: comprobante PDF, advertencias en lugar de bloqueos, retroceso y reactivación de estados, y botón "Ir a Productos" solo para administradores. Por eso los puntos 1.a, 8.a (criterio), 9.a, 9.c (segunda viñeta) y 9.d ya no se aplican.

**Cómo hacerlo en Google Docs:**
1. En cada historia, seleccionar todas las viñetas de "Criterios de Aceptación" (las que empiezan con `■.`) y borrarlas, dejando una viñeta vacía del mismo nivel.
2. Escribir o pegar los criterios nuevos en ese nivel de viñeta, uno por viñeta.
3. Poner en **negrita** las palabras **Dado**, **cuando** y **entonces** de cada criterio, para que la estructura se lea de un vistazo.
4. No tocar el título de la historia, el mockup ni las subtareas, salvo lo que indican los puntos 1.b, 1.c, 8.a, 8.b, 9.b, 9.c y 9.d.

Los números de historia (1. HU19 a 6. HU24) son los que quedan después de aplicar el punto 5.d.

### 10.a. HU19 – Consulta de Pedidos

* **Página:** 10. Historia **"1. HU19"**, lista "Criterios de Aceptación" (6 viñetas, desde `El sistema debe mostrar una tabla con todos los pedidos registrados…` hasta `…mostrar el mensaje "Sin resultados".`).
* **Reemplazar por:**
  * **Dado** que existen pedidos registrados, **cuando** el usuario ingresa a la sección Pedidos, **entonces** el sistema muestra una tabla con N° de Orden, Cliente, Fecha de Registro, Fecha de Entrega, Total Presupuestado, Estado y Acciones, paginada de a 5 pedidos.
  * **Dado** que el usuario está en el listado de pedidos, **cuando** escribe parte del nombre del cliente o del N° de Orden en el buscador, **entonces** la tabla se actualiza en tiempo real y muestra solo los pedidos que coinciden.
  * **Dado** que el usuario está en el listado de pedidos, **cuando** elige un estado en el filtro ("Pendiente", "En Diseño", "En Producción", "Completado", "Entregado" o "Cancelado"), **entonces** el sistema muestra solo los pedidos que se encuentran en ese estado.
  * **Dado** que el usuario está en el listado de pedidos, **cuando** elige filtrar por Fecha de Registro o por Fecha de Entrega e indica un rango Desde / Hasta, **entonces** el sistema muestra solo los pedidos cuya fecha está dentro de ese rango.
  * **Dado** que el listado muestra pedidos, **cuando** el usuario observa cada fila, **entonces** el estado aparece con una etiqueta de color distintivo y, si la fecha de entrega ya pasó y el pedido sigue en curso, se indica "Atrasado N días".
  * **Dado** que el usuario aplicó una búsqueda o filtros, **cuando** ningún pedido coincide, **entonces** el sistema muestra el mensaje "Sin resultados para los filtros seleccionados".

### 10.b. HU20 – Alta de Pedido (Maestro-Detalle)

* **Página:** 12. Historia **"2. HU20"**, lista "Criterios de Aceptación" (6 viñetas, desde `El formulario de alta debe requerir de forma obligatoria…` hasta `…(congelando el precio unitario histórico de cada producto).`).
* **Reemplazar por:**
  * **Dado** que el usuario abrió el formulario "Nueva Orden", **cuando** intenta guardar sin seleccionar un cliente registrado o sin indicar la fecha estimada de entrega, **entonces** el sistema no guarda la orden e indica el dato que falta.
  * **Dado** que el cliente todavía no está registrado, **cuando** el usuario presiona "+ Nuevo Cliente", **entonces** puede darlo de alta sin salir del formulario (nombre y teléfono obligatorios, email opcional) y el cliente queda seleccionado en la orden.
  * **Dado** que el formulario está abierto, **cuando** el usuario presiona "+ Agregar Producto", **entonces** el sistema agrega un renglón para elegir un producto del catálogo e indicar su cantidad.
  * **Dado** que el catálogo tiene productos activos e inactivos, **cuando** el usuario despliega el selector de un renglón, **entonces** solo puede elegir productos en estado "Activo".
  * **Dado** que el usuario está cargando un renglón, **cuando** selecciona un producto o modifica la cantidad, **entonces** el sistema completa el precio unitario vigente y recalcula en tiempo real el subtotal del renglón y el total presupuestado.
  * **Dado** que la orden no tiene productos o algún renglón tiene una cantidad menor o igual a cero, **cuando** el usuario intenta guardar, **entonces** el sistema no guarda la orden e informa el error.
  * **Dado** que la fecha estimada de entrega es anterior a la fecha actual, **cuando** el usuario intenta guardar, **entonces** el sistema muestra una advertencia y le permite elegir entre "Guardar igual" o "Revisar fecha".
  * **Dado** que todos los datos son válidos, **cuando** el usuario guarda la orden, **entonces** el sistema registra la cabecera y el detalle de productos en una única transacción atómica, congela el precio unitario histórico de cada producto y le asigna un número de orden correlativo.

### 10.c. HU21 – Detalle de Pedido

* **Página:** 13. Historia **"3. HU21"**, lista "Criterios de Aceptación" (4 viñetas, desde `Al hacer clic en un pedido del listado…` hasta `…imprimir el comprobante de la orden de trabajo.`).
* **Reemplazar por:**
  * **Dado** que el usuario está en el listado de pedidos, **cuando** presiona el botón "Ver Ficha Técnica" de un pedido, **entonces** el sistema abre la ficha técnica en modo solo lectura.
  * **Dado** que la ficha técnica está abierta, **cuando** el usuario consulta la cabecera, **entonces** ve el nombre, teléfono y email del cliente, la fecha de emisión, la fecha estimada de entrega, el usuario que registró el pedido, el estado actual y las observaciones.
  * **Dado** que el precio de un producto cambió en el catálogo después del alta del pedido, **cuando** el usuario consulta la ficha técnica, **entonces** el desglose muestra las cantidades y el precio unitario histórico aplicado al momento del alta, sin verse afectado por el cambio.
  * **Dado** que la ficha técnica está abierta, **cuando** el usuario consulta la línea de tiempo, **entonces** ve cada cambio de estado del pedido con su fecha y hora, el usuario que lo hizo y las observaciones registradas.
  * **Dado** que la ficha técnica está abierta, **cuando** el usuario presiona "Descargar Comprobante PDF", **entonces** el sistema genera el comprobante de la orden de trabajo y lo descarga como archivo PDF.

### 10.d. HU22 – Transición de Estados del Pedido

* **Página:** 15. Historia **"4. HU22"**, lista "Criterios de Aceptación" (4 viñetas, desde `El sistema debe permitir cambiar el estado de la orden siguiendo la secuencia permitida…` hasta `…emitir una confirmación visual.`).
* **Reemplazar por:**
  * **Dado** un pedido en curso, **cuando** el usuario abre "Actualizar Estado", **entonces** el sistema le ofrece avanzar únicamente al estado siguiente de la secuencia Pendiente → En Diseño → En Producción → Completado → Entregado.
  * **Dado** un pedido en cualquier estado, **cuando** se intenta pasarlo a un estado que no es el siguiente de la secuencia (por ejemplo, de Pendiente directamente a Entregado), **entonces** el sistema rechaza el cambio e informa que la transición no está permitida.
  * **Dado** un pedido en estado "Entregado" o "Cancelado", **cuando** el usuario abre el cambio de estado, **entonces** el sistema no permite avanzarlo: un pedido entregado solo puede volver a un estado anterior y uno cancelado solo puede reactivarse.
  * **Dado** un pedido que no está en "Pendiente", **cuando** el usuario elige "Volver orden a" un estado anterior (también desde "Entregado"), **entonces** el sistema cambia el estado y, si la orden deja de estar en producción, reintegra al stock las cantidades descontadas.
  * **Dado** un pedido cancelado, **cuando** el usuario elige "Reactivar orden en", **entonces** solo puede elegir estados hasta el que tenía al momento de cancelarse y, si lo reactiva en "En Producción" o "Completado", el sistema vuelve a descontar el stock aplicando las reglas de HU23.
  * **Dado** que el usuario vuelve atrás o reactiva un pedido, **cuando** deja el motivo vacío o con menos de 10 caracteres, **entonces** el sistema le advierte que se recomienda indicarlo y le permite confirmar igual.
  * **Dado** cualquier cambio de estado, **cuando** el usuario lo confirma, **entonces** el sistema registra en el historial del pedido la fecha y hora, el usuario y las observaciones, y muestra un mensaje de confirmación.

### 10.e. HU23 – Descuento Automático de Stock de Productos

* **Página:** 16. Historia **"5. HU23"**, lista "Criterios de Aceptación" (4 viñetas, desde `Cuando el usuario cambia el estado de un pedido a "En Producción"…` hasta `…emitir la alerta visual de stock crítico.`).
* **Reemplazar por:**
  * **Dado** un pedido en "En Diseño", **cuando** el usuario lo pasa a "En Producción", **entonces** el sistema verifica que el stock actual de cada producto solicitado sea mayor o igual a la cantidad requerida, bloqueando esos productos durante la operación para evitar inconsistencias.
  * **Dado** que todos los productos tienen stock suficiente, **cuando** se confirma el avance a "En Producción", **entonces** el sistema descuenta las cantidades del stock (`products.current_stock`) en una transacción atómica y registra cada consumo en el historial de movimientos de stock.
  * **Dado** que algún producto no tiene stock suficiente, **cuando** el usuario intenta avanzar a "En Producción", **entonces** el sistema muestra una advertencia con la tabla de faltantes (stock actual, requerido y diferencia) y los botones "Cancelar" y "Avanzar igual"; si cancela, la orden queda en su estado anterior sin cambios.
  * **Dado** que se muestra la advertencia de stock insuficiente, **cuando** el usuario elige "Avanzar igual", **entonces** el sistema pasa la orden a "En Producción", descuenta lo requerido, el stock de los productos faltantes queda en negativo (se muestra como "Faltante") y se deja constancia en el historial del pedido.
  * **Dado** que se muestra la advertencia de stock insuficiente, **cuando** el usuario es administrador, **entonces** también ve el botón "Ir a Productos" para registrar la carga de stock; si es operador, el sistema le indica que avise a un administrador.
  * **Dado** que se descontó el stock, **cuando** algún producto queda con stock menor o igual a su stock mínimo, **entonces** el sistema muestra la alerta de stock crítico indicando los productos afectados.

### 10.f. HU24 – Cancelación de Pedido y Reintegro de Stock

* **Página:** 17. Historia **"6. HU24"**, lista "Criterios de Aceptación" (4 viñetas, desde `El sistema no debe realizar una eliminación física del registro…` hasta `…al stock actual en una transacción atómica.`).
* **Reemplazar por:**
  * **Dado** un pedido que no está entregado ni cancelado, **cuando** el usuario confirma la cancelación, **entonces** el sistema cambia el estado a "Cancelado" sin eliminar el registro (baja lógica) y guarda el motivo en el historial del pedido.
  * **Dado** que el usuario está en el modal de cancelación, **cuando** deja el motivo vacío o con menos de 10 caracteres, **entonces** el sistema le advierte que se recomienda indicarlo y le permite confirmar igual.
  * **Dado** un pedido en estado "Entregado", **cuando** el usuario intenta cancelarlo, **entonces** el sistema no ofrece la opción de cancelar y rechaza la operación.
  * **Dado** un pedido en "En Producción" o "Completado", **cuando** el usuario abre la cancelación, **entonces** el sistema le muestra los productos que se van a reintegrar y, al confirmar, devuelve esas cantidades al stock en una transacción atómica.
