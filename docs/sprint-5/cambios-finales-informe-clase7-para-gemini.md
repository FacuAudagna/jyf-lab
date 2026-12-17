# Correcciones anteriores al Sprint 5 — instrucciones para Gemini en Google Docs

## Documento y objetivo

Documento revisado: `GrupoFacundoAudagna_Clase7.pdf`, versión de **34 páginas**. Las páginas indicadas corresponden a esa exportación, antes de aplicar estos cambios. Identificar también los títulos y las frases de referencia: la paginación cambiará al editar.

Objetivo: corregir exclusivamente el contenido **anterior al título «Sprint 5 – Listados e Informes»**: las HU del Sprint 4, las reglas de stock, sus verificaciones y la referencia al video anterior. Actualizar ese contenido al comportamiento **ya implementado y verificado**, incluidas las correcciones C1 a C5, conservando el informe acumulativo y su formato.

**Límite de la edición:** no modificar el Sprint 5, sus HU, backlog, criterios, mockups, numeración, estimaciones ni presentación. No agregar su carátula ni su cierre de implementación en esta intervención. La sección comienza en la página 25 de la exportación revisada; el texto del título es la referencia principal si cambia la paginación.

Esta guía reemplaza la versión anterior de este mismo archivo y actualiza únicamente las correcciones de actividades previas. No aplicar en esta intervención instrucciones de otras guías que pidan editar el Sprint 5. En las reglas de stock anteriores a esa sección, no volver a dejar la recuperación parcial, la reactivación ni el bloqueo de entrega como desarrollos pendientes.

## Instrucciones de edición y conservación del formato

- Trabajar sobre el documento abierto; no reconstruirlo desde cero.
- Conservar portada general, encabezados, pies, tipografía, estilos de títulos, colores de tablas, sangrías y estructura de las HU.
- Mantener las actividades de los sprints anteriores. Sus balances históricos siguen describiendo aquel momento; no convertir retrospectivamente una tarea postergada en una tarea terminada en el Sprint 3.
- Para las reglas de Pedidos anteriores al Sprint 5 que hoy dicen «implementación actual», actualizar al funcionamiento final. Identificar los cambios como correcciones posteriores a la entrega original del Sprint 4, sin alterar su balance histórico ni atribuirlos al Sprint 3.
- Copiar como contenido del informe únicamente los bloques delimitados **INICIO DEL TEXTO / FIN DEL TEXTO**, y las tablas que se indique insertar. Las instrucciones de ubicación y edición no forman parte del informe.
- Mantener los criterios en formato **Dado / cuando / entonces**, con el mismo estilo existente. Las tablas deben ser tablas nativas de Google Docs y las listas deben usar su numeración automática.
- No inventar capturas, pruebas en dispositivos físicos, horas reales trabajadas, conciliaciones ni enlaces de demostración nuevos.
- Al terminar, actualizar el índice automático y revisar una nueva exportación a PDF. Pueden cambiar los números de página por la extensión de las correcciones; eso no autoriza a editar el contenido del Sprint 5.

## Mapa de cambios

| Ubicación actual | Ajuste |
| :--- | :--- |
| Páginas 16–18, HU22 y HU23 | Actualizar retrocesos y reactivación; agregar bloqueo de entrega por faltante del pedido. |
| Páginas 19–22, HU24 | Retirar diagnóstico de corrección pendiente y reintegro automático total; actualizar criterios y mockup. |
| Páginas 22–23, reglas del stock | Reemplazar por las reglas finales de disponibilidad, distribución, cobertura y entrega. |
| Páginas 23–24, plan de verificación | Reemplazar los estados pendientes por resultados comprobados; distinguir pendientes físicos reales. |
| Antes del título del Sprint 5 | Agregar una breve aclaración sobre las órdenes reales pendientes de conciliación y revisar/restaurar el enlace al video anterior. |
| Mockups anteriores al Sprint 5 | Corregir etiquetas de lenguaje, cortes de página y acciones incoherentes con sus criterios. |

## 1. Actualizar HU22 y HU23

### 1.1. HU22: retroceso y reactivación — página 16

Reemplazar el criterio que empieza «Dado un pedido para el que se permite un retroceso» por:

**INICIO DEL TEXTO**

Dado un pedido para el que se permite un retroceso, cuando el usuario confirma el destino, entonces el sistema registra el estado y su historial. Los retrocesos entre En Producción, Completado y Entregado conservan la afectación existente y no generan otro descuento ni un reintegro. Al salir de ese conjunto hacia Pendiente o En Diseño, se confirma por renglón la distribución de las unidades respaldadas entre devolución al stock, conservación para la misma orden y unidades no utilizables. Solo las devueltas se reintegran como unidades disponibles; los faltantes pendientes se liberan mediante un movimiento separado.

**FIN DEL TEXTO**

Reemplazar el criterio de reactivación que termina «vuelve a descontar el stock aplicando las reglas de HU23» por:

**INICIO DEL TEXTO**

Dado un pedido cancelado, cuando el usuario elige «Reactivar orden en», entonces solo puede seleccionar los destinos permitidos por su historial. Si existen unidades conservadas, debe confirmar por renglón cuáles siguen siendo útiles para esa orden y cuáles se devuelven o descartan. Al reactivar en En Producción o Completado, las unidades útiles conservadas se reutilizan sin otro descuento; únicamente la demanda restante vuelve a afectar el stock, aplicando las advertencias de HU23.

Dado que una orden tuvo unidades entregadas al cliente dentro de su ciclo vigente, cuando posteriormente se retrocede o cancela y se pretende devolverlas al stock o conservarlas en el taller, entonces se exige confirmar que regresaron físicamente al taller. Retroceder primero a Completado o En Producción no elimina este requisito. Si se declaran no utilizables, no se exige declarar una devolución. Un nuevo ciclo reactivado que todavía no fue entregado no hereda la entrega del ciclo anterior.

**FIN DEL TEXTO**

En el mockup de las páginas 16–17, el estado actual es En Diseño: el selector «Volver orden a» debe mostrar **Pendiente**, no En Diseño. Mantener el avance hacia En Producción.

### 1.2. HU23: faltante por pedido y entrega — páginas 17–18

Conservar los criterios de advertencia y «Avanzar igual». Agregar:

**INICIO DEL TEXTO**

Dado que el usuario confirma «Avanzar igual» con disponibilidad insuficiente, cuando la orden entra en producción, entonces el sistema registra por renglón las unidades respaldadas y el faltante pendiente de esa orden. El saldo negativo expresa compromisos sin disponibilidad, no existencias físicas negativas.

Dado un pedido con faltantes pendientes, cuando el usuario intenta marcarlo Entregado, entonces el servidor rechaza la operación e informa las cantidades pendientes. La orden puede avanzar a Completado, pero solo puede entregarse cuando una carga real o un conteo de unidades libres cubra su faltante. El control se realiza por pedido y no se reemplaza por comprobar únicamente el saldo global del producto.

Dado un ingreso real o un conteo de unidades libres, cuando existen pedidos con faltantes, entonces el sistema asigna las unidades disponibles a los compromisos más antiguos con un orden estable, registra su cobertura y evita descontar nuevamente cantidades ya afectadas.

**FIN DEL TEXTO**

## 2. Actualizar HU24 y su mockup — páginas 19–22

Conservar la regla de motivo **opcional y recomendado**. Si el criterio del motivo quedó como una explicación sin estructura, expresarlo así:

**INICIO DEL TEXTO**

Dado que el motivo de cancelación está vacío o tiene menos de 10 caracteres, cuando el usuario intenta confirmar, entonces la interfaz recomienda completarlo y permite continuar. El motivo no es obligatorio; el historial conserva la observación correspondiente.

**FIN DEL TEXTO**

Reemplazar el criterio que describe el reintegro total actual, el apartado «Corrección funcional pendiente de implementación», su continuación en la página 20, la nota «La pantalla actual devuelve todos los renglones» de la página 21 y la tarea pendiente de la página 22. No conservar simultáneamente las dos versiones de la regla.

Incorporar estos criterios en HU24:

**INICIO DEL TEXTO**

Dado un pedido Pendiente o En Diseño sin afectación de productos, cuando se cancela, entonces no se genera un reintegro de stock.

Dado un pedido con productos afectados, cuando se cancela, entonces el usuario distribuye por renglón las unidades respaldadas entre devueltas al stock, conservadas para esa misma orden y no utilizables. La distribución debe estar completa y ser válida. Solo las unidades devueltas aumentan el saldo como reintegro físico; conservar o descartar no genera existencias disponibles.

Dado un pedido con faltantes pendientes, cuando se cancela, entonces el sistema libera ese compromiso por separado. La liberación puede aumentar el saldo neto, pero no representa devolución de productos físicos.

Dado que existen unidades entregadas al cliente en el ciclo vigente, cuando la cancelación pretende devolverlas o conservarlas en el taller, entonces se exige confirmar su regreso físico, aunque la orden haya retrocedido antes a otro estado. No se exige esa declaración para unidades no utilizables ni para un ciclo nuevo todavía no entregado.

Dado que se reenvía una confirmación ya aplicada, cuando coinciden su identificador, operación, usuario y contenido, entonces se conserva un único efecto. Si la confirmación corresponde a una versión desactualizada o reutiliza una clave con datos incompatibles, se rechaza sin duplicar movimientos.

**FIN DEL TEXTO**

Reemplazar el mockup que promete reintegrar automáticamente todos los productos por un esquema de distribución. Mantener el tratamiento visual de los demás mockups; este contenido es **ilustrativo**, no una captura ni una reproducción exacta de la pantalla:

```text
CONFIRMAR CANCELACIÓN — ORD-EJEMPLO
Estado: En Producción

Producto             Respaldadas  Devolver  Conservar  No utilizables
Banner Roll-Up       4 unid.      [3]       [0]        [1]

Faltante pendiente: 2 unid. Se libera como compromiso, sin devolución física.
Las unidades conservadas quedan vinculadas a esta misma orden.

[ ] Confirmo que las unidades entregadas regresaron al taller.
    Solo se exige cuando corresponde por entregas del ciclo vigente.

Motivo de cancelación (recomendado): [                           ]
[Volver atrás] [Confirmar cancelación]
```

Conservar las estimaciones históricas de HU24. Agregar una nota de cierre: «La corrección de recuperabilidad, retrocesos, reactivaciones y faltantes se implementó después de la entrega original del Sprint 4. Se documenta como corrección de esa funcionalidad; no se modifican sus estimaciones históricas ni se asignan horas ejecutadas sin un registro que las respalde».

## 3. Reemplazar las reglas del stock — páginas 22–23

Conservar el título «Reglas de negocio y alcance del stock» y sustituir el cuerpo de sus tres apartados por el siguiente texto. Aplicar a los subtítulos los estilos existentes.

**INICIO DEL TEXTO**

### Insumos y productos

El modelo diferencia materias primas (`supplies`) y productos del catálogo comercial (`products`). `order_supplies` conserva la estructura prevista para registrar cantidades y costos de materias primas por pedido; el consumo automático de insumos de HU15 continúa pendiente. `order_products` contiene los renglones comerciales con cantidades, precios y subtotales históricos. No se descuenta simultáneamente papel, tinta u otros insumos por ese mecanismo.

El stock operativo de Pedidos corresponde a productos. Su saldo representa disponibilidad neta después de los compromisos de las órdenes y no equivale a contar todos los objetos presentes en el taller. El sistema distingue por renglón las cantidades respaldadas, los faltantes pendientes y las unidades conservadas para una orden. También registra las decisiones de devolución y de unidades no utilizables. Esta distinción no constituye un módulo completo de inventario físico de materias primas ni de planificación de reposiciones.

### Saldo negativo y regularización

«Avanzar igual» permite continuar con un faltante explícito. Con saldo 4 y demanda de 6 unidades, quedan 4 unidades respaldadas, 2 pendientes y saldo neto −2. El negativo no significa que existan productos físicos negativos ni que se haya resuelto la insuficiencia. La orden puede completarse, pero el servidor bloquea su entrega mientras conserve unidades pendientes.

Una carga debe representar un ingreso real. Si ingresan 5 unidades en el ejemplo, el saldo pasa de −2 a 3: se respaldan las 2 pendientes y quedan 3 libres. La cobertura se asigna primero a los faltantes más antiguos, con un orden estable, y no vuelve a descontar el pedido. Cada movimiento conserva su usuario, motivo y saldos correspondientes.

El conteo solicita únicamente unidades libres: excluye las ya apartadas o conservadas para pedidos. Si F es la cantidad libre comprobada y P el faltante total pendiente, el saldo neto se ajusta a F − P y se aplica la cobertura de los compromisos que corresponda. No debe ingresarse el total físico del taller como si todas sus unidades estuvieran libres, ni utilizarse un ajuste para simular existencias ausentes.

### Transiciones, reintegros y reactivación

El avance En Producción → Completado → Entregado conserva la afectación inicial; no vuelve a descontar ni reintegra. Los retrocesos internos entre esos estados tampoco generan por sí mismos movimientos de saldo.

Al cancelar o retroceder desde ese conjunto a Pendiente o En Diseño, la decisión se toma por renglón: devolver unidades efectivamente disponibles para otros pedidos, conservar unidades para la misma orden o declararlas no utilizables. Solo la devolución produce un reintegro físico. Los faltantes pendientes se liberan como compromisos, mediante un movimiento diferente. No se presume recuperable un producto personalizado ni se recuperan automáticamente materiales consumidos.

Al reactivar, se confirma qué unidades conservadas siguen siendo útiles. Esas unidades se reutilizan sin otro descuento; las devueltas al stock general o las no utilizables no se consideran conservadas. Solo la demanda restante vuelve a afectar disponibilidad. Haber descartado una unidad no evita tener que producirla de nuevo si se reactiva el pedido.

Si hubo una entrega dentro del ciclo vigente, devolver o conservar sus unidades exige confirmar su regreso al taller, incluso después de retrocesos internos. Un ciclo nuevo que todavía no fue entregado no exige declarar una devolución del cliente por la entrega del ciclo anterior.

Los identificadores de operación evitan aplicar dos veces una misma solicitud válida, incluidas cargas y conteos. Una clave reutilizada para otra operación, entidad, usuario o contenido se rechaza. Las confirmaciones desactualizadas tampoco aplican efectos sobre decisiones preparadas con datos anteriores.

**FIN DEL TEXTO**

## 4. Reemplazar el plan pendiente por verificación realizada — páginas 23–24

Cambiar «Plan de verificación de movimientos de stock» por **«Verificación de movimientos de stock»**. Reemplazar su introducción y tabla por este contenido. No agregar números de órdenes de prueba ni capturas que no estén documentados.

**INICIO DEL TEXTO**

Los siguientes casos fueron verificados mediante pruebas automáticas sobre bases separadas de la base de trabajo. Se comprobaron las reglas de stock, las migraciones y las regresiones C1 a C5. Los ejemplos siguientes utilizan saldo inicial 10 y demanda de 4 unidades, salvo indicación diferente. Estos resultados corresponden a la corrección del módulo de Pedidos y no constituyen un cierre de implementación de las actividades siguientes.

| Caso | Resultado verificado |
| :--- | :--- |
| Avance normal | En Diseño → En Producción: 10 → 6. Completado y Entregado conservan 6, sin nuevo descuento ni reintegro. |
| Retroceso interno | Completado → En Producción y Entregado → Completado conservan la afectación existente. |
| Cancelación sin afectación | Desde Pendiente o En Diseño, el saldo permanece en 10. |
| Recuperación total | Devolver 4 unidades respaldadas: 6 → 10. |
| Recuperación parcial con pérdida | Devolver 3 y declarar 1 no utilizable: 6 → 9. Reactivar la demanda de 4 sin unidades conservadas: 9 → 5. |
| Recuperación parcial con conservación | Devolver 3 y conservar 1 para esa orden: 6 → 9. Reactivar reutilizando la conservada: solo se afectan 3 nuevas y el saldo queda en 6. |
| Sin recuperación | Declarar las 4 unidades no utilizables mantiene el saldo en 6. |
| Faltante y entrega | Saldo inicial 4, demanda 6: avance confirmado deja −2 y bloquea Entregado. Una carga real de 5 deja saldo 3, cubre el faltante y permite entregar sin otro descuento. |
| Cancelación con faltante | En ese pedido de 6, liberar 2 pendientes y devolver 3 de las 4 respaldadas lleva −2 → 3. La unidad restante se declara no utilizable; liberar no equivale a devolver. |
| Entrega y retroceso indirecto | Retroceder de Entregado a Completado o En Producción no evita confirmar el regreso físico cuando después se devuelven o conservan esas unidades. |
| Nuevo ciclo no entregado | La reactivación directa desde Cancelado a Completado no hereda la entrega del ciclo anterior. Cancelar con devolución de sus 4 unidades lleva 6 → 10 sin declarar una devolución del cliente que no ocurrió. |
| Reintentos y datos desactualizados | Una misma solicitud válida no duplica efectos; las claves incompatibles y las confirmaciones desactualizadas se rechazan. |
| Datos anteriores con renglones repetidos | La conciliación conserva cada renglón y su precio histórico; la asignación reparte la disponibilidad sin contarla dos veces. |

La evidencia técnica registra estados, saldos, movimientos y decisiones por renglón. Las verificaciones automáticas no sustituyen el conteo físico de las órdenes reales pendientes de conciliación.

**FIN DEL TEXTO**

## 5. Aclarar el pendiente real de stock

Insertar esta nota al final de «Verificación de movimientos de stock», antes de la sección del Sprint 5:

**INICIO DEL TEXTO**

### Órdenes anteriores pendientes de conciliación

La corrección del módulo está implementada, pero en la base de trabajo quedan pendientes de conciliación física ORD-00098, ORD-00101 y ORD-00102. Un Administrador debe verificar qué unidades existen y si el saldo ya las descontó antes de utilizar «Conciliar inventario». Mientras tanto, el sistema bloquea su entrega y las salidas de producción que requieren una distribución confiable. Las pruebas sobre bases separadas no sustituyen esta comprobación y no se ajustan las existencias reales mediante suposiciones.

**FIN DEL TEXTO**

## 6. Video anterior, figuras y revisión final

### 6.1. Conservar evidencia de la entrega anterior

La versión anterior `GrupoFacundoAudagna_Parcial1.pdf` incluía «Video» en su página 21, con este enlace:

https://drive.google.com/file/d/1U_rUqYXdPZJ0GJALvcmeAqoTXG_R_JBw/view?usp=sharing

En la versión Clase 7 revisada no aparece esa sección ni hay enlaces externos de video. Al tratarse de un informe acumulativo, restaurar la referencia como **«Video de la entrega anterior — Sprint 4»**, antes del título del Sprint 5, salvo que su retiro haya sido intencional por una indicación académica. No presentarlo como demostración de las correcciones nuevas: el contenido del enlace no se volvió a revisar. Esta instrucción no solicita generar otro video.

### 6.2. Ajustes de formato anteriores al Sprint 5

- Quitar «None» de las cabeceras de los bloques de mockup del Sprint 4: es una etiqueta de lenguaje del bloque, no parte del diseño del sistema. Conservar el contenido del esquema.
- Evitar que los mockups de las HU19 a HU24 se dividan entre páginas. Mantener cada esquema junto con su leyenda, moviéndolo a la página siguiente cuando sea necesario.
- Los mockups actualizados de stock deben tener leyendas identificables, coherentes con la numeración previa. No cambiar las leyendas ni la numeración del Sprint 5.
- Revisar el mockup de HU19: no ofrecer edición fuera de Pendiente si la regla indica que solo se edita en ese estado. Revisar que las acciones de cancelación se correspondan con los estados permitidos. En HU20/HU21, mantener coherencia con el alta rápida de cliente y la línea de estados descritas en sus criterios; si el esquema es parcial, indicarlo en su leyenda.
- Actualizar el índice para reflejar los títulos y la paginación resultantes de las correcciones anteriores al Sprint 5. Conservar la numeración de páginas y comprobar el enlace del video en la nueva exportación.
- No aplicar cambios de formato, numeración o contenido dentro del Sprint 5, aunque se detecten pendientes en esa sección.

## Fuentes de comprobación — no pegar en el informe

- Informe académico revisado: `docs/sprint-5/GrupoFacundoAudagna_Clase7.pdf`.
- Estado final y revisión independiente: `docs/sprint-5/revision-codex-sprint5.md`, sección 9.
- Evidencia de pruebas y límites de revisión: `docs/sprint-5/verificacion-stock-y-sprint5.md`.
- Reglas de implementación: `docs/sprint-5/implementacion-stock-y-sprint5.md`.

## Prompt para aplicar esta guía

> Editá el informe abierto en Google Docs siguiendo el archivo adjunto «cambios-finales-informe-clase7-para-gemini.md». Esta versión pide exclusivamente correcciones anteriores al título «Sprint 5 – Listados e Informes»: HU del Sprint 4, reglas y verificaciones de stock, mockups previos y referencia al video anterior. Conservá el formato y los estilos del documento. Usá las páginas como orientación y localizá también los títulos y frases señalados. Aplicá los reemplazos sin dejar reglas contradictorias. No modifiques el contenido ni el formato del Sprint 5, no agregues su carátula ni su cierre y no cambies sus historias o estimaciones. No apliques instrucciones anteriores que lo pidan. No inventes evidencia ni marques conciliaciones físicas como terminadas. Pegá solo el contenido indicado para el informe, sin copiar instrucciones. Al finalizar, actualizá el índice y la paginación automática y revisá únicamente las tablas, mockups, leyendas y enlaces de las secciones corregidas.
