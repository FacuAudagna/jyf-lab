# Selección explícita de productos en Pedidos

**Proyecto:** JYF Lab · **Fecha:** 08/11/2026 · **Orden:** `docs/sprint-5/prompt-claude-ux-productos-pedido.md`

## Problema

Nueva Orden se abría con el primer producto del catálogo ya cargado (`handleOpenCreateOrder` usaba `productsCatalog[0]`). «Agregar Producto» insertaba el primer producto aún no usado (`handleAddItemRow`). Después había que corregir esa elección con un selector por renglón (`handleProductChange`). El usuario podía guardar productos que nunca eligió.

## Interacción resultante

Archivos: `src/pages/Pedidos.jsx`, `src/pages/Pedidos.css`. No hay cambios en el servidor, las reglas de stock, los permisos ni las migraciones.

1. **Alta vacía:** `items: []`, total $0,00 y el mensaje «Todavía no agregaste productos…». Cliente, fecha sugerida (+3 días) y observaciones no cambian.
2. **Buscar producto:** filtra el catálogo activo por nombre, sin distinguir mayúsculas ni acentos. Los resultados sugeridos aparecen solo mientras hay texto de búsqueda; con el campo vacío (también después de agregar un producto) no se muestra la lista. Ningún resultado queda elegido. Enter en la búsqueda no envía el formulario.
3. **Elegir:** cada resultado es un botón (`type="button"`) con nombre completo, unidad, precio y la acción «Elegir». Si el producto ya está en el pedido, se muestra «Ya agregado». Al pulsarlo, el foco pasa a la cantidad de ese renglón sin modificarlo.
4. **Revisar:** el panel «Producto seleccionado» muestra nombre, precio aplicado por unidad, «Cantidad» (sugerida en 1) y «Subtotal a agregar», con la aclaración de que todavía no suma al total. Si el producto ya tenía precio congelado en esa orden, se usa ese precio y se indica «precio original de esta orden» (`frozenPrices`, igual que antes).
5. **Agregar al pedido:** el botón se habilita solo con un producto elegido y una cantidad válida. Recién entonces se agrega el renglón. Después se limpian la selección y la búsqueda, el foco vuelve a «Buscar producto» y un aviso (`role="status"`) confirma lo agregado. Enter en la cantidad equivale a pulsar el botón.
6. **Invalidación:** editar el texto de búsqueda descarta la selección pendiente. «Descartar selección» no modifica los renglones ya agregados.
7. **Guardar con selección pendiente:** no se guarda ni se descarta la selección en silencio. El panel muestra un aviso (`role="alert"`) y recibe el foco para que el usuario agregue o descarte la selección.

El borrador (`productSearch`, `selectedProductId`, `draftQty`, avisos) está separado de `orderForm.items`. `resetProductPicker` lo limpia al abrir el alta o la edición y al cerrar el modal. El alta rápida de cliente no lo toca, así que la selección se mantiene al volver al mismo pedido.

## Detalle de productos agregados

- Cada renglón muestra el producto como texto, la cantidad editable, la unidad, el precio aplicado, el subtotal y «Quitar». Se eliminó el selector de sustitución por renglón: para reemplazar un producto, se quita y se elige otro.
- Las cantidades se guardan como texto mientras se editan, sin forzar un número en cada pulsación. `checkQty` aplica el contrato del servidor (`server/domain/qty.js`): obligatoria, mayor a cero, sin signo negativo, hasta dos decimales y como máximo NUMERIC(10,2). Acepta coma o punto. El error queda junto al campo (`aria-invalid`, `aria-describedby`). El payload se envía como texto con dos decimales (`centsText`).
- El subtotal usa el mismo redondeo que el servidor. Un renglón cargado de la base conserva su subtotal histórico mientras no cambie su cantidad.
- **Duplicados:** se vuelve a comprobar contra el estado vigente (`setOrderForm` funcional). Un doble clic, incluso con dos clics sincrónicos en la misma tarea, agrega un solo renglón.
- **Conservadas:** «Quitar» está deshabilitado y un texto visible lo explica. Bajar la cantidad por debajo de lo conservado muestra un error en el campo, y la validación previa al guardado lo sigue bloqueando. El servidor mantiene `assertEditKeepsConserved`.
- **Productos inactivos** de la orden se muestran con la etiqueta «Inactivo». No se ofrecen en la búsqueda, porque el catálogo cargado es solo el activo.
- El rechazo de edición de órdenes con renglones repetidos de datos anteriores (`ORDER_LEGACY_DUPLICATED_LINES`) no cambia. Esos renglones se cargan tal cual, con claves por `id_order_product`.
- Agregar o guardar una orden Pendiente no toca existencias, igual que antes. No se muestra disponibilidad en el selector y no se bloquea elegir un producto por falta de stock.

## Responsivo

En escritorio y tablet horizontal, los resultados ocupan una línea (nombre | unidad | precio | acción) y los renglones forman una tabla. Hasta 720 px (tablet vertical), cada resultado muestra el nombre completo arriba y la unidad, el precio y la acción debajo. Cada renglón agregado pasa a ser una tarjeta con todos sus datos y «Quitar», sin scroll horizontal.

## Verificación (08/11/2026)

**Automática:** `npm run lint` y `npm run build` sin errores. No hay infraestructura de pruebas de interfaz en el frontend y, según la orden, no se instaló un framework. Como no se tocaron el servidor ni reglas compartidas, no hacía falta volver a ejecutar las pruebas del backend.

**Manual en el navegador (Chrome, base `jyf_lab_demo`, Administrador demo).** La interacción se hizo con teclado real y clics. Algunos estados se leyeron por DOM.

| Caso | Resultado |
| :--- | :--- |
| Abrir Nueva Orden | Sin renglones ni selección; total $0,00. |
| Buscar «banner» + Enter | No envía, no agrega y el total no cambia. |
| Tab + Enter sobre el resultado | Muestra la selección y lleva el foco a Cantidad; el pedido no cambia. |
| Cantidad `1.555` + Enter | No agrega; error junto al campo y botón deshabilitado. |
| Cantidad 2 + dos clics sincrónicos en «Agregar al pedido» | Un solo renglón de 2 unid.; total $70.000; búsqueda limpia y foco en la búsqueda. |
| «Ya agregado» (dos clics) | Sin duplicados ni cambio de cantidad; el foco pasa a la cantidad del renglón. |
| Elegir y luego cambiar la búsqueda | La selección se invalida. |
| Guardar con selección pendiente | No guarda; muestra el aviso junto al selector, conserva la selección y le da el foco. |
| Descartar selección | Los renglones y el total no cambian. |
| Agregar 1,5 pack con Enter | Renglón 1.5; total $106.000; el pedido no se envió. |
| Vaciar una cantidad en el detalle / poner 3 + Enter | Error «Indicá la cantidad.» y subtotal «—»; con 3 se recalcula solo ese renglón; Enter no envía. |
| Quitar | Cambian solo ese renglón y el total. |
| Alta rápida de cliente → Cancelar | La selección pendiente se conserva. |
| Cerrar y reabrir | Alta vacía sin búsqueda, selección ni avisos. |
| Guardar sin productos | Mensaje guía y foco en «Buscar producto». |
| Guardar 2 Banner (Estudio Creativo) y abrir ficha | ORD-00091: 2 unid., $35.000, subtotal y total $70.000. |
| Editar ORD-00091: quitar y reincorporar Banner, agregar Tarjetas | Precio congelado identificado; al guardar, la ficha coincide (Banner 1 + Tarjetas 1 = $53.500). |
| Conservadas e inactivo (simulado) | La demo no tiene órdenes Pendientes con conservadas, inactivos ni repetidos. Se interceptó en el navegador la respuesta de lectura de ORD-00091 sin guardar nada: «Quitar» queda deshabilitado con la explicación visible, 0.5 por debajo de lo conservado muestra el error y el producto inactivo aparece etiquetado y no se ofrece en la búsqueda. |
| Tablet horizontal (1006 px) y vertical (601 px) | Emulado con un iframe del mismo origen dentro de Chrome; no se probó en una tablet física. Los resultados, el panel y los renglones entran sin ocultar nombres, importes ni acciones. |

**Limitaciones observadas:**

- (Resuelto luego con la búsqueda de clientes, ver abajo.) Era previo y ajeno a esta orden: el selector de Cliente se ensancha con el nombre largo del cliente demo «Asociación Cooperadora…». Eso produce un scroll horizontal en el modal y oculta la fecha de entrega. No se modificó, porque la orden pide no introducir cambios ajenos a la carga de productos.
- La verificación creó ORD-00091 (Pendiente, Estudio Creativo, Banner 1 + Tarjetas 1, $53.500) en la base demo. No tiene efecto en stock, pero el pedido nuevo del video recibirá el número siguiente.

## Cliente: búsqueda con sugerencias (agregado el 08/11/2026)

A pedido de Facundo, el selector desplegable de Cliente se reemplazó por el mismo patrón de búsqueda:

- «Buscar por nombre, teléfono o email…» sin distinguir mayúsculas ni acentos. La lista de clientes sugeridos aparece solo mientras hay texto. Enter no envía el formulario. Si no hay coincidencias, se sugiere «+ Nuevo Cliente».
- El cliente se elige con «Elegir». Después se muestra el nombre completo y el contacto, con el botón «Cambiar cliente», que vuelve a la búsqueda sin dejar ningún cliente elegido.
- En la edición, el cliente de la orden aparece ya elegido. El alta rápida de cliente lo deja elegido como antes. Guardar sin cliente muestra el aviso y lleva el foco a la búsqueda.
- La fila Cliente/Fecha usa columnas `minmax(0, …)` y pasa a una sola columna hasta 720 px. Esto resuelve la limitación anterior: el nombre largo del cliente demo ya no ensancha el modal ni oculta la fecha.

Verificado en Chrome con la base demo: búsqueda «asociacion», Enter sin envío, elección con Tab + Enter, «Cambiar cliente», guardar sin cliente y edición de ORD-00091. Tablet vertical emulada a 601 px, sin scroll horizontal. No se probó el alta rápida de punta a punta para no crear clientes en la demo.

## Formato de fechas DD/MM/AAAA (agregado el 08/11/2026)

- `src/components/DateInput.jsx` reemplaza los `input type="date"` en alta/edición de pedidos, filtros de Pedidos e Informes. El campo de texto usa siempre DD/MM/AAAA, sin depender del idioma del navegador. Las barras se agregan solas al escribir; se aceptan `D/M/AAAA` y fechas ISO pegadas. «Abrir calendario» usa el selector nativo. Hacia afuera sigue emitiendo ISO (`YYYY-MM-DD`, o vacío si la fecha está incompleta), así que las validaciones y la API no cambian. Las fechas inexistentes («La fecha no existe.») y las incompletas al salir del campo se marcan junto al campo.
- La línea de tiempo de estados muestra `DD/MM/AAAA` y `HH:MM hs` en dos líneas; antes no tenía año.
- El comprobante PDF del pedido usaba `toLocaleDateString('es-AR')` (`8/11/2026`). Ahora muestra `08/11/2026`: la emisión en el horario del taller y la entrega a partir del DATE. **Requiere reiniciar el backend** para tomar efecto.
- Los listados, las fichas y los informes con sus PDF ya usaban DD/MM/AAAA.

Verificación: lint y build sin errores; `npm test` del servidor 50/50 sobre `jyf_lab_test`. En Chrome: fecha sugerida 11/11/2026, escritura con barras automáticas, 31/02/2027 rechazada, aviso de fecha pasada, filtros de Informes y «Limpiar filtros». El selector nativo no aparece en las capturas: se comprobó el pasaje selector → texto simulando su evento de cambio.
