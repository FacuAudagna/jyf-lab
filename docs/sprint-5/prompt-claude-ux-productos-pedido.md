# Orden para Claude — Selección explícita de productos en Pedidos

**Fecha:** 08/11/2026. **Proyecto:** JYF Lab. **Estado:** orden preparada; aún no implementada.

## 1. Problema y resultado esperado

Durante el repaso de la demo, Facundo detectó que Nueva Orden ya contiene un producto y que «Agregar Producto» agrega otro sin elegirlo. El usuario debe corregir una elección arbitraria del sistema y puede guardar productos que nunca quiso solicitar.

Corregir el flujo de alta y la incorporación de productos durante la edición: **buscar → elegir explícitamente → revisar producto y cantidad → agregar**. Abrir un formulario, buscar, enfocar un resultado o pulsar una acción genérica no debe incorporar productos automáticamente.

Claude implementa y verifica. Esta orden no modifica las decisiones del stock ni requiere rehacer los informes. Continuar hasta completar la interfaz, comprobaciones y documentación del cambio; resolver las decisiones técnicas rutinarias con el repositorio.

## 2. Causa comprobada

En `src/pages/Pedidos.jsx`:

- `handleOpenCreateOrder` toma `productsCatalog[0]`, crea `initialItem` y lo incorpora con cantidad 1.
- `handleAddItemRow` busca el primer producto aún no utilizado y lo inserta directamente con cantidad 1.
- El detalle presenta un selector por renglón que obliga a cambiar después el producto elegido automáticamente.

Revisar esas funciones y sus consumidores, el formulario, el guardado y `Pedidos.css`. Las líneas pueden cambiar; localizar por nombres. Evitar dejar código muerto del flujo sustituido.

## 3. Interacción que debe quedar

### Alta vacía

- Nueva Orden empieza con `items: []` y total $0,00.
- Mostrar «Todavía no agregaste productos. Buscá un producto, elegí la cantidad y agregalo al pedido» o una redacción equivalente.
- Conservar las decisiones actuales de cliente, fecha sugerida y observaciones. No introducir cambios ajenos a la carga de productos.
- Una orden sin productos no se puede guardar; mantener la validación del servidor y el aviso claro en el formulario.

### Selector previo a la incorporación

En la sección de detalle, crear una zona de selección dentro del mismo formulario, sin otro modal anidado. El borrador de selección debe estar separado de `orderForm.items`.

1. **Buscar producto:** búsqueda por nombre, sin seleccionar el primer resultado. Si el catálogo es corto, se pueden mostrar sus opciones desde el inicio; siempre hace falta una elección del usuario.
2. **Elegir:** cada resultado identifica el nombre completo, unidad de medida y precio. El nombre debe seguir siendo legible si es largo. No exigir recordar códigos ni confiar en la posición de una opción.
3. **Revisar:** después de seleccionar, mostrar el nombre, unidad, precio aplicable y campo de cantidad. La cantidad puede sugerirse en 1; el producto nunca se sugiere como una selección confirmada.
4. **Subtotal a agregar:** mostrar el importe de esa selección y distinguirlo del total del pedido. Este importe todavía no integra el presupuesto.
5. **Agregar al pedido:** botón explícito, disponible solo con producto elegido y cantidad válida. Recién entonces incorporar el renglón y actualizar el total.
6. Después de agregar, limpiar la selección y la búsqueda, preparar el foco para buscar otro producto y dejar visible la confirmación de lo agregado. No elegir automáticamente el siguiente.

Editar el texto de búsqueda después de elegir un producto debe invalidar esa selección, para que no permanezca un producto oculto distinto de lo que se está buscando. Limpiar o descartar la selección no modifica lo que ya se agregó al pedido.

Si hay una selección pendiente sin agregar al pulsar Guardar Pedido, avisar junto al selector y permitir agregarla o descartarla explícitamente antes de guardar. No agregarla de forma implícita ni descartarla silenciosamente. Escribir una búsqueda sin elegir un resultado no debe crear un renglón.

### Detalle de lo efectivamente agregado

- Mostrar producto como texto identificable, cantidad, unidad, precio aplicado, subtotal y acción de quitar.
- Mantener edición de cantidad y recalcular subtotal y total. Un producto agregado no cambia por un selector de sustitución arbitrario: para reemplazarlo se quita y se elige otro explícitamente, respetando las restricciones existentes.
- Si un producto ya está agregado, identificarlo en los resultados como «Ya agregado» y orientar a modificar su cantidad en el detalle. No duplicar renglones ni incrementar cantidades de forma silenciosa.
- Las cantidades vacías, cero, negativas, no finitas o con precisión no admitida no son válidas. Durante la edición permitir escribir sin forzar un número distinto a cada pulsación; validar antes de agregar o guardar. Respetar el contrato vigente de cantidades del servidor, sin cambiarlo para acomodar la interfaz.
- No producir doble incorporación con un doble clic ni con Enter seguido de clic. Aplicar la validación de duplicados contra el estado vigente.

## 4. Ejemplo visual orientativo

Adaptar a los componentes y estilos actuales; no copiar un diseño ajeno a la aplicación.

```text
PRODUCTOS DEL PEDIDO

Buscar producto
[ Buscar por nombre...                                      ]

Resultados — ninguna opción elegida automáticamente
Banner Roll-Up 0.85x2.00m         unid.        $35.000,00 [Elegir]
Tarjetas Personales x 1000       pack         $18.500,00 [Elegir]

Después de elegir un resultado:
Producto seleccionado: Banner Roll-Up 0.85x2.00m
Precio aplicado: $35.000,00 por unid.
Cantidad [2]     Subtotal a agregar: $70.000,00
[Descartar selección] [Agregar al pedido]

Productos agregados
Producto                       Cantidad  Unidad  Precio      Subtotal
Banner Roll-Up 0.85x2.00m        [2]       unid.   $35.000,00  $70.000,00 [Quitar]

Total presupuestado: $70.000,00
```

Los importes del ejemplo son ilustrativos. Usar los datos cargados y el precio que corresponda a cada caso.

## 5. Edición y reglas que deben conservarse

- Al editar una orden Pendiente, cargar sus renglones reales. No vaciarla ni reemplazarlos por valores del catálogo.
- Conservar precios y subtotales históricos. Si se quita y reincorpora un producto que ya tenía precio congelado en esa edición, mantener la política actual de `frozenPrices`; no recalcular todos los renglones con precios vigentes.
- Los nuevos productos toman el precio aplicable según el contrato actual. Identificar el precio y la unidad antes de confirmar su incorporación.
- Conservar productos históricos inactivos que ya forman parte del pedido y su identificación como inactivos. No ofrecerlos como altas nuevas desde el catálogo activo.
- Con unidades conservadas, mantener la prohibición de quitar el producto o bajar la cantidad por debajo de lo conservado, con explicación visible. No permitir que la nueva interacción eluda esa regla.
- Mantener el rechazo claro de edición de órdenes históricas con renglones repetidos y precios distintos. No normalizar ni fusionar esos datos.
- No cambiar permisos, estados permitidos, conciliación, distribución, reactivación, idempotencia, migraciones ni reglas de cobertura de faltantes.
- No bloquear elegir un producto por falta de stock. La decisión de avanzar con faltante y el bloqueo de entrega siguen perteneciendo al flujo de producción. Si se muestra disponibilidad, llamarla saldo disponible neto y no presentarla como una reserva ya aplicada ni como garantía de entrega.
- Seleccionar y agregar productos al formulario no debe afectar existencias. Guardar el pedido Pendiente tampoco introduce un descuento nuevo.

## 6. Accesibilidad y tamaños

- Conservar el lenguaje y el diseño de la aplicación. Textos concretos: «Buscar producto», «Cantidad», «Agregar al pedido», «Descartar selección» y «Quitar».
- La búsqueda y los resultados deben poder utilizarse con teclado y tener etiquetas accesibles. Si se implementa un combobox, resolver sus estados, foco y navegación correctamente; también es válido un buscador con lista de botones accesibles. Evitar introducir una dependencia grande para resolver este flujo.
- Enter en la búsqueda no debe enviar el formulario, incorporar el primer resultado ni guardar una orden accidentalmente. Elegir un resultado exige una acción explícita.
- Asociar los errores a la cantidad o a la selección que los provocó. Los botones secundarios dentro del formulario deben ser `type="button"`.
- Restablecer búsqueda, selección, cantidad y errores al cerrar/reabrir o cambiar entre alta y edición; no arrastrar borradores de otra orden. Mantener la selección si se abre el alta rápida de cliente y se regresa al mismo pedido.
- Comprobar escritorio y tamaños de referencia de tablet, horizontal y vertical. Evitar que nombres, importes o acciones esenciales queden ocultos. Si se usan tarjetas en vertical, conservar toda la información necesaria para verificar qué se agrega.

## 7. Verificación y cierre

Comprobar en la base de demostración, sin recrearla ni tocar datos reales:

| Caso | Resultado esperado |
| :--- | :--- |
| Abrir Nueva Orden | Sin productos, sin selección y total cero. |
| Buscar y cambiar el texto sin elegir | Sin renglones nuevos y sin cambio del total. |
| Elegir un producto | Se muestra la selección; el pedido no cambia todavía. |
| Cantidad inválida | No se agrega y el error se identifica junto al campo. |
| Elegir y agregar 2 unidades | Se incorpora exactamente ese producto y cantidad; total correcto. |
| Agregar un segundo producto | No aparece un producto arbitrario antes de elegirlo. |
| Producto ya agregado, doble clic o Enter | No duplica ni aumenta cantidades silenciosamente; no envía el pedido por accidente. |
| Guardar con selección pendiente | Exige agregarla o descartarla antes de guardar, sin perderla silenciosamente. |
| Cambiar cantidad o quitar | Solo cambian los renglones correspondientes y sus importes. |
| Cerrar y reabrir | Alta nueva vacía; sin búsquedas ni selecciones residuales. |
| Guardar y abrir ficha | Coinciden exactamente productos, cantidades y total con lo confirmado. |
| Editar una orden Pendiente | Conserva renglones y precios históricos; se pueden incorporar nuevos de forma explícita. |
| Conservadas o producto histórico inactivo | Se mantienen las restricciones y los datos existentes. |
| Escritorio y tablet | Controles legibles y accesibles con teclado y puntero/táctil simulado. |

Ejecutar lint y build. Si existe infraestructura adecuada de pruebas de interfaz, agregar regresiones centradas en las incorporaciones involuntarias, el guardado con selección pendiente y la edición histórica. No instalar un framework completo solo para esta corrección. Si se modifican reglas compartidas o el servidor, ejecutar también las pruebas existentes que cubran ese alcance. Informar qué comprobaciones fueron automáticas y cuáles manuales; no presentar emulación como prueba en tablet física.

El frontend y backend ya fueron iniciados por Codex para el repaso: puertos 5173 y 3001, backend conectado a `jyf_lab_demo`. Aprovechar la recarga de Vite; no cerrar procesos ajenos ni cambiar el servidor a la base real. No recrear la demo para verificar esta corrección; conservar el escenario del repaso.

Actualizar brevemente la documentación técnica del cambio y el paso de alta en `guion-demo-stock-y-sprint5.md` si necesita aclaración. No editar el PDF académico ni incorporar cambios al contenido del Sprint 5 del informe: Facundo postergó esa edición. No incluir en el commit cambios documentales previos ajenos a esta orden.

Guardar los cambios propios en un commit local, sin push. Entregar resumen de la interacción resultante, archivos modificados, verificaciones realmente ejecutadas y cualquier limitación pendiente. No terminar únicamente proponiendo una interfaz.

## Prompt para iniciar el trabajo

> Leé `docs/sprint-5/prompt-claude-ux-productos-pedido.md` e implementá la orden completa. El alta debe empezar vacía y un producto solo debe incorporarse después de buscarlo, elegirlo, revisar cantidad y confirmar «Agregar al pedido». Corregí también la incorporación durante la edición, preservando históricos y conservadas. No cambies las reglas del stock ni los informes. Continuá hasta implementar, verificar y documentar; conservá la base demo y los procesos del repaso. Hacé un commit local solo con tus cambios, sin push. No edites el informe académico ni incluyas cambios ajenos.
