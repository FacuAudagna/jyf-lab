# Revisión de Codex - Corrección de stock y Sprint 5

**Fecha:** 05/11/2026.
**Commits revisados:** `6318512` (código y pruebas) y `4635f99` (documentación).
**Resultado de la primera revisión:** cuatro problemas reproducidos en `6318512` que debían corregirse antes de cerrar el trabajo.

**Actualización de la segunda revisión:** C1 a C4 corregidos en `3155070` y documentados en `16ba5b0`; Codex reprodujo las 47 pruebas aprobadas, lint y build. Queda un caso adicional C5 de clasificación histórica de unidades entregadas, detallado en la sección 8. La orden de continuación vigente está en 8.4; la sección 7 conserva la primera orden como antecedente.

**Estado actual tras la tercera revisión:** **C1 a C5 cerrados** para los escenarios revisados. C5 corregido en `f15ebc3` y documentado en `058cfd7`. Codex verificó 50/50 pruebas, lint, build y su reproducción independiente del caso C5. Ver sección 9. Las órdenes de continuación de las secciones 7 y 8.4 quedan como antecedentes ya atendidos; no hay una nueva orden de corrección pendiente de esta revisión.

## 1. Verificaciones independientes realizadas

- `npm test` en `server/`, con `TEST_DB_NAME=jyf_lab_codex_review_test`: **35 aprobadas, 0 fallos**.
- `npm run lint` en raíz: aprobado.
- `npm run build` en raíz: aprobado.
- Revisión estática del dominio de stock, migración, rutas de Pedidos/Productos, consultas de informes, generación de PDF y consumidores de interfaz relevantes.
- Cuatro escenarios adicionales ejecutados por HTTP contra la API real y PostgreSQL, en la base separada `jyf_lab_codex_extra_test`. Los cuatro reprodujeron los problemas descriptos abajo. No están incluidos en las 35 pruebas de Claude.

No se conciliaron ni modificaron las órdenes de la base de trabajo. La conciliación física de ORD-00098, ORD-00101 y ORD-00102 sigue pendiente y no debe resolverse inventando existencias. No se volvió a realizar en esta revisión la inspección visual completa de navegador/PDF documentada por Claude; no se la presenta como una comprobación independiente de Codex.

Los cambios documentales previos que Claude dejó fuera de sus commits se conservaron.

## 2. C1 - P1: se elude la confirmación de devolución de un pedido entregado

**Ubicaciones verificadas:**

- `server/domain/stock.js:446`: la confirmación de control del taller se exige únicamente si `fromDelivered` es verdadero.
- `server/routes/orders.js:803`: ese valor se calcula solo desde el estado inmediatamente anterior (`currentStatus === 'entregado'`).
- `server/routes/orders.js:727`: al cancelar se envía siempre `fromDelivered: false`.

**Reproducción:**

1. Producto con saldo 10; pedido de 4 unidades.
2. Llevar el pedido hasta Entregado: saldo 6.
3. `POST /api/orders/:id/revert` con `target_status: "completado"`, sin confirmación del control del taller. Devuelve 200 y no mueve stock, como corresponde al retroceso interno.
4. `POST /api/orders/:id/cancel` declarando 4 devueltas y 0 conservadas/descartadas, sin confirmación de devolución al taller.
5. **Resultado actual:** 200, pedido Cancelado, saldo 10. No se exigió ni registró la devolución física declarada que debe preceder a ese reintegro.

**Impacto:** un cambio intermedio de estado borra en la práctica la obligación de comprobar el retorno desde el cliente. Se pueden crear unidades disponibles que siguen fuera del taller. También revisar Entregado → En Producción/Completado → Pendiente/En Diseño y el camino de conservación y posterior liberación.

**Corrección requerida:** conservar una condición persistente vinculada a la entrega y a las unidades aún fuera del control del taller. Al devolver o conservar posteriormente, exigir la confirmación y registrar el evento aunque el estado inmediato ya no sea Entregado. Una nueva entrega deberá establecer nuevamente esa condición. No basta con mirar el estado actual ni con exigir una casilla para todos los pedidos que nunca se entregaron.

**Pruebas de regresión:**

- Ruta directa desde Entregado y rutas indirectas pasando por Completado o En Producción.
- Devolver o conservar sin confirmación: rechazo, saldo y auditoría sin cambios parciales.
- Con confirmación: un único evento de devolución declarada y los efectos correctos.
- Nuevo ciclo con nueva entrega: vuelve a requerirse la verificación correspondiente.

## 3. C2 - P2: las cargas de Productos no son idempotentes

**Ubicación verificada:** `server/routes/products.js:209`, especialmente la aplicación de `registerLoad` en la línea 240. La ruta no lee, valida, busca ni guarda `request_id`; el control de operaciones repetidas solo está integrado en Pedidos.

**Reproducción:**

Producto con saldo 0. Enviar dos veces exactamente:

```json
{
  "add_quantity": 3,
  "request_id": "codex-repeat-load-0001",
  "reason": "Mismo ingreso reenviado"
}
```

a `PATCH /api/products/:id/stock` como administrador.

**Resultado actual:** ambas respuestas son 200, saldo 6 y dos movimientos de carga. No hay `idempotent_replay`. Una carga real de 3 termina representada como 6 por repetir la solicitud.

**Impacto:** tras perderse una respuesta de red, un reintento puede duplicar existencias y cubrir faltantes de pedidos con unidades que no ingresaron. Deshabilitar el botón mientras la solicitud está en curso no resuelve la pérdida de respuesta. Revisar también los conteos: repetir un conteo después de haber asignado las unidades puede modificar la cobertura y el saldo otra vez.

**Corrección requerida:** extender la idempotencia a cargas y conteos, con clave estable por intento lógico de la interfaz, validación de alcance y contenido, y respuesta guardada dentro de la misma transacción. Mantener la clave cuando se reintenta el mismo ingreso; una operación nueva deliberada debe generar otra clave.

**Pruebas de regresión:**

- Mismo ingreso y clave, secuencial y concurrente: una sola carga, un solo efecto de cobertura.
- Dos ingresos deliberados con claves diferentes: ambos aplican.
- Reintento de conteo: no duplica la asignación ni altera el resultado por segunda vez.
- Error previo al commit: no guarda un éxito inexistente; reintento posterior seguro.

## 4. C3 - P2: una clave de idempotencia devuelve respuestas de otra orden u operación

**Ubicaciones verificadas:**

- `server/domain/stock.js:89`: `findOperation` consulta únicamente por `operation_key` y devuelve solo la respuesta, sin validar orden, tipo de operación, usuario ni contenido.
- `server/routes/orders.js:139`: se reproduce esa respuesta antes de bloquear/verificar la orden solicitada.

**Reproducción:**

1. Crear dos órdenes A y B en Pendiente.
2. Avanzar A a En Diseño con `request_id: "codex-key-scope-0001"`: 200.
3. Avanzar B a En Diseño reutilizando esa clave.
4. **Resultado actual:** 200 y `idempotent_replay: true`, pero la respuesta contiene A; B continúa en Pendiente.

**Impacto:** el servidor afirma éxito para una operación que no realizó sobre el recurso solicitado. La misma debilidad permite reutilizar una clave cambiando endpoint o distribución y obtener una respuesta que no corresponde. El caso de reintento válido debe preservarse, pero una clave no puede representar dos operaciones diferentes.

**Corrección requerida:** asociar la operación guardada a entidad, tipo, actor y huella estable del contenido significativo. Solo reproducir el resultado si coincide el alcance y la intención. Una reutilización incompatible debe devolver 409 con un código específico y no modificar nada. Verificar también las claves nuevas de Productos pedidas en C2.

**Pruebas de regresión:** mismo recurso/contenido (replay válido); otra orden; otro producto; otro tipo de operación; otro tratamiento o cantidad; otro actor. Comprobar que un rechazo por reutilización no devuelve falsamente la orden original como si fuera la solicitada.

## 5. C4 - P2: las órdenes antiguas con renglones duplicados quedan sin salida operativa

**Ubicaciones verificadas:**

- `server/db/migrations/001_stock_allocation.js:128`: detectar duplicados marca la orden para revisión.
- `server/domain/stock.js:579`: conciliación rechazada con `ORDER_DUPLICATED_LINES` e indicación de unificarlos.
- `server/routes/orders.js:553`: editar renglones solo se permite en Pendiente.
- La cancelación desde producción y la salida hacia estados previos se rechazan mientras haya revisión pendiente.

**Reproducción:**

Orden anterior en En Producción con dos renglones del mismo producto y `stock_review_required = true`, situación que la migración contempla expresamente:

- Conciliar como Admin: 409 `ORDER_DUPLICATED_LINES`.
- Editar para unificar: 400 `ORDER_NOT_EDITABLE`.
- Retroceder a Pendiente para editar: 409 `ORDER_STOCK_REVIEW_PENDING`.

**Impacto:** la indicación «unificalos antes de conciliar» no se puede cumplir desde el sistema. La orden queda bloqueada y requiere intervención SQL manual, aunque el alcance exigía un flujo operativo de conciliación.

**Corrección requerida:** implementar un camino coherente de conciliación para esos datos antiguos, preservando los renglones comerciales, sus precios y subtotales históricos y la auditoría. Se puede conciliar por producto conservando el detalle comercial o admitir afectaciones por renglón con duplicados, pero todas las fórmulas de cobertura y demanda deben ser compatibles. No eliminar renglones, promediar precios o modificar los importes para hacer desaparecer el caso.

**Pruebas de regresión:** migrar una base anterior con duplicados en una orden activa, conciliar desde una API disponible para Admin y continuar su ciclo sin duplicar existencias. Incluir duplicados con precios históricos diferentes. Confirmar que la segunda migración no altera datos y que el operador no obtiene permisos de conciliación.

## 6. Pendientes externos y documentales

- Mantener la conciliación física real como pendiente: las tres órdenes mencionadas por Claude no se deben completar con supuestos de prueba.
- Conservar los respaldos locales fuera de Git y distinguir base de trabajo, demo y pruebas.
- Los resultados actuales permiten afirmar que las 35 pruebas existentes, lint y build pasan. No permiten afirmar que todas las condiciones de la orden estén satisfechas mientras C1 a C4 sigan abiertos.
- Después de corregir, actualizar la documentación de implementación y verificación con los casos nuevos y sus resultados. Las guías académicas deben reflejar el estado comprobado, no anticipar el cierre.
- Esta revisión no cambia código de aplicación ni efectúa conciliaciones; entrega la orden de corrección para Claude.

## 7. Prompt de continuación para Claude

Copiar este mensaje a Claude con acceso al mismo repositorio:

```text
Codex revisó los commits 6318512 y 4635f99. Reprodujo las 35 pruebas aprobadas,
el lint y el build, pero también confirmó cuatro problemas adicionales.

Leé docs/sprint-5/revision-codex-sprint5.md y corregí C1, C2, C3 y C4.
La orden original docs/sprint-5/prompt-claude-implementacion-sprint5.md
sigue vigente. Estas son correcciones de implementación; no hace falta
volver a consultar las decisiones de negocio ya cerradas.

Primero agregá pruebas de regresión que reproduzcan cada problema y
comprueben su resultado correcto. Corregí dominio, migración/compatibilidad,
API e interfaz donde corresponda. Una base donde ya se aplicó la migración
001 debe poder recibir cualquier cambio nuevo: agregá una migración
versionada cuando haga falta, sin depender de editar una migración ya aplicada.

No detengas el trabajo después de corregir solo C1. Cerrá los cuatro casos,
ejecutá las pruebas completas, lint y build, y revisá en navegador los flujos
modificados. Actualizá la documentación con resultados reales.

No concilies las tres órdenes reales sin verificación física de Facundo.
Usá bases aisladas para reproducir los escenarios. Conservá los cambios
documentales ajenos que ya estaban pendientes. Creá commits locales de tus
correcciones sin hacer push y reportá sus hashes, los resultados y cualquier
pendiente verificable. No declares cerrado el trabajo si uno de estos
problemas sigue abierto.
```

## 8. Segunda revisión - Correcciones confirmadas y caso C5

### 8.1. Verificación de C1 a C4

**Commits:** `3155070` y `16ba5b0`.

Codex revisó los cambios y ejecutó independientemente:

- `npm test` en `server/`, con `TEST_DB_NAME=jyf_lab_codex_review_test`: **47 aprobadas, 0 fallos**.
- `npm run lint`: aprobado.
- `npm run build`: aprobado.

La batería ahora incluye las rutas indirectas desde Entregado, idempotencia de cargas/conteos, conflictos de clave y conciliación de duplicados. Los cuatro hallazgos originales quedan cerrados para los escenarios descriptos. También se comprobó mediante diff que la migración 001 no fue modificada.

La revisión adicional se limitó a los cambios y sus bordes de migración; no constituye una nueva inspección visual completa de navegador o PDF.

### 8.2. C5 - P2: la migración confunde una entrega del ciclo anterior con la reactivación directa en Completado

**Ubicaciones:**

- `server/db/migrations/002_stock_delivery_and_operation_scope.js:15`: el inicio de ciclo se determina buscando únicamente transiciones cuyo destino es En Producción.
- `server/db/migrations/002_stock_delivery_and_operation_scope.js:44`: esa condición se usa para completar `delivered_qty`.
- `server/domain/stock.js:631`: la misma condición se reutiliza al conciliar.

**Reproducción independiente:** base antigua de prueba, migrada por 001 y 002, con un producto y pedido de 4 unidades:

1. El ciclo anterior pasó por En Producción → Completado → Entregado.
2. Luego volvió a Completado, se canceló con reintegro total y se reactivó directamente en Completado. Ese destino está permitido porque era el estado anterior a cancelar.
3. El saldo histórico es 6, con movimientos `consumo -4`, `reintegro +4`, `consumo -4`; el detalle comercial y el historial explican un ciclo nuevo que todavía no fue entregado.
4. Aplicar las migraciones. La 001 reconstruye correctamente 4 unidades respaldadas.
5. **Resultado actual de la 002:** `delivered_qty = 4`, aunque no hubo entrega en el ciclo nuevo.
6. Cancelar con las 4 devueltas, sin declarar retorno desde el cliente: 400 `WORKSHOP_CONTROL_REQUIRED`; saldo permanece en 6.

**Resultado correcto:** `delivered_qty = 0` en ese ciclo, cancelación permitida sin una declaración de devolución inexistente y saldo 10 después del reintegro real. Una nueva entrega posterior sí debe volver a establecer la obligación.

**Causa:** el reinicio Cancelado → Completado no entra en el filtro `h2.new_status = 'en_produccion'`. La búsqueda conserva la entrada a producción del ciclo anterior y encuentra su entrega como si perteneciera al actual.

**Impacto:** una migración o conciliación exige al usuario declarar que recibió del cliente productos que todavía no entregó en ese ciclo. No duplica stock en esta reproducción, pero bloquea un flujo legítimo y puede producir una declaración de devolución históricamente falsa.

### 8.3. Corrección y prueba exigidas

- Determinar el comienzo del ciclo vigente desde todas las entradas válidas al conjunto de estados con afectación desde fuera de ese conjunto, incluida Cancelado → Completado; conservar los retrocesos internos como parte del mismo ciclo.
- Usar la regla corregida tanto para migración/compatibilidad como para conciliación. Evitar dos predicados que diverjan.
- Dado que la 002 ya está aplicada, no depender de volver a ejecutarla ni de recrear la base: agregar una migración correctiva 003 para los registros que se puedan identificar inequívocamente como mal clasificados. Preservar saldos, movimientos, precios e historial y las entregas legítimas del ciclo vigente. No modificar la 001.
- Probar base anterior con entrega antigua → cancelación → reactivación directa a Completado; probar también el mismo historial en conciliación pendiente.
- Mantener los controles de entrega nueva, retrocesos internos y caminos indirectos que ya pasan. La segunda ejecución de migración no debe cambiar datos ni crear eventos repetidos.

La reproducción se ejecutó en `jyf_lab_codex_migration_extra_test`. No se migró ni concilió ningún registro de la base real durante esta revisión.

### 8.4. Prompt de continuación vigente

```text
Codex confirmó C1 a C4 y volvió a ejecutar 47/47 pruebas, lint y build.
Queda el caso C5 de la sección 8 de docs/sprint-5/revision-codex-sprint5.md.

Corregí la identificación del ciclo vigente para que una reactivación directa
de Cancelado a Completado no herede una entrega del ciclo anterior. Agregá
regresiones para migración y conciliación. Como la 002 ya está aplicada,
prepará una migración correctiva nueva sin borrar datos ni alterar saldos,
movimientos o el detalle comercial, y preservá las entregas legítimas.

Ejecutá la batería completa, lint y build; actualizá la documentación y guardá
tus correcciones en commits locales sin push. No concilies las órdenes reales
sin verificación física ni incluyas cambios documentales ajenos en tus commits.
No hace falta volver a consultar decisiones de negocio: el ciclo nuevo aún
no entregado no debe exigir la devolución de unidades desde el cliente.
```

## 9. Tercera revisión - Cierre de C1 a C5

**Commits revisados:** `f15ebc3` y `058cfd7`.

**Resultado:** C5 corregido; no se identificaron nuevos hallazgos en el alcance de esta revisión de la corrección. C1 a C5 quedan cerrados para los casos documentados.

### 9.1. Comprobaciones independientes

- `npm test` en `server/`, con `TEST_DB_NAME=jyf_lab_codex_review_test`: **50 aprobadas, 0 fallos**.
- `npm run lint`: aprobado.
- `npm run build`: aprobado.
- Revisión de `server/db/cycleSql.js`, los cambios de migración/conciliación, la migración correctiva 003 y las tres regresiones nuevas.
- Comparación de la migración 001 contra la primera implementación: sin cambios.
- Reejecución de la reproducción independiente que había detectado C5, en `jyf_lab_codex_migration_extra_test`: después de migrar, 4 unidades respaldadas y **0 entregadas** en el ciclo reactivado directamente en Completado. Cancelación sin una declaración de retorno inexistente: **200**, saldo **6 → 10**. El problema anterior ya no se reproduce.

La regla compartida ahora contempla las entradas al conjunto de estados con afectación desde fuera de ese conjunto. La 003 permite corregir una base donde la 002 ya fue registrada; las pruebas conservan una entrega legítima y verifican los datos que no deben modificarse.

### 9.2. Límites y tareas de cierre restantes

- Esta revisión no realizó cambios ni conciliaciones en la base de trabajo. Las tres órdenes reales ORD-00098, ORD-00101 y ORD-00102 mantienen su revisión física pendiente.
- La inspección visual de interfaz y PDF documentada por Claude no fue repetida por Codex en esta tercera revisión; C5 no modifica pantallas ni el generador de PDF.
- La prueba en la Galaxy Tab A11 física sigue pendiente según la documentación de verificación.
- El informe académico y su PDF todavía deben editarse/exportarse y contrastarse con el comportamiento final. El cierre de los hallazgos de código no certifica que esa edición ya esté hecha.
- Conservar y guardar en Git los archivos documentales que siguen pendientes cuando se cierre ese trabajo. No confundir los commits de implementación de Claude con un directorio de trabajo completamente limpio.

No se solicita a Claude una nueva ronda de programación a partir de esta revisión. El paso siguiente es conciliar los datos reales con verificación del responsable y completar el cierre documental/de entrega.
