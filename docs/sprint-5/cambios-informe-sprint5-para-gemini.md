# Instrucciones para Gemini en Google Docs - Correcciones y Sprint 5

**Actualización de planificación del 05/11/2026:** el alcance ya está autorizado para implementar. Se confirmó corregir primero el stock y después HU25 a HU30; mantener el avance con faltantes pero impedir la entrega hasta resolverlos por pedido; y confirmar qué trabajo previo se conserva al reactivar. Las funciones siguen pendientes hasta su programación y verificación. Al editar la planificación, describir estas decisiones como reglas a implementar y conservar como limitaciones los comportamientos actuales que este archivo identifica. La orden técnica vigente está en `prompt-claude-implementacion-sprint5.md`; no insertar esta nota de control ni su nombre de archivo en el informe académico.

**Uso para Facundo:** proporcioná este archivo completo a Gemini como contexto y usá el mensaje inicial siguiente. Es una versión autónoma para editar el informe abierto en Google Docs: contiene las correcciones de la profesora y el contenido del Sprint 5. No necesita acceso al repositorio ni a la otra guía técnica.

**Mensaje inicial para Gemini:**

> Trabajá sobre el documento de Google Docs que tengo abierto. Aplicá las instrucciones de este archivo, conservando los estilos y la organización que ya tiene. Primero revisá su formato; después realizá el PASO 1 y el PASO 2, y terminá con el PASO 3. Insertá únicamente el contenido indicado como TEXTO PARA EL DOCUMENTO. Las instrucciones, identificadores de bloque y controles de edición son para vos y no deben aparecer en el informe. No resumas las historias ni elimines sus criterios, mockups o subtareas. Si alguna operación de formato no está disponible, identificá exactamente qué queda pendiente sin afirmar que la realizaste.

---

## CONTRATO DE EDICIÓN - Instrucciones para Gemini, no insertar

### Documento y alcance

- El documento de destino es el informe acumulado de Facundo Audagna para JYF Lab, Práctica Profesionalizante III, con Sprint 3, Sprint 4 y un apartado Video correspondiente al Sprint 4. El nombre de referencia es `GrupoFacundoAudagna_Parcial1`.
- La copia revisada tenía 21 páginas. Sus números se usan solo como orientación: localizá los cambios por título, código HU y texto. La versión abierta puede tener una paginación diferente o cambios ya aplicados.
- Leé primero la estructura y el formato del documento abierto. Este archivo no contiene una lectura en vivo de Google Docs; el documento abierto es la referencia para reproducir sus estilos.
- Corregí únicamente los puntos indicados. Conservá las demás actividades, la portada general, los nombres, las estimaciones históricas y los enlaces existentes. No reescribas retrospectivas como si funciones posteriores ya hubieran existido en Sprint 3.
- Si un texto nuevo ya está incorporado, verificá su equivalencia y evitá duplicarlo. Si hay otra sección Sprint 5, completala en su ubicación actual en vez de crear un segundo Sprint 5.
- Si el texto de origen cambió, buscá la misma regla dentro de la HU correspondiente. Si no podés identificar el destino de forma inequívoca, dejá ese cambio sin aplicar y detallalo en tu respuesta; continuá con los cambios independientes.
- Todo el Sprint 5 se presenta como **planificación propuesta**, no como desarrollo terminado. La corrección de reintegros según recuperabilidad sigue **pendiente de implementación**. No inventes pruebas ejecutadas, pantallas existentes, fechas de entrega comprometidas ni horas reales trabajadas.
- Este encargo es edición documental. No implica programar, ejecutar pruebas del sistema ni afirmar que se corrigió su comportamiento.

### Reproducir el formato existente

Usá elementos equivalentes del documento como modelo. Conservá sus propiedades reales: fuente, tamaño, negritas, color, interlineado, espaciado anterior/posterior, sangrías, bordes, rellenos y estilo de listas. No apliques una plantilla nueva ni un formato global a todo el documento.

| Elemento que vas a incorporar | Modelo dentro del documento abierto | Instrucción de formato |
| :--- | :--- | :--- |
| Título del Sprint 5 | Título «Sprint 4» | Mismo nivel de título, tipografía y tratamiento visual. El título nuevo es «Sprint 5 - Listados e Informes». |
| Datos de la carátula interna | Datos de la portada y comienzo de los sprints | Mantener el lenguaje visual del informe. No crear una nueva portada general ni cambiar la existente. |
| «Sprint Backlog» | «Sprint Backlog» del Sprint 4 | Mismo nivel y estilo de título. |
| Otros apartados principales | «Historias de Usuario de Pedidos» | Usar su estilo para Objetivo, Alcance, Reglas de negocio y demás apartados equivalentes. |
| Tabla del nuevo backlog | Tabla del backlog del Sprint 4 | Tabla real de cinco columnas; mismos bordes, rellenos, fuente, alineación y encabezado. Adaptar los anchos al contenido sin salir del margen. |
| Historias del Sprint 5 | «1. HU19: Como…» y las historias siguientes | Lista automática del 1 al 6, reiniciada para Sprint 5. Conservar el formato de la narración y las sangrías de las HU existentes. |
| Rótulos dentro de cada HU | «Criterios de Aceptación», «Prototipo de Interfaz/Mockup» y «Subtareas Técnicas» | Mismos niveles y estilo de viñeta. No convertir cada rótulo en un título principal. |
| Criterios | Criterios de HU19 a HU24 | Una viñeta por criterio, bajo su rótulo. Negrita en Dado, cuando y entonces. No continuar la numeración de historias dentro de los criterios. |
| Subtareas | Subtareas de HU20 o HU21 | Viñetas con la estimación al final de cada tarea. Mantener el total en el rótulo. No convertirlas en tablas si las HU existentes usan viñetas. |
| Texto explicativo | Párrafos de Sprint 4 | Misma fuente, tamaño, interlineado y alineación del cuerpo. |
| Mockups | Mockups de las historias anteriores | Conservar su lenguaje visual y fuente monoespaciada si corresponde. Aplicar las correcciones locales de legibilidad indicadas abajo. |
| Pie de figura | Pies existentes, si los hay | Mismo estilo. Si no hay modelo, usar un pie discreto con fuente del cuerpo y tamaño 11. |

**Requisitos de presentación:** cuerpo en Arial, Calibri o similar, tamaño 11; interlineado 1,15; texto del cuerpo justificado; márgenes de 2,5 cm; numeración continua e índice automático. Si detectás diferencias con estos requisitos, no reformatees todo el informe sin indicarlo: mantené el estilo existente en las inserciones y señalá la discrepancia para revisión. Los mockups y tablas pueden usar alineación local adecuada; no justifiques texto monoespaciado.

**Interpretación de este Markdown:** los signos `#`, los asteriscos, las barras de tabla, las comillas de cita y los delimitadores de bloques sirven para describir estructura. Convertilos a títulos, negritas, tablas y párrafos reales; no los pegues como caracteres literales. En los mockups conservá los caracteres que representan controles, columnas o separadores. No insertes las etiquetas INICIO/FIN, C01, D01 ni las instrucciones «no insertar».

**Mockups:** conservá sus datos y controles completos, alineados a la izquierda, sin ajuste que rompa las columnas. Usá el ancho útil del documento. No agregues una etiqueta de lenguaje como `None` o `text`. Si no podés representar un esquema legible con los controles disponibles, conservá su contenido y explicá qué ajuste manual falta; no lo sustituyas por «aquí va un mockup». Los ejemplos ya usan líneas cortas para facilitar su colocación.

**Paginación:** usá saltos de página reales, no una sucesión de líneas vacías. Mantené títulos con el párrafo siguiente y, cuando entren en una página, cada mockup con su pie. En tablas que continúan, repetí el encabezado. No cambies encabezados, pies ni numeración general por insertar el nuevo sprint.

---

## PASO 1 - Corregir Sprint 3 y Sprint 4

Todas las ubicaciones e indicaciones de este paso son instrucciones para Gemini. Insertá únicamente los textos delimitados para el documento.

### C01 - Corregir el nombre del interceptor

**Destino:** Sprint 3, Registro de Mejoras Implementadas, Mejora 2, «Solución Implementada»; página de referencia 6.

Reemplazá solo `axios,interceptions.response.use` por `axios.interceptors.response.use`. Conservá el formato del párrafo.

### C02 - Unificar motivo y descripción de HU24

**Destinos:** fila HU24 del backlog del Sprint 4, página de referencia 10; y narración «6. HU24», página de referencia 19. Reemplazá la descripción de la historia en ambos lugares por el mismo texto siguiente. Conservá prioridad, estimación y dependencias del backlog, y la numeración de la historia.

**INICIO TEXTO PARA EL DOCUMENTO - descripción HU24**

Como administrador/operador, quiero cancelar un pedido con motivo recomendado y registrar el tratamiento de los productos afectados, para mantener la baja lógica de la orden y la trazabilidad de su inventario.

**FIN TEXTO PARA EL DOCUMENTO**

En HU24 conservá el criterio y el rótulo del mockup que indican motivo recomendado. Agregá después de los criterios, con formato de nota del cuerpo:

**INICIO TEXTO PARA EL DOCUMENTO - regla única del motivo**

El motivo de cancelación es opcional y recomendado. Si está vacío o tiene menos de 10 caracteres, la interfaz advierte al usuario, pero permite confirmar. Si no se informa, el historial registra «Cancelada sin motivo informado». No se exige una longitud mínima obligatoria.

**FIN TEXTO PARA EL DOCUMENTO**

### C03 - Distinguir avance y retroceso en HU22

**Destino:** HU22, criterios de aceptación; páginas de referencia 15 y 16.

Reemplazá el criterio que comienza «Dado un pedido en cualquier estado, cuando se intenta pasarlo a un estado que no es el siguiente…» por:

**INICIO TEXTO PARA EL DOCUMENTO - avance sin saltos**

**Dado** un pedido en curso, **cuando** el usuario intenta avanzarlo omitiendo uno o más estados de la secuencia, por ejemplo de Pendiente directamente a Entregado, **entonces** el sistema rechaza el avance e informa que la transición no está permitida. Los retrocesos y las reactivaciones se rigen por sus criterios específicos.

**FIN TEXTO PARA EL DOCUMENTO**

Reemplazá el criterio que comienza «Dado un pedido que no está en Pendiente…» y contiene «si la orden deja de estar en producción» por:

**INICIO TEXTO PARA EL DOCUMENTO - retroceso actual**

**Dado** un pedido para el que se permite un retroceso, **cuando** el usuario confirma el destino, **entonces** el sistema registra el nuevo estado y su historial. Si el origen es En Producción, Completado o Entregado y el destino es Pendiente o En Diseño, la implementación actual reintegra las cantidades descontadas. Si ambos estados pertenecen al conjunto En Producción, Completado y Entregado, o el retroceso es de En Diseño a Pendiente, el saldo no cambia. El reintegro total de la implementación actual está sujeto a la corrección por recuperabilidad documentada en las reglas de negocio.

**FIN TEXTO PARA EL DOCUMENTO**

Agregá inmediatamente después, como otra viñeta de aceptación:

**INICIO TEXTO PARA EL DOCUMENTO - avance normal**

**Dado** un pedido que ya tiene aplicado el descuento de productos, **cuando** avanza de En Producción a Completado o de Completado a Entregado, **entonces** el sistema conserva el descuento existente, sin realizar otro descuento ni un reintegro.

**FIN TEXTO PARA EL DOCUMENTO**

Conservá los restantes criterios. No afirmes que la reactivación ya calcula recuperaciones parciales: actualmente vuelve a descontar renglones completos y ese tratamiento también debe corregirse.

### C04 - Corregir la finalidad de HU23 y explicar «Avanzar igual»

**Destinos:** fila HU23 del backlog del Sprint 4 y enunciado de HU23; páginas de referencia 10 y 17.

En esos dos lugares reemplazá únicamente `para evitar quiebres de stock.` por `para registrar su afectación al inventario y advertir los faltantes antes de confirmar el avance.`

**Destino adicional:** cuarto criterio de HU23, el que describe «Avanzar igual». Reemplazalo por:

**INICIO TEXTO PARA EL DOCUMENTO - confirmación del faltante**

**Dado** que se muestra una advertencia de stock insuficiente, **cuando** el usuario confirma «Avanzar igual», **entonces** el sistema pasa la orden a En Producción, descuenta la cantidad solicitada y registra la confirmación del faltante en el historial del pedido y en los movimientos del producto. Si el saldo queda negativo, se muestra como «Faltante»: expresa un descuento superior a las existencias registradas, no una cantidad física negativa ni una reposición realizada. El avance no garantiza que estén disponibles todas las unidades para completar o entregar el trabajo.

**FIN TEXTO PARA EL DOCUMENTO**

**En el mockup de HU23**, antes de los botones, reemplazá «Si avanza igual, el stock de los productos faltantes quedará en negativo hasta que se registre la carga» por:

**INICIO TEXTO PARA EL DOCUMENTO - advertencia del mockup**

Avanzar igual registra el faltante y no genera existencias. El saldo debe regularizarse con ingresos reales o una corrección de inventario justificada.

**FIN TEXTO PARA EL DOCUMENTO**

Debajo del mockup agregá, si no está:

**INICIO TEXTO PARA EL DOCUMENTO - permiso de reposición**

El botón «Ir a Productos» se muestra solo al administrador. Al operador se le indica que avise a un administrador.

**FIN TEXTO PARA EL DOCUMENTO**

### C05 - Aclarar el alcance de `order_supplies` en Sprint 3

**Destino:** Registro de Mejoras Implementadas, Mejora 1, después de «Validación Realizada» y antes de Mejora 2; página de referencia 6. No cambiar el estado histórico de HU15.

**INICIO TEXTO PARA EL DOCUMENTO - aclaración de alcance**

**Aclaración de alcance:** en el Sprint 3 se incorporó la estructura `order_supplies` para relacionar pedidos con materias primas y conservar el costo unitario aplicado cuando se registren esos consumos. Esta mejora estructural no implementó el descuento automático de insumos. La HU15 permanece pendiente. En el Sprint 4 se desarrolló por separado el detalle comercial `order_products` y el descuento del saldo de productos del catálogo; no se descuenta simultáneamente papel, tinta u otros insumos mediante `order_supplies`.

**FIN TEXTO PARA EL DOCUMENTO**

### C06 - Documentar la limitación de recuperación de HU24

**Destino:** cuarto criterio de HU24, que promete devolver las cantidades al cancelar desde En Producción o Completado; página de referencia 19. Reemplazalo por una viñeta con el texto siguiente:

**INICIO TEXTO PARA EL DOCUMENTO - cancelación actual**

**Dado** un pedido en En Producción o Completado, **cuando** el usuario abre la cancelación, **entonces** la implementación actual muestra y reintegra al confirmar todas las cantidades de sus renglones en una transacción atómica. Este comportamiento requiere la corrección por recuperabilidad descripta en las reglas de negocio; no comprueba recuperación física.

**FIN TEXTO PARA EL DOCUMENTO**

Después de los criterios actuales, agregá un bloque claramente separado con rótulo en negrita «Corrección funcional pendiente de implementación». No lo mezcles con funciones terminadas.

**INICIO TEXTO PARA EL DOCUMENTO - recuperación pendiente**

**Corrección funcional pendiente de implementación**

**Dado** un pedido que ya tiene cantidades descontadas, **cuando** se confirma su cancelación y se determina qué unidades siguen siendo reutilizables, **entonces** solo esas unidades se reintegran al stock; las cantidades consumidas, dañadas o personalizadas sin posibilidad de reutilización no aumentan el saldo disponible. El sistema debe conservar el detalle de la decisión y evitar duplicar el reintegro.

Esta corrección también debe contemplar los retrocesos y las reactivaciones: una cantidad que no fue reintegrada no debe descontarse nuevamente por el solo hecho de reactivar la orden. Cuando existió un faltante, debe distinguirse la liberación de cantidades comprometidas pero nunca disponibles de la devolución de unidades físicas recuperadas. El detalle de esa política y su implementación continúan pendientes.

**FIN TEXTO PARA EL DOCUMENTO**

Debajo del mockup actual de HU24 agregá:

**INICIO TEXTO PARA EL DOCUMENTO - nota del mockup de cancelación**

La pantalla actual devuelve todos los renglones. Se requiere su adaptación para distinguir cantidades recuperables y no recuperables según el producto y el trabajo realizado.

**FIN TEXTO PARA EL DOCUMENTO**

Después de las subtareas históricas de HU24, sin modificar su total de 3 h, agregá:

**INICIO TEXTO PARA EL DOCUMENTO - tarea de corrección separada**

**Tarea de corrección pendiente:** revisar el reintegro según recuperabilidad y su consistencia con retrocesos, reactivaciones y faltantes. Estimación pendiente de refinamiento. Este trabajo no forma parte de las horas históricas del Sprint 4 ni de las 32 h propuestas para Listados e Informes.

**FIN TEXTO PARA EL DOCUMENTO**

### C07 - Ajustes puntuales en los mockups existentes

Aplicá estos cambios dentro de sus prototipos, conservando el formato visual salvo las mejoras de legibilidad necesarias:

- HU19, listado de Pedidos, página de referencia 11: edición solo en Pendiente; cancelar permitido excepto en Entregado y Cancelado. Ver ficha disponible en todas las filas. Identificar claramente las acciones de avance, retroceso y reactivación que correspondan; no dejar botones vacíos que parezcan habilitados. Cancelar Completado no implica reintegro total válido para todos los productos.
- HU20, Nueva Orden, página de referencia 13: incorporar `[ + Nuevo Cliente ]` junto al selector y una nota «Alta rápida: nombre y teléfono obligatorios; email opcional».
- HU21, Ficha Técnica, páginas de referencia 14 y 15: incorporar «Historial de estados» con fecha/hora, estado, usuario y observación. Si faltan datos para una fila ilustrativa, usar rótulos de campos sin inventar resultados reales.
- HU22, Actualizar Estado, página de referencia 16: el ejemplo está en En Diseño; conservar el avance a En Producción y cambiar el destino de retroceso de En Diseño a Pendiente.
- En todos los mockups afectados: quitar `None` si aparece como etiqueta de lenguaje, alinear el esquema a la izquierda y evitar saltos que rompan columnas. No cambiar los colores generales del informe. Agregar pies numerados según el sistema de numeración que ya utilice el documento.

### C08 - Agregar las reglas de stock al cierre de Sprint 4

**Destino:** después de las subtareas de HU24 y su nota de corrección pendiente, antes del apartado Video del Sprint 4. No ubicar este contenido después del video como si perteneciera al Sprint 5. Crear el título «Reglas de negocio y alcance del stock» con el estilo de los apartados del Sprint 4; debajo, tres subapartados del nivel inmediatamente inferior.

**INICIO TEXTO PARA EL DOCUMENTO - reglas de stock**

**Reglas de negocio y alcance del stock**

**Insumos y productos**

El modelo diferencia materias primas (`supplies`) y productos del catálogo comercial (`products`). `order_supplies` conserva la estructura prevista para registrar cantidades y costos de insumos por pedido, pero el consumo automático de materias primas de HU15 no está integrado al flujo actual. `order_products` representa los renglones comerciales con sus precios históricos y sus cantidades alimentan el descuento de productos implementado en el Sprint 4.

Por lo tanto, ambas tablas conviven estructuralmente, mientras que el mecanismo automático operativo del módulo de Pedidos corresponde al saldo de productos. Los descuentos y reintegros se registran en `product_stock_movements`; sus nombres técnicos no deben confundirse con recuperación física de materiales ya utilizados. No existe actualmente una separación de stock físico, unidades reservadas y cantidades no recuperables.

**Saldo negativo y regularización**

«Avanzar igual» constituye una excepción confirmada por el usuario: permite continuar el flujo de la orden aun cuando las cantidades solicitadas superan el saldo de productos registrado. El resultado negativo representa un déficit en ese registro; no significa que existan unidades físicas negativas ni que el faltante se haya resuelto. Por ejemplo, con saldo 4 y un pedido de 6 unidades, el descuento confirmado deja un saldo de -2.

La regularización requiere verificar la causa de la diferencia. Si corresponde a un ingreso real de productos, el administrador registra la cantidad ingresada mediante «Cargar stock», con una referencia que permita identificar su procedencia. En el ejemplo, una carga real de 5 unidades lleva el saldo de -2 a 3; no a 5. Si corresponde a un error de registro, se utiliza un ajuste basado en una comprobación del inventario y se documenta su causa. El ajuste no debe utilizarse para ocultar faltantes ni para simular productos que no existen. Ambos mecanismos generan movimientos con usuario, cantidad y saldos anterior y resultante.

La posibilidad de continuar con faltantes se justifica únicamente como una decisión operativa informada mientras se verifica o completa la disponibilidad; no constituye una garantía de producción ni de entrega. El sistema actual registra la advertencia y la confirmación, pero no administra un circuito de reposición, una fecha de regularización ni un bloqueo de entrega por faltantes. Esos límites se mantienen explícitos en esta entrega.

Antes de equiparar un conteo físico con el saldo del sistema, debe definirse cómo se consideran las unidades ya apartadas para pedidos. El modelo actual no separa reservas y existencias físicas. Si se adopta un saldo de disponibilidad que descuente reservas, un conteo físico sin descontarlas podría duplicar disponibilidad. Esa separación debe resolverse al corregir la política de stock; no se presume existente por cambiar la redacción del informe.

**Transiciones y reintegros**

El avance normal de En Producción a Completado y de Completado a Entregado conserva el descuento aplicado: no reintegra ni vuelve a descontar cantidades. Los retrocesos dentro de esos tres estados también conservan ese descuento. La implementación actual lo revierte por completo al retroceder a Pendiente o En Diseño, o al cancelar desde En Producción o Completado.

La revisión del negocio determinó que esa devolución total solo es válida cuando todas las unidades afectadas al pedido siguen siendo reutilizables. En el taller, la posibilidad de reutilización depende del producto: pueden existir unidades recuperables, productos personalizados que no sirven para otro cliente y recuperaciones parciales. Por lo tanto, se requiere que los reintegros reflejen las cantidades realmente disponibles después de la operación y que las unidades no recuperables no se sumen al inventario.

Se registra como corrección funcional pendiente la identificación y confirmación de cantidades recuperables por renglón, junto con el ajuste de retrocesos y reactivaciones para evitar movimientos duplicados. El sistema actual no realiza esa distinción y reintegra todos los renglones; esta limitación no se considera resuelta únicamente mediante la presente aclaración documental. La relación entre reservas, déficit registrado y existencias físicas también debe definirse en esa corrección.

**FIN TEXTO PARA EL DOCUMENTO**

### C09 - Agregar un plan de verificación, sin declararlo ejecutado

**Destino:** después de las reglas de stock y antes del video. Título con estilo de apartado «Plan de verificación de movimientos de stock».

**INICIO TEXTO PARA EL DOCUMENTO - plan de verificación**

**Plan de verificación de movimientos de stock**

Los casos siguientes constituyen verificaciones previstas. No se presentan como pruebas ejecutadas. Los casos de recuperación parcial o nula requieren primero corregir la implementación. En los ejemplos de recuperación se utiliza un único producto medido en unidades, con saldo inicial 10 y cantidad de pedido 4, salvo indicación contraria.

| Caso | Secuencia y resultado a comprobar | Estado de la verificación |
| :--- | :--- | :--- |
| Avance normal | En Diseño → En Producción: 10 → 6. Luego Completado y Entregado: permanece en 6. Un descuento, sin reintegros por avance. | Pendiente de ejecutar; regla presente en código. |
| Retroceso dentro del conjunto descontado | Completado → En Producción o Entregado → Completado: permanece en 6, sin nuevo movimiento de stock. | Pendiente de ejecutar; regla presente en código. |
| Cancelación sin descuento previo | Pendiente o En Diseño → Cancelado: permanece en 10. | Pendiente de ejecutar; regla presente en código. |
| Recuperación total | Desde En Producción, cancelar con 4 unidades reutilizables: 6 → 10; registrar reintegro de 4. | Pendiente de verificar con la política corregida. |
| Recuperación parcial | Desde En Producción, cancelar con 3 unidades reutilizables y 1 no recuperable: 6 → 9; registrar reintegro de 3 y conservar trazabilidad de la unidad no recuperable. | Pendiente de implementación y prueba; actualmente devolvería las 4. |
| Producto no recuperable | Desde Completado, cancelar con las 4 unidades personalizadas sin reutilización: permanece en 6; no crear existencias recuperadas. | Pendiente de implementación y prueba; actualmente devolvería las 4. |
| Retroceso con productos no recuperables | Salir de En Producción o Completado hacia un estado anterior: no recuperar automáticamente las unidades ya consumidas o inutilizables. | Pendiente de implementación y prueba. |
| Reactivación después de recuperación parcial | Verificar que no se descuente otra vez la parte que nunca fue reintegrada; determinar el efecto esperado según la nueva política de afectación por orden. | Pendiente de definir el detalle, implementar y probar. |
| Faltante y carga real | Saldo inicial 4, pedido de 6: sin confirmación no cambia el saldo; con confirmación queda -2. Carga real de 5: saldo 3, con movimientos y usuario identificables. | Pendiente de ejecutar; aritmética presente en código. |
| Cancelación/reactivación con faltante previo | Comprobar por separado liberación de compromisos sin existencias y recuperación de unidades reales, sin inventar stock ni duplicar descuentos. | Pendiente de definir el detalle, implementar y probar. |
| Motivo opcional | Cancelar con motivo vacío o corto: advertencia en la interfaz, posibilidad de confirmar y registro correspondiente en el historial. | Pendiente de ejecutar; regla presente en código. |

La evidencia a conservar por caso comprende la orden y el producto utilizados, los estados anterior y final, los saldos anterior y resultante, la cantidad y el tipo de movimiento, el usuario y la decisión de recuperación cuando corresponda. Debe mostrarse el historial del producto además del cambio de estado del pedido. En los casos sin movimiento, se comprobará que no se agregaron descuentos ni reintegros.

**FIN TEXTO PARA EL DOCUMENTO**

---

## PASO 2 - Incorporar el Sprint 5

Las instrucciones de ubicación y formato de este paso no se insertan en el informe. Los bloques D01 a D07 son el contenido académico que debe incorporarse, sin resumir.

### D01 - Carátula interna

**Ubicación:** después del apartado Video del Sprint 4 y de su enlace existente. Conservar el enlace y su pertenencia al Sprint 4. Insertar un salto de página y crear esta carátula interna. Al terminar, insertar otro salto de página para comenzar el desarrollo del sprint. Si Sprint 5 ya existe, completar esa sección sin duplicar la carátula.

**INICIO TEXTO PARA EL DOCUMENTO - carátula**

**Sprint 5 - Listados e Informes**

**Proyecto:** JYF Lab - Sistema de gestión para taller de diseño gráfico e impresión.

**Carrera y materia:** Desarrollo de Software - Práctica Profesionalizante III.

**Semestre y año:** 6.º semestre - 2026.

**Integrante:** Facundo Audagna.

**Docente:** Gallardo Nadia.

**Contenido de la entrega:** planificación del Sprint Backlog, historias de usuario, criterios de aceptación, prototipos de interfaz y subtareas técnicas estimadas.

**FIN TEXTO PARA EL DOCUMENTO**

### D02 - Objetivo, situación inicial y alcance

**Ubicación:** después de la carátula interna. Aplicar a los títulos el estilo de los apartados del Sprint 4 y al resto el estilo del cuerpo.

**INICIO TEXTO PARA EL DOCUMENTO - objetivo y alcance**

**Objetivo y situación inicial**

El Sprint 5 se orienta a planificar el módulo de Listados e Informes de JYF Lab. Su objetivo es facilitar el seguimiento del taller y la consulta de información consolidada mediante filtros, agrupaciones, indicadores y descargas en PDF, utilizando los datos registrados en los módulos existentes.

Al iniciar esta planificación, el proyecto cuenta con gestión de pedidos y sus estados, catálogo de productos, inventario de insumos, movimientos de stock de productos, administración de usuarios y un Dashboard conectado a la base de datos. La consulta de pedidos y el comprobante PDF individual corresponden al Sprint 4 y se utilizarán como antecedentes para las nuevas consultas.

Respecto de las historias postergadas en el Sprint 3, el núcleo de Pedidos de HU13 se desarrolló mediante HU19 a HU24 y el bloqueo de acceso de HU18 cuenta con implementación. HU12 dispone de listado y alta rápida de clientes, pero no de su gestión integral. HU16 dispone de indicadores operativos reales, aunque continúa pendiente parte del alcance original. HU14, HU17 y el consumo automático de materias primas de HU15 permanecen pendientes.

La devolución del Sprint 4 requiere además corregir la política de reintegros: el sistema devuelve actualmente todos los productos descontados al cancelar o realizar determinados retrocesos, pero la reutilización depende del producto y del trabajo realizado. Esa corrección funcional se registra por separado; la documentación de Listados e Informes no la presenta como implementada ni absorbe su esfuerzo dentro de las estimaciones propuestas.

Para esta entrega se propone un módulo de consulta con cinco vistas: seguimiento de pedidos, stock crítico, presupuestos por período, productos solicitados y movimientos de stock de productos. Una sexta historia contempla la exportación de sus resultados a PDF. El alcance se documenta como trabajo planificado, sujeto a validación antes de comenzar su implementación.

**Alcance y reglas comunes**

1. El módulo se ubicará en una sección denominada «Informes». Sus operaciones serán de consulta y exportación; generar un listado o un informe no modificará pedidos, existencias, precios ni estados.
2. Se entenderá por listado una consulta de registros individuales con filtros y ordenamiento. Los informes resumirán datos mediante agrupaciones, cantidades e importes. El comprobante de una orden seguirá disponible en Pedidos como una función independiente.
3. Administradores y operadores podrán consultar seguimiento de pedidos, stock crítico y movimientos de productos. Los informes de presupuestos y de importes por producto se reservarán al administrador. Los mismos permisos se aplicarán a las descargas PDF y se verificarán en el servidor.
4. Las consultas por período tendrán fechas Desde y Hasta obligatorias, inicialmente el primer día del mes en curso y el día actual. Ambos extremos serán inclusivos. Se utilizará la fecha de registro del pedido, salvo que el listado permita elegir expresamente fecha de entrega. En movimientos se utilizará la fecha del movimiento. La consulta de stock crítico representará existencias actuales y no llevará un filtro histórico de fechas.
5. Las fechas y horas se interpretarán de forma consistente con la operación del taller en Argentina. Un rango inválido o con Desde posterior a Hasta se informará antes de consultar. El servidor también validará los filtros, los identificadores y los valores permitidos.
6. Los filtros se aplicarán mediante «Consultar». «Limpiar filtros» restaurará sus valores iniciales. Cambiar un campo sin consultar no cambiará el resultado aplicado; el PDF corresponderá a los filtros de la última consulta exitosa, que se mostrarán junto a sus resultados.
7. Los listados se paginarán de a 10 registros en pantalla, con orden estable. Las cantidades e importes de resumen se calcularán sobre todos los resultados filtrados. Cambiar de página no cambiará esos totales. La exportación incluirá todo el resultado filtrado, conservando su orden.
8. Los importes serán presupuestos expresados en pesos argentinos, basados en los valores guardados en pedidos y sus renglones. No representarán facturación, cobros ni rentabilidad. Los estados y datos descriptivos serán los vigentes al consultar; elegir un período pasado no reconstruirá el estado histórico de cada pedido a esa fecha.
9. No se sumarán cantidades de productos o insumos con unidades de medida distintas. Los resúmenes de inventario mostrarán cantidades de registros y los valores por ítem; los importes monetarios sí podrán consolidarse según las reglas de cada informe.
10. Las vistas distinguirán carga, resultado vacío y error; permitirán volver a intentar una consulta fallida y no presentarán resultados anteriores como si correspondieran a una consulta fallida. Se indicarán los filtros aplicados y la fecha y hora de generación.
11. El stock y sus movimientos corresponden a saldos registrados por el sistema. Mientras siga pendiente la corrección de recuperabilidad, un movimiento de reintegro histórico no prueba que todas sus unidades hayan quedado físicamente disponibles. Los informes no corrigen esa limitación ni reconstruyen decisiones que no fueron registradas.

**Límites de alcance**

- No incluye terminar los ABM de Clientes o Diseños ni el perfil personal.
- No incorpora facturación, pagos, costos de producción, márgenes ni integración con servicios externos.
- No implementa HU15 ni crea un historial de movimientos de insumos inexistente.
- No exige nuevas tablas de negocio: parte de los datos disponibles. Los ajustes técnicos de índices se evaluarán durante el desarrollo si son necesarios.
- Propone PDF como único formato de exportación inicial. Excel, CSV, envíos por correo y gráficos adicionales quedan fuera de esta propuesta.

**FIN TEXTO PARA EL DOCUMENTO**

### D03 - Sprint Backlog

**Ubicación:** después del alcance. Convertir la tabla de este bloque en una tabla real de cinco columnas. Copiar el estilo de la tabla del Sprint 4. Mantener las seis filas de HU y el total; no reemplazar la tabla por una lista o un resumen. Los valores corresponden a planificación propuesta.

**INICIO TEXTO PARA EL DOCUMENTO - backlog**

**Sprint Backlog**

Este Backlog contiene las Historias de Usuario propuestas para el Sprint 5 - Listados e Informes. Se enfoca en consultar y consolidar la información existente del taller, con criterios de filtrado, reglas de cálculo y permisos definidos. Las historias continúan la numeración del Sprint 4, desde HU25 hasta HU30. Sus estimaciones corresponden al esfuerzo técnico previsto, no a horas ya trabajadas.

| Nro. | Historia de Usuario | Prioridad | Estimación | Dependencias |
| :--- | :--- | :--- | :--- | :--- |
| HU25 | **Listado de seguimiento de pedidos:** Como operador/administrador, quiero consultar pedidos por cliente, estado, fecha y situación de entrega, con un resumen del resultado, para organizar el trabajo y detectar atrasos o retiros pendientes. | Alta | 5 h | HU19 y HU22, con implementación existente. |
| HU26 | **Listado consolidado de stock crítico:** Como operador/administrador, quiero consultar productos e insumos activos cuyo stock sea menor o igual al mínimo, para identificar agotados, faltantes y necesidades de reposición. | Alta | 4 h | Catálogos de Insumos y Productos; criterio de stock crítico existente. |
| HU27 | **Informe de presupuestos por período:** Como administrador, quiero consultar la cantidad y los importes presupuestados de pedidos registrados en un período, agrupados por estado, para evaluar la actividad comercial del taller. | Alta | 5 h | HU20 y HU24, con implementación existente. |
| HU28 | **Informe de productos solicitados:** Como administrador, quiero conocer qué productos fueron solicitados en los pedidos de un período y sus importes históricos, para analizar la demanda registrada y planificar el catálogo. | Media | 5 h | HU20 y `order_products`, con implementación existente. |
| HU29 | **Listado global de movimientos de stock de productos:** Como operador/administrador, quiero consultar movimientos por período, producto, tipo y usuario, para rastrear cargas, ajustes, consumos y reintegros. | Media | 5 h | `product_stock_movements` y su registro, con implementación existente. |
| HU30 | **Exportación de listados e informes a PDF:** Como usuario autorizado, quiero descargar el resultado completo de una consulta con sus filtros y resúmenes, para compartir o archivar la información del taller. | Alta | 8 h | HU25 a HU29 para la cobertura completa; PDFKit ya utilizado en HU21. |
| **Total** | **6 historias propuestas** | | **32 h** | |

**FIN TEXTO PARA EL DOCUMENTO**

### D04 - Historias de Usuario de Listados e Informes

**Ubicación:** inmediatamente después del backlog. El título del apartado debe tomar el formato de «Historias de Usuario de Pedidos».

**Formato requerido:** seis historias en una lista automática del 1 al 6. Cada historia debe seguir el patrón de HU19 a HU24: narración, Criterios de Aceptación, Prototipo de Interfaz/Mockup y Subtareas Técnicas con total. Los criterios y subtareas se convierten en viñetas subordinadas; no deben alterar la numeración de las seis historias. No agregar un segundo título con el código de la HU encima de su narración ni crear seis estilos de título adicionales.

**Figuras:** conservar los seis mockups completos y sus pies. Los ejemplos llevan numeración por sprint S5-1 a S5-6; mantenerla si el documento no tiene otra secuencia. Si utiliza numeración general de figuras, adaptarla sin perder la asociación con cada HU. Los botones de descarga de las cinco primeras vistas se planifican mediante HU30; no duplicar sus horas.

**INICIO TEXTO PARA EL DOCUMENTO - historias completas**

**Historias de Usuario de Listados e Informes**

Las historias siguientes son propuestas para el Sprint 5. Sus prototipos contienen datos ilustrativos y no representan capturas de funciones implementadas.

1. **HU25: Como operador/administrador, quiero consultar pedidos por cliente, estado, fecha y situación de entrega, con un resumen del resultado, para organizar el trabajo y detectar atrasos o retiros pendientes.**

**Criterios de Aceptación:**

- **Dado** un usuario administrador u operador autenticado, **cuando** ingresa a Informes y elige «Seguimiento de pedidos», **entonces** puede consultar por cliente, estado, tipo de fecha (registro o entrega), rango Desde/Hasta y situación de entrega.
- **Dado** que se aplica una consulta válida, **cuando** se muestran sus resultados, **entonces** cada pedido presenta N.º de Orden, cliente, fecha de registro, fecha de entrega, estado y situación de entrega, ordenado por fecha de entrega ascendente y por identificador de orden ascendente en los empates, con 10 registros por página.
- **Dado** que el usuario selecciona «Atrasados», **cuando** consulta, **entonces** obtiene únicamente pedidos Pendiente, En Diseño o En Producción con fecha de entrega anterior al día actual. Un pedido Completado se identifica como listo para entregar y, si su fecha pasó, como retiro vencido; no se cuenta como atraso de producción.
- **Dado** que el usuario selecciona una situación, **cuando** consulta, **entonces** «Vencen hoy» incluye Pendiente, En Diseño, En Producción y Completado con entrega en el día actual; «Listos para entregar» incluye Completado; «Todos» no restringe por situación e incluye Entregado y Cancelado si los demás filtros lo permiten. Los filtros seleccionados se combinan.
- **Dado** un resultado filtrado, **cuando** se muestra el resumen, **entonces** se indican la cantidad total de pedidos y las cantidades de atrasados, vencimientos de hoy y listos para entregar de ese mismo resultado, sin depender de la página visible. Esas categorías pueden superponerse y no se presentan como sumandos de un total.
- **Dado** un rango inválido, **cuando** el usuario intenta consultar, **entonces** se muestra un mensaje junto a las fechas y no se ejecuta la consulta. **Dado** un rango válido sin coincidencias, **cuando** finaliza la consulta, **entonces** se muestra «Sin pedidos para los filtros seleccionados» y un resumen con ceros.
- **Dado** un pedido del listado, **cuando** el usuario selecciona «Ver ficha», **entonces** accede a su detalle de solo lectura. La vista de informes no ofrece alta, edición ni cambios de estado.

**Prototipo de Interfaz/Mockup:**

```text
INFORMES > SEGUIMIENTO DE PEDIDOS
Cliente [Todos v]             Estado [Todos v]
Fecha [Entrega v]             Situación [Atrasados v]
Desde [01/09/2026]            Hasta [30/09/2026]
[Consultar] [Limpiar filtros] [Descargar PDF]

Aplicado: entrega 01/09 al 30/09; atrasados; todos los clientes.
Generado: 15/09/2026 10:30
Pedidos: 2 | Atrasados: 2 | Vencen hoy: 0 | Listos: 0

Orden     Cliente            Entrega      Estado
ORD-00103 GraficArte S.R.L.   08/09/2026   En Diseño
          Registro: 04/09/2026 | Atrasado 7 días  [Ver ficha]
ORD-00104 Estudio Creativo    10/09/2026   Pendiente
          Registro: 05/09/2026 | Atrasado 5 días  [Ver ficha]

Mostrando 2 de 2 pedidos                       Página [1]
```

*Figura S5-1. Propuesta de listado de seguimiento de pedidos. Datos ilustrativos.*

**Subtareas Técnicas (Estimación Total: 5 h):**

- Preparar la ruta protegida `/informes`, su acceso en el menú y la estructura compartida de filtros/resultados. Esta base se cuenta una sola vez, en HU25 (1 h).
- Implementar la consulta de seguimiento y el resumen con los mismos filtros, reutilizando las reglas existentes de estados y atrasos (1,5 h).
- Implementar la vista, paginación, filtros aplicados y acceso a la ficha de solo lectura (1,5 h).
- Verificar combinaciones de filtros, límites de fechas, resumen con más de una página, vacío y acceso de ambos roles (1 h).

2. **HU26: Como operador/administrador, quiero consultar productos e insumos activos cuyo stock sea menor o igual al mínimo, para identificar agotados, faltantes y necesidades de reposición.**

**Criterios de Aceptación:**

- **Dado** un administrador u operador autenticado, **cuando** elige «Stock crítico» y consulta, **entonces** obtiene productos e insumos activos con `stock actual <= stock mínimo`, pudiendo filtrar por tipo (Todos, Productos o Insumos) y por nombre.
- **Dado** un ítem inactivo, **cuando** se genera el listado, **entonces** ese ítem no se incluye aunque tenga stock igual o inferior al mínimo.
- **Dado** un resultado, **cuando** se muestra cada ítem, **entonces** se informa tipo, nombre, unidad, stock actual, stock mínimo y diferencia hasta el mínimo, calculada como `máximo(stock mínimo - stock actual, 0)`. Un ítem igual al mínimo se incluye aunque esa diferencia sea cero.
- **Dado** un producto con stock negativo, **cuando** aparece en el listado, **entonces** se conserva su valor y se identifica como «Faltante»; si el stock es cero se identifica como «Agotado»; si es positivo y no supera el mínimo se identifica como «Crítico». La diferencia hasta el mínimo no se presenta como una orden de compra ni garantiza dejar de estar en situación crítica.
- **Dado** un resultado filtrado, **cuando** se muestra su resumen, **entonces** se indica la cantidad de productos y de insumos críticos. No se suman stocks ni diferencias de distintos ítems o unidades de medida.
- **Dado** que hay varios resultados, **cuando** se ordenan y paginan, **entonces** aparecen primero los faltantes, luego los agotados y luego los demás críticos; dentro de cada grupo, por tipo, nombre e identificador. Se muestran 10 registros por página.
- **Dado** que no existen coincidencias, **cuando** termina la consulta, **entonces** se muestra «No hay ítems en stock crítico para los filtros seleccionados» y contadores en cero. La vista no permite modificar el inventario.

**Prototipo de Interfaz/Mockup:**

```text
INFORMES > STOCK CRÍTICO
Tipo [Todos v]               Nombre [________________]
[Consultar] [Limpiar filtros] [Descargar PDF]
Existencias actuales. Generado: 15/09/2026 10:30
Productos críticos: 1 | Insumos críticos: 2

Tipo     Nombre             Actual  Mínimo  Diferencia
Producto Cuadernos A5       -2 un.   2 un.   4 un.
         Faltante
Insumo   Papel ilustración   0 hojas 50 hojas 50 hojas
         Agotado
Insumo   Tinta magenta      50 ml    50 ml   0 ml
         Crítico: stock igual al mínimo

Mostrando 3 de 3 ítems                         Página [1]
```

*Figura S5-2. Propuesta de listado de stock crítico con unidades por ítem. Datos ilustrativos.*

**Subtareas Técnicas (Estimación Total: 4 h):**

- Implementar la consulta consolidada de productos e insumos activos, con filtros y clasificación de criticidad (1,5 h).
- Construir la vista con unidades, diferencia hasta el mínimo, contadores y paginación (1,5 h).
- Verificar valores negativos, cero, igualdad con el mínimo, exclusión de inactivos, filtros y ambos roles (1 h).

3. **HU27: Como administrador, quiero consultar la cantidad y los importes presupuestados de pedidos registrados en un período, agrupados por estado, para evaluar la actividad comercial del taller.**

**Criterios de Aceptación:**

- **Dado** un administrador autenticado, **cuando** elige «Presupuestos por período», define Desde/Hasta y consulta, **entonces** se consideran los pedidos cuya fecha de registro pertenece al período inclusivo y se agrupan por su estado actual.
- **Dado** un período con pedidos, **cuando** se genera el informe, **entonces** se muestra una fila por cada estado: Pendiente, En Diseño, En Producción, Completado, Entregado y Cancelado, con cantidad de pedidos e importe presupuestado. Los estados sin pedidos muestran cero.
- **Dado** que existen pedidos cancelados, **cuando** se calculan los indicadores principales, **entonces** se excluyen de la cantidad e importe de pedidos no cancelados y se muestran aparte, con su cantidad e importe cancelado.
- **Dado** que existe al menos un pedido no cancelado, **cuando** se calcula el presupuesto promedio, **entonces** se divide la suma de `orders.total_budgeted` de esos pedidos por su cantidad. Si no hay ninguno, el promedio es cero. Cada pedido se contabiliza una sola vez aunque tenga varios renglones o cambios de estado.
- **Dado** que se modificaron precios del catálogo después del registro de pedidos, **cuando** se genera el informe, **entonces** sus importes se obtienen de los totales guardados en las órdenes, sin recalcularlos con precios actuales. Los valores se identifican como presupuestos, sin presentarlos como facturación o cobros.
- **Dado** un operador autenticado, **cuando** intenta acceder al informe o a su descarga mediante una solicitud directa, **entonces** el servidor deniega el acceso con 403 y la interfaz no ofrece esa vista.
- **Dado** un período válido sin pedidos, **cuando** termina la consulta, **entonces** se muestran las filas e indicadores en cero y el mensaje «No hay pedidos registrados en el período seleccionado». Si las fechas son inválidas, se informa el error y no se genera el informe.

**Prototipo de Interfaz/Mockup:**

```text
INFORMES > PRESUPUESTOS POR PERÍODO          Solo Admin
Fecha utilizada: registro del pedido
Desde [01/09/2026]            Hasta [30/09/2026]
[Consultar] [Limpiar filtros] [Descargar PDF]

No cancelados: 3 | Importe: $ 174.800,00
Promedio: $ 58.266,67
Cancelados: 1 | Importe cancelado: $ 18.000,00

Estado          Pedidos       Importe presupuestado
Pendiente             1                $ 48.500,00
En Diseño             1                $ 32.100,00
En Producción         1                $ 94.200,00
Completado            0                     $ 0,00
Entregado             0                     $ 0,00
Cancelado             1                $ 18.000,00

Estados actuales al consultar. No representa facturación.
Generado: 15/10/2026 10:30
```

*Figura S5-3. Propuesta de informe de presupuestos, con cancelados separados. Datos ilustrativos.*

**Subtareas Técnicas (Estimación Total: 5 h):**

- Implementar consulta agregada por estado y los indicadores de pedidos no cancelados/cancelados con reglas monetarias consistentes (2 h).
- Aplicar autorización de administrador y validación del período en la API (0,5 h).
- Implementar filtros, indicadores, tabla de estados y aclaraciones del informe en la interfaz (1,5 h).
- Verificar cálculos con varias líneas por pedido, cancelados, período vacío y denegación al operador (1 h).

4. **HU28: Como administrador, quiero conocer qué productos fueron solicitados en los pedidos de un período y sus importes históricos, para analizar la demanda registrada y planificar el catálogo.**

**Criterios de Aceptación:**

- **Dado** un administrador autenticado, **cuando** elige «Productos solicitados» y consulta un período, **entonces** el informe considera renglones de pedidos registrados en ese período cuyo estado actual sea distinto de Cancelado, con filtro opcional por producto.
- **Dado** un conjunto de renglones, **cuando** se agrupan, **entonces** se obtiene una fila por producto con su nombre y unidad, cantidad solicitada total, cantidad de pedidos distintos que lo contienen e importe presupuestado acumulado.
- **Dado** que existen renglones con precios históricos diferentes para un mismo producto, **cuando** se calcula su importe, **entonces** se suman los valores `order_products.subtotal` guardados. No se multiplica la cantidad total por el precio vigente del catálogo.
- **Dado** un producto hoy inactivo con pedidos no cancelados del período, **cuando** se genera el informe, **entonces** sus renglones se conservan en el resultado. La baja del catálogo no elimina su participación histórica.
- **Dado** que el usuario elige ordenar por cantidad solicitada o por importe presupuestado, **cuando** consulta, **entonces** se aplica ese orden descendente, con nombre e identificador como desempate y 10 productos por página. Por defecto se ordena por importe. Si compara cantidades de unidades diferentes, la interfaz aclara que no son directamente equivalentes.
- **Dado** un resultado filtrado, **cuando** se presenta el resumen, **entonces** se muestra el número de productos distintos y el importe presupuestado acumulado de todas sus filas. No se suma una cantidad general que mezcle packs, unidades u otras medidas. Se aclara que el resultado representa productos solicitados, no ventas cobradas ni consumo físico de stock.
- **Dado** un operador, **cuando** solicita el informe o su PDF, **entonces** se deniega el acceso. **Dado** un administrador con filtros válidos sin coincidencias, **cuando** termina la consulta, **entonces** se muestra «Sin productos solicitados para los filtros seleccionados», con resumen en cero.

**Prototipo de Interfaz/Mockup:**

```text
INFORMES > PRODUCTOS SOLICITADOS            Solo Admin
Desde [01/09/2026]            Hasta [30/09/2026]
Producto [Todos v]           Orden [Importe mayor v]
[Consultar] [Limpiar filtros] [Descargar PDF]

Producto          Cantidad / unidad   Pedidos    Importe
Banner Roll-Up              2 unid.         1  $ 70.000,00
Folletos A5                 2 pack          1  $ 48.000,00
Tarjetas x 1000             1 pack          1  $ 18.500,00

Productos distintos: 3 | Importe acumulado: $ 136.500,00
Mostrando 3 de 3 productos                     Página [1]
Excluye pedidos actualmente cancelados.
Importes históricos; cantidades con su unidad de medida.
Generado: 15/10/2026 10:30
```

*Figura S5-4. Propuesta de informe de productos solicitados. Datos ilustrativos.*

**Subtareas Técnicas (Estimación Total: 5 h):**

- Implementar agregación de renglones por producto, conteo de pedidos distintos, filtros y ordenamientos permitidos (2 h).
- Aplicar autorización de administrador y conservar productos inactivos con registros en el período (0,5 h).
- Implementar tabla, filtros, resumen, ordenamiento y paginación (1,5 h).
- Verificar precios históricos diferentes, cancelados, productos inactivos, unidades y acceso por rol (1 h).

5. **HU29: Como operador/administrador, quiero consultar movimientos por período, producto, tipo y usuario, para rastrear cargas, ajustes, consumos y reintegros.**

**Criterios de Aceptación:**

- **Dado** un administrador u operador autenticado, **cuando** elige «Movimientos de stock» y consulta, **entonces** puede filtrar por período de registro del movimiento, producto, tipo (Todos, Stock inicial, Carga, Ajuste, Consumo o Reintegro) y usuario responsable.
- **Dado** un resultado, **cuando** se muestran los movimientos, **entonces** cada registro informa fecha y hora, producto y unidad, tipo, cantidad con signo, stock anterior, stock resultante, usuario, orden relacionada y motivo, con 10 registros por página y orden de fecha/hora descendente e identificador descendente.
- **Dado** un consumo o un reintegro asociado a un pedido, **cuando** se consulta, **entonces** se muestra el número de orden relacionado. Si no hay orden se indica «Sin orden asociada»; si no hay usuario se indica «Sistema / sin usuario registrado» y si no hay motivo, «Sin motivo informado».
- **Dado** un ajuste por conteo físico que no produjo diferencias, **cuando** se obtiene el listado, **entonces** se conserva el movimiento de cantidad cero y se muestran iguales el stock anterior y el resultante.
- **Dado** un producto actualmente inactivo, **cuando** tiene movimientos que cumplen los filtros, **entonces** esos registros se conservan y el producto se puede seleccionar para consultarlos.
- **Dado** un resultado filtrado, **cuando** se muestra el resumen, **entonces** se indica la cantidad de movimientos y la cantidad de productos distintos. Solo si se filtró un único producto se informa además la variación neta del período como suma de cantidades con signo, sin presentarla como stock actual.
- **Dado** que el usuario consulta esta vista, **cuando** obtiene los resultados, **entonces** no puede alterar ni eliminar movimientos. Se aclara que la cobertura corresponde a registros de productos existentes desde que se incorporó la auditoría; no incluye movimientos de insumos ni reconstruye operaciones anteriores no registradas.
- **Dado** un período válido sin movimientos, **cuando** termina la consulta, **entonces** se muestra «No hay movimientos para los filtros seleccionados» y un resumen en cero. Si ocurre un error, se informa y se permite reintentar.

**Prototipo de Interfaz/Mockup:**

```text
INFORMES > MOVIMIENTOS DE STOCK DE PRODUCTOS
Desde [01/09/2026]            Hasta [30/09/2026]
Producto [Cuadernos A5 v]     Tipo [Todos v]
Usuario [Todos v]
[Consultar] [Limpiar filtros] [Descargar PDF]

Fecha/hora       Tipo       Cant.  Anterior  Resultante
15/09 11:20      Reintegro   +6       1          7
  Usuario: operador | Orden: ORD-00105
  Motivo: cancelación solicitada por el cliente
15/09 10:30      Consumo     -6       7          1
  Usuario: operador | Orden: ORD-00105
  Motivo: pase a producción
15/09 09:00      Carga       +3       4          7
  Usuario: admin | Sin orden asociada
  Motivo: remito de reposición

Unidad: unid. | Movimientos: 3 | Variación neta: +3 unid.
Productos distintos: 1 | Mostrando 3 de 3     Página [1]
Generado: 01/10/2026 10:30
```

*Figura S5-5. Propuesta de listado global de movimientos de productos. Datos ilustrativos.*

**Subtareas Técnicas (Estimación Total: 5 h):**

- Implementar consulta global con relaciones a producto, usuario y orden, filtros, orden estable y resumen (2 h).
- Implementar vista de solo lectura con motivos, cantidades con signo, filtros y paginación (2 h).
- Verificar filtros combinados, registros sin orden/usuario/motivo, ajuste cero, inactivos y ambos roles (1 h).

**Aclaración de alcance:** un reintegro histórico no demuestra por sí mismo que todas las unidades hayan sido físicamente recuperadas. Al corregir la política de recuperación, deberá revisarse qué detalle muestran este listado y su PDF; no se reconstruyen decisiones no registradas ni se modifica el historial desde Informes.

6. **HU30: Como usuario autorizado, quiero descargar el resultado completo de una consulta con sus filtros y resúmenes, para compartir o archivar la información del taller.**

**Criterios de Aceptación:**

- **Dado** que el usuario realizó una consulta válida con resultados, **cuando** presiona «Descargar PDF», **entonces** el servidor genera un archivo con todos los registros que cumplen los filtros aplicados, en el mismo orden de la consulta y con los indicadores calculados para el conjunto completo, aunque la pantalla muestre una sola página.
- **Dado** que la consulta no se realizó, está cargando, falló o no produjo resultados, **cuando** se presenta la vista, **entonces** el botón de descarga permanece deshabilitado. Un cambio de filtros sin consultar no cambia silenciosamente el alcance de la descarga: se utiliza la última consulta exitosa identificada en pantalla.
- **Dado** un documento generado, **cuando** se abre, **entonces** se identifican JYF Lab, nombre del listado o informe, filtros y período o aclaración de existencias actuales, fecha y hora de generación, usuario emisor, detalle, resumen y numeración de páginas. Se mantienen las unidades y aclaraciones de negocio de la vista de origen.
- **Dado** que los resultados ocupan varias páginas o tienen textos extensos, **cuando** se genera el PDF, **entonces** se repiten los encabezados de tabla, se ajusta la altura de las filas y no se superponen, recortan ni pierden datos. Los importes llevan dos decimales y las cantidades conservan su signo y unidad cuando corresponda.
- **Dado** que cambió información entre la consulta de pantalla y la descarga, **cuando** el servidor vuelve a consultar, **entonces** aplica los mismos filtros sobre los datos vigentes e informa en el PDF su propia fecha y hora de generación. La interfaz avisa que el archivo se genera con datos actualizados y puede diferir de la consulta previa; no se promete una captura inmutable de pantalla.
- **Dado** un usuario sin sesión o un operador que solicita un informe reservado al administrador, **cuando** intenta descargar mediante la API, **entonces** el servidor devuelve 401 o 403 según corresponda, sin generar ni entregar el documento. Un tipo de informe o filtros inválidos se rechazan con 400.
- **Dado** que ocurre un error durante la descarga, **cuando** se informa al usuario, **entonces** puede reintentar sin perder sus filtros aplicados y no se guarda una respuesta de error como si fuera un PDF válido. Si al regenerar ya no hay registros, se informa y no se descarga un archivo vacío.
- **Dado** un resultado exportable, **cuando** finaliza la descarga, **entonces** se propone un nombre identificable, por ejemplo `jyf-seguimiento-pedidos-2026-09-15.pdf`, y la operación no modifica registros de negocio.

**Prototipo de Interfaz/Mockup:**

```text
INFORMES > SEGUIMIENTO DE PEDIDOS
Consulta aplicada: entrega 01/09/2026 al 30/09/2026
Situación: Atrasados | Cliente: Todos | Estado: Todos
[Descargar PDF]
El archivo se genera con datos actualizados al descargar.

VISTA ESQUEMÁTICA DEL DOCUMENTO EXPORTADO
------------------------------------------------------
JYF LAB - LISTADO DE SEGUIMIENTO DE PEDIDOS
Filtros: entrega 01/09 al 30/09; atrasados
Generado: 15/09/2026 10:35 | Emitido por: operador

Orden     Cliente            Entrega      Estado
ORD-00103 GraficArte S.R.L.   08/09/2026   En Diseño
          Registro: 04/09/2026 | Atrasado 7 días
ORD-00104 Estudio Creativo    10/09/2026   Pendiente
          Registro: 05/09/2026 | Atrasado 5 días

Pedidos: 2 | Atrasados: 2 | Vencen hoy: 0 | Listos: 0
JYF Lab                                      Página 1/1
------------------------------------------------------
```

*Figura S5-6. Propuesta de exportación consolidada a PDF. Datos ilustrativos.*

**Subtareas Técnicas (Estimación Total: 8 h):**

- Preparar endpoints de descarga con validación, permisos y reutilización de las consultas de cada listado/informe (1,5 h).
- Implementar plantilla PDFKit con encabezados, filtros, usuario, pie, paginado y tratamiento de filas extensas (2,5 h).
- Adaptar columnas, resúmenes y aclaraciones para las cinco vistas (1,5 h).
- Integrar descarga, estado de generación y manejo de respuestas de error en frontend (1 h).
- Verificar cobertura completa de resultados, PDF de varias páginas, nombres extensos, unidades, importes y permisos (1,5 h).

**FIN TEXTO PARA EL DOCUMENTO**

### D05 - Criterios de diseño

**Ubicación:** después de HU30. Usar el formato de un apartado del sprint, seguido de párrafos de cuerpo.

**INICIO TEXTO PARA EL DOCUMENTO - diseño**

**Criterios de diseño de las interfaces**

Las vistas compartirán navegación, filtros, botones, mensajes y formato de datos con el resto de JYF Lab. El resultado mostrará primero los filtros aplicados y los indicadores; luego, el detalle. La información de estado se expresará mediante texto además de color, para no depender exclusivamente de señales visuales.

Los controles tendrán etiquetas visibles y navegación por teclado, con foco reconocible. Se diferenciarán los estados de carga, vacío, error y generación de archivos. El módulo se revisará en escritorio y en las dos orientaciones de la tablet de referencia, evitando desbordes de página y manteniendo accesibles los botones principales.

Los prototipos de esta entrega son representaciones de baja fidelidad. Las pruebas futuras verificarán que un usuario pueda aplicar filtros, interpretar el resultado y descargarlo sin confundir datos presupuestados con facturación ni resultados actuales con una reconstrucción histórica.

**FIN TEXTO PARA EL DOCUMENTO**

### D06 - Estimación, prioridades y dependencias

**Ubicación:** después de los criterios de diseño. Conservar cifras y advertencias de capacidad. La tabla resumen debe seguir el estilo de tablas existente, con sus cuatro columnas.

**INICIO TEXTO PARA EL DOCUMENTO - estimaciones**

**Estimación, prioridades y dependencias**

Se utiliza estimación en horas a partir de la descomposición de cada historia en consulta de datos, controles de acceso, interfaz y verificación. Las subtareas suman 32 horas de esfuerzo técnico. Son valores iniciales que deberán revisarse según la capacidad disponible, sin tratarlos como horas reales consumidas ni como una fecha de entrega comprometida.

Se priorizan el seguimiento de pedidos y el stock crítico por su utilidad diaria, y el informe de presupuestos por su aporte a la evaluación de actividad. Los productos solicitados y el listado global de movimientos tienen prioridad media. La exportación tiene prioridad alta, pero depende de que estén definidas las consultas que exportará.

El orden sugerido es establecer la base de Informes con HU25, incorporar HU26 y HU27, continuar con HU28 y HU29 y completar la cobertura de exportación de HU30. La plantilla PDF podrá comenzar sobre la primera consulta terminada, sin esperar a que estén implementadas todas las vistas.

| Historia | Desarrollo de consulta, acceso e interfaz | Verificación incluida | Total |
| :--- | ---: | ---: | ---: |
| HU25 | 4 h | 1 h | 5 h |
| HU26 | 3 h | 1 h | 4 h |
| HU27 | 4 h | 1 h | 5 h |
| HU28 | 4 h | 1 h | 5 h |
| HU29 | 4 h | 1 h | 5 h |
| HU30 | 6,5 h | 1,5 h | 8 h |
| **Total** | **25,5 h** | **6,5 h** | **32 h** |

**Capacidad y riesgos de la planificación**

- La capacidad disponible y la duración efectiva del sprint deben confirmarse antes de comprometer el alcance. Las 32 h representan esfuerzo estimado y no equivalen por sí mismas a una semana de trabajo ni a una fecha de entrega.
- La estimación no incluye la edición y exportación del informe académico ni una reserva separada para imprevistos.
- La corrección de recuperabilidad identificada en el Sprint 4 requiere una descomposición y estimación independientes que incluyan cancelación, retroceso, reactivación, faltantes y verificación de efectos sobre el inventario. Su incorporación al Sprint 5 implicaría actualizar el backlog y su total de horas.
- La principal incertidumbre técnica corresponde a los PDF de varias páginas, los textos extensos y la coherencia con las cinco consultas. Los cambios en esa cobertura requerirán revisar la estimación de HU30.
- Si la capacidad no permite abordar todas las historias, se revisará primero la inclusión de HU28 y HU29, de prioridad media. Cualquier postergación deberá reflejarse también en las dependencias y en la cobertura de exportación de HU30.
- El detalle, el resumen y la exportación de cada consulta deben compartir filtros y reglas de inclusión para evitar discrepancias entre los resultados presentados.

**FIN TEXTO PARA EL DOCUMENTO**

### D07 - Cierre del Sprint 5 documental

No insertar retrospectiva final, video, resultados de pruebas o declaraciones de implementación del Sprint 5. La entrega actual es planificación. No agregar referencias a Codex, Claude, Gemini, rutas locales del repositorio ni instrucciones de este archivo al contenido académico. Conservar los nombres de tablas o campos técnicos incluidos expresamente en los textos y subtareas.

---

## PASO 3 - Verificar formato y devolver el resultado de la edición

Este paso es exclusivamente una instrucción para Gemini; su lista de control no se inserta en el informe.

1. Confirmá que el documento mantiene portada, encabezados, pies, numeración de página y enlace del video del Sprint 4.
2. Verificá las correcciones de HU22, HU23 y HU24 en todos los destinos indicados. Motivo opcional; consumo de insumos pendiente; avance normal sin reintegro; recuperación según producto aún pendiente de implementación. No describas esa corrección como terminada.
3. Confirmá que las secciones nuevas siguen los estilos observados. No hagas una normalización global de fuentes, colores o espaciados.
4. Verificá seis historias nuevas, cada una con sus criterios completos, un mockup y sus subtareas. HU25: 5 h; HU26: 4 h; HU27: 5 h; HU28: 5 h; HU29: 5 h; HU30: 8 h. Total: 32 h. La corrección funcional de stock se estima por separado.
5. Revisá que cada prototipo entre en el ancho útil, conserve sus columnas y tenga pie. Quitá cualquier etiqueta `None` o `text` que haya quedado como nombre de lenguaje. No conviertas el código de una HU en un número de lista distinto.
6. Actualizá el índice automático si la herramienta lo permite, incorporando las nuevas reglas y el plan de verificación dentro de Sprint 4 y los apartados de Sprint 5. No escribas números de página manuales. Si no podés actualizarlo, señalá que Facundo debe hacerlo desde el índice antes de exportar.
7. Revisá títulos aislados, filas cortadas, saltos de página innecesarios y contenido fuera del margen. Si no tenés acceso a la vista paginada, indicá esa limitación; no afirmes haber revisado un PDF que no generaste.
8. Comprobá que ninguna instrucción, delimitador INICIO/FIN, identificador C/D o nota dirigida a Gemini quedó dentro del texto académico. Los rótulos de corrección pendiente y planificación propuesta sí deben conservarse.
9. Al terminar, respondé en la conversación con una lista breve de los cambios efectivamente aplicados y las operaciones que hayan quedado pendientes. No agregues ese reporte de edición al informe. No afirmes haber descargado o exportado el archivo si no lo hiciste.

**Trabajo manual final de Facundo:** revisar el documento completo en vista de impresión, actualizar el índice si sigue pendiente y exportar el PDF con el nombre utilizado para la entrega. La edición se considera verificada visualmente después de revisar ese PDF.
