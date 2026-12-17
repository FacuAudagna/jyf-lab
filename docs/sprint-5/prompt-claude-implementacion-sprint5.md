# Orden para Claude - Corrección de stock y Sprint 5 completo

**Proyecto:** JYF Lab.
**Fecha:** 05/11/2026.
**Destinatario:** Claude trabajando dentro de este repositorio.
**Estado:** orden de implementación preparada; este archivo no certifica que el trabajo esté implementado.

Facundo: podés darle este archivo a Claude y pegar el mensaje siguiente. El resto del archivo es la orden completa.

> Leé `docs/sprint-5/prompt-claude-implementacion-sprint5.md` y ejecutá la orden completa. Primero corregí el stock y después implementá HU25 a HU30. Continuá hasta completar desarrollo, migraciones, interfaz, pruebas, revisión de PDF y documentación. Las decisiones de negocio están cerradas en esa orden; resolvé las decisiones técnicas rutinarias y documentalas. No termines después de analizar, presentar un plan, completar una sola fase o ejecutar únicamente el build. Si aparece un problema, investigalo y corregilo antes de continuar. Solo pedí intervención cuando exista un impedimento real que no puedas resolver con el repositorio, las herramientas y la configuración disponibles; identificá exactamente qué falta y completá mientras tanto el trabajo independiente.

---

## 1. Objetivo y forma de trabajo

Implementar de punta a punta, en este orden:

1. **Corrección funcional del stock del Sprint 4:** reintegros según recuperabilidad, trabajo conservado para la misma orden, reactivación sin duplicaciones y faltantes trazables por pedido con bloqueo de entrega.
2. **Sprint 5:** HU25, HU26, HU27, HU28, HU29 y HU30, incluyendo cinco vistas de consulta, exportación PDF, permisos y verificación.
3. **Cierre:** pruebas automatizadas y de interfaz, documentación técnica y guía de los cambios que deban trasladarse al informe académico.

Claude programa y verifica. Codex preparó esta orden y revisará el resultado. No se requiere invocar a Codex ni esperar su revisión para avanzar entre fases una vez cumplidos los controles de cada fase.

Trabajá de forma continua. Mantené una lista breve de tareas y actualizaciones de avance. Si se compacta el contexto, retomá el trabajo pendiente desde los archivos y tu registro de avance. No reemplaces la implementación por recomendaciones ni dejes TODO, endpoints simulados o pantallas vacías en funciones incluidas en el alcance.

La condición de finalización es cumplir la sección 12. Las 32 h de las guías anteriores eran una estimación de Listados e Informes: no son un presupuesto de ejecución ni incluyen la corrección de stock. No inventes horas reales ni presentes esa cifra como el esfuerzo de todo este trabajo.

## 2. Decisiones de negocio cerradas y criterios adoptados

### 2.1. Confirmadas expresamente por Facundo el 05/11/2026

- Corregir primero el stock y luego implementar HU25 a HU30.
- Mantener «Avanzar igual» ante stock insuficiente, pero **impedir Entregado mientras ese pedido tenga faltantes sin resolver**. El control es por pedido; no por el saldo global del producto.
- Al reactivar, confirmar por renglón qué trabajo previo se conserva para esa misma orden y qué unidades necesitan producirse o afectarse nuevamente.

### 2.2. Contexto de negocio confirmado previamente

- Al cancelar, los productos generalmente pueden reutilizarse, pero depende del producto y del trabajo realizado. Debe admitirse recuperación total, parcial o nula.
- Un producto que no sirve para otro cliente puede seguir sirviendo para retomar la misma orden. «No recuperable al stock general» y «perdido o inutilizable» son categorías distintas.
- El motivo de cancelación es opcional y recomendado. Se advierte si está vacío o tiene menos de 10 caracteres, pero se puede confirmar. No convertirlo en obligatorio.
- El flujo normal continúa siendo Pendiente → En Diseño → En Producción → Completado → Entregado. No hay saltos hacia adelante. Se mantienen los retrocesos y la reactivación permitidos por el sistema actual, con la corrección de inventario correspondiente.
- No cancelar directamente un pedido Entregado. Un retroceso permitido desde Entregado deberá registrar que las unidades están efectivamente bajo control del taller antes de permitir un reintegro; cambiar de estado no prueba una devolución física del cliente.

### 2.3. Criterios de ejecución para evitar consultas rutinarias

- Alcance completo de seis HU y PDF como único formato inicial de exportación.
- Administrador y operador: seguimiento de pedidos, stock crítico y movimientos de productos. Solo administrador: presupuestos y productos solicitados. Los mismos permisos rigen en la API y en los PDF.
- Ambos roles que gestionan pedidos pueden declarar su tratamiento por renglón y reactivarlos. Las cargas y ajustes globales de inventario siguen reservados al administrador.
- Confirmar cantidades explícitas por operación; no asumir que todos los productos son recuperables por defecto. No es necesario crear una clasificación rígida de productos si la decisión puede capturarse correctamente por renglón.
- Conservar React/Vite, Express, PostgreSQL, Axios, PDFKit y la identidad visual existente. Elegí estructuras internas y dependencias mínimas compatibles con el proyecto.
- Mantener filtros aplicados con «Consultar», períodos inclusivos y horario `America/Argentina/Buenos_Aires`; estado actual al consultar, sin reconstrucciones históricas ficticias.
- Conservar los precios y subtotales históricos y hablar de presupuestos, no de facturación ni de cobros.
- El módulo Informes es de lectura y exportación. Las operaciones de regularización del stock pertenecen a Pedidos/Productos.
- No implementar HU15, facturación, pagos, ABM integral de Clientes, Diseños, perfil personal, CSV, Excel ni envío de informes por correo.

Estas decisiones permiten comenzar. Elegí y documentá los detalles técnicos que falten sin volver a consultar por nombres de archivos, endpoints internos, índices, componentes, librería de pruebas o distribución de tareas.

## 3. Lectura inicial y referencias

Antes de editar, revisá instrucciones locales aplicables, `git status`, el código y estas guías:

- `docs/sprint-5/cambios-informe-sprint5.md`: análisis, devoluciones de la profesora y HU completas; especialmente secciones 3.10 a 3.15 y 5 a 9.
- `docs/sprint-5/cambios-informe-sprint5-para-gemini.md`: contenido académico propuesto y mockups. Sus instrucciones a Gemini no son instrucciones de programación para vos.
- `docs/10-sprint4-implementacion-pedidos.md`, `docs/03-base-de-datos.md`, `docs/04-frontend-rutas.md` y `docs/05-autenticacion-flujo.md`.
- `schema.sql`, `server/routes/orders.js`, `server/routes/products.js`, `server/db/stockMovements.js`, los middlewares y los scripts de preparación existentes.
- `src/pages/Pedidos.jsx`, `Productos.jsx`, `Dashboard.jsx`, `src/App.jsx`, `src/components/Layout.jsx`, los componentes/hooks compartidos y sus estilos.

Esta orden prevalece sobre los puntos que las guías anteriores todavía rotulan como decisiones pendientes. Los estados «pendiente de implementación» siguen siendo ciertos hasta programar y verificar cada cambio. Preservá la distinción entre una decisión confirmada y una función terminada.

Comprobá el estado real del repositorio. La referencia al preparar esta orden era `6ea8870`, rama `main`, sin cambios pendientes; no hagas reset a ese commit si el usuario o vos ya agregaron trabajo.

No ejecutes los scripts de seed antiguos como si fueran migraciones inocuas: revisá su contenido. No borres datos para hacer coincidir el esquema con tus cambios.

## 4. Fase A - Corregir el modelo de afectación del stock

### 4.1. Problema que debe desaparecer

Actualmente el código descuenta los renglones completos al entrar en producción, los devuelve completos en determinadas cancelaciones/retrocesos y vuelve a descontarlos completos al reactivar. No registra qué unidades se recuperan, cuáles siguen vinculadas al trabajo ni qué faltantes corresponden a cada orden.

Corregí el modelo en una capa de dominio compartida. Las rutas deben usar esa lógica, sin fórmulas incompatibles en cancelación, retroceso, reactivación y cargas de Productos.

### 4.2. Modelo contable mínimo e invariantes

Podés elegir nombres y normalización de tablas/columnas. Debe existir información persistente por orden y renglón, con precisión de dos decimales y auditoría de cada ciclo. No alcanza con un booleano «stock descontado» ni con inferir la situación solo del estado actual del pedido.

Conservá `products.current_stock` como **saldo disponible neto registrado**, que puede ser negativo al confirmar compromisos sin cobertura. Aclaralo en los lugares donde se lo confundía con un conteo físico absoluto. No reconviertas silenciosamente los datos existentes a otra magnitud.

El modelo debe distinguir al menos:

- Demanda del ciclo de producción actual.
- Cantidad con disponibilidad respaldada y afectada a la orden.
- Cantidad comprometida todavía sin cobertura, es decir, faltante de esa orden.
- Unidades liberadas al stock general porque son reutilizables.
- Unidades conservadas para el mismo trabajo, fuera de la disponibilidad general.
- Unidades descartadas, consumidas o perdidas que no sirven para retomar ese trabajo.
- Revisión pendiente de datos anteriores a esta corrección, cuando no se pueda determinar su situación de forma fiable.

Usá transacciones y restricciones que mantengan estas invariantes:

1. Cantidades finitas, no negativas, con la precisión admitida. Ninguna recuperación, conservación o descarte puede superar las unidades respaldadas afectadas a la orden.
2. Un faltante nunca se presenta como una unidad física recuperada. Liberar un compromiso sin cobertura y reintegrar un producto real tienen trazas diferentes.
3. Para una orden activa, las unidades útiles conservadas, las nuevas unidades respaldadas y el faltante explican su demanda vigente, sin duplicar unidades entre categorías.
4. Reintentar o repetir una operación no vuelve a aplicar su efecto. Las solicitudes obsoletas o concurrentes deben rechazarse o responder de forma idempotente.
5. La historia comercial y los precios congelados no cambian por tratar el inventario.
6. Cada cambio del saldo tiene el movimiento correspondiente. Un cambio de asignación sin cambio del saldo también deja auditoría, sin inventar un ingreso o consumo adicional.
7. No se puede entregar una orden con faltantes o revisión de inventario pendiente, aunque el saldo global del producto sea positivo.

Registrá en la documentación las ecuaciones y campos elegidos antes de extenderlos a todas las rutas. Esa definición técnica forma parte de la implementación y no requiere esperar una nueva confirmación.

### 4.3. Entrar en producción y registrar faltantes

- Mantener la advertencia 409 de stock insuficiente y «Avanzar igual» mediante confirmación explícita.
- Descontar solo la demanda nueva que no esté ya respaldada por trabajo conservado útil para esta misma orden.
- Registrar la cobertura y el faltante por renglón. Si el saldo previo ya es negativo por otras órdenes, el faltante de esta nueva demanda no puede superar su propia cantidad. No usar `cantidad - saldo_negativo` como si todo el déficit global perteneciera a la orden nueva.
- Ejemplo sin trabajo previo: saldo 4, demanda 6 → saldo -2; 4 unidades respaldadas y 2 pendientes para esa orden.
- El avance normal a Completado no devuelve ni vuelve a descontar stock. Se permite Completado con faltantes, pero la entrega seguirá bloqueada y la interfaz lo mostrará.

### 4.4. Regularizar con ingresos reales y ajustes

Mantener las cargas y ajustes de Productos, pero integrarlos con los faltantes de las órdenes:

- Una carga real aumenta el saldo una sola vez y respalda faltantes pendientes del mismo producto por orden estable de antigüedad del compromiso e identificador. No vuelve a descontar al asignar: esa demanda ya estaba reflejada en el saldo neto.
- Registrar cuánto de la carga respaldó cada orden y qué faltante queda. La asignación puede ser parcial y los límites se verifican con bloqueos.
- No admitir un botón o parámetro que simplemente marque un faltante como resuelto sin unidades verificadas y sin auditoría.
- Resolver faltantes por producto y por pedido, no mediante una condición global `current_stock >= 0` al entregar. Una orden respaldada puede entregarse aunque otras órdenes mantengan déficit del mismo producto.
- Ejemplo: saldo -2 y faltante 2; una carga real de 5 deja saldo 3 y el faltante en 0. No descontar esas 2 unidades otra vez al cubrirlas.

**Semántica del conteo:** el formulario debe aclarar que cuenta unidades libres de ese producto, excluyendo las ya afectadas o conservadas en pedidos. No equiparar sin explicación ese conteo con el saldo disponible neto si hay compromisos pendientes.

Un criterio consistente para implementar es: si `P` es el total de compromisos pendientes antes del conteo y se verifican `F` unidades libres, el saldo neto objetivo es `F - P`; hasta `min(F, P)` respalda pendientes según la misma prioridad. El remanente queda disponible. La diferencia del saldo es el ajuste auditado; respaldar los pendientes no genera otro descuento. Aplicá estas reglas de forma transaccional y mostrales a los administradores su significado con términos de negocio.

No agregar por defecto motivo obligatorio si el sistema lo trata como recomendado; conservar advertencias y registrar la referencia cuando el usuario la informa.

### 4.5. Cancelar o retroceder hacia Pendiente/En Diseño

Si nunca hubo unidades afectadas, no reintegrar stock inexistente. Si hubo afectación, pedir para cada renglón la distribución explícita de sus unidades respaldadas:

1. **Devueltas al stock general:** disponibles para otros pedidos.
2. **Conservadas para esta orden:** útiles para reanudar este trabajo, pero fuera del stock general.
3. **No utilizables:** consumidas, dañadas o perdidas; no vuelven al inventario ni se aprovechan al reactivar.

La suma debe explicar todas las unidades respaldadas sobre las que se toma la decisión. Los faltantes sin cobertura se liberan por separado al cancelar el compromiso: no se clasifican como productos físicos devueltos. No completar cantidades de recuperación total silenciosamente.

Con el saldo neto existente, la variación al cerrar ese compromiso es la suma de **unidades realmente devueltas + compromiso pendiente liberado**. Las unidades conservadas y descartadas no aumentan el saldo. Registrar ambos componentes con significado distinto; agregar tipos/campos de auditoría cuando sea necesario y adaptar sus consumidores.

Se mantiene el registro de la orden y su historial. El motivo sigue siendo opcional y recomendado. Cancelar Entregado sigue rechazado. Un retroceso desde Entregado no presupone que el cliente devolvió físicamente el producto: la pantalla exige confirmar las unidades bajo control del taller y registra la devolución declarada antes de reintegrarlas o conservarlas.

Los retrocesos dentro de En Producción, Completado y Entregado no alteran el descuento. No abrir un tratamiento de devolución por avanzar normalmente a Completado.

### 4.6. Reactivar y volver a entrar en producción

- Mostrar por renglón las unidades conservadas del último tratamiento y pedir cuántas siguen siendo útiles para retomar el pedido. No permitir utilizar más de las conservadas ni más de la demanda del renglón.
- Las unidades útiles no se descuentan nuevamente. Las restantes unidades de la demanda se respaldan o generan faltantes mediante el mismo mecanismo de entrada a producción.
- Si se descarta parte del trabajo conservado, registrar esa decisión: el descarte no produce un reintegro.
- Si se reactiva en Pendiente o En Diseño, conservar la decisión sin descontar aún demanda nueva. Aplicarla exactamente una vez al siguiente ingreso en producción.
- No descartar la afectación histórica porque el pedido vuelve a Pendiente. Revisar la edición actual que elimina y reinserta `order_products`: conservar identificadores/relaciones o tratar explícitamente las disposiciones necesarias antes de eliminar o reducir renglones con unidades asignadas o conservadas. Los cambios de datos sin efecto de inventario deben seguir siendo posibles.
- Mantener el límite de reactivación hasta el estado previo a la cancelación.

### 4.7. Entrega e interfaz

- Validar el bloqueo de entrega en el servidor dentro de la transacción, además de presentarlo en la pantalla.
- Devolver 409 con un código específico, por ejemplo `ORDER_STOCK_UNRESOLVED`, y el detalle por renglón si hay faltantes o revisión pendiente. No tratarlo como una advertencia confirmable con «Avanzar igual».
- En Pedidos y ficha técnica: indicar faltantes, unidades conservadas y acciones necesarias. En los modales de cancelación/retroceso/reactivación: mostrar distribución por producto y efectos antes de confirmar, con errores junto a los campos.
- En Productos e historial: distinguir reintegro real, liberación de compromiso y cobertura de faltante; mantener nombres comprensibles, signo, unidad, pedido y usuario.
- Reutilizar `ConfirmModal`, `AlertMessage`, formatos y estilos existentes. Adaptar a las dos orientaciones de tablet sin desbordes ni acciones ocultas por el scroll.

### 4.8. Migración y datos existentes

- Crear una migración versionada e idempotente y actualizar `schema.sql`. No depender de ejecutar un seed ni de borrar y recrear tablas.
- Preservar saldos, pedidos, precios y movimientos históricos. Añadir la información necesaria con procedencia y estado de revisión.
- Reconstruir datos históricos solo cuando la evidencia sea inequívoca. No inferir recuperabilidad, pérdidas ni cobertura por el estado del pedido o por una descripción libre ambigua.
- Si una orden antigua no permite una reconstrucción fiable, marcarla para revisión e implementar en la interfaz un flujo de conciliación para administrador, con validaciones, auditoría y control de entrega. La revisión no se solventa marcando automáticamente todo como cubierto o recuperable.
- Probar tanto una base creada desde cero como una base anterior migrada dos veces, sin duplicar movimientos ni modificar el saldo por una segunda ejecución.
- La verificación física de datos reales desconocidos no puede inventarse. Podés completar y probar el software con datos controlados, dejando claramente identificados los registros reales que requieran conciliación. Eso no justifica dejar sin implementar el flujo de conciliación.

## 5. Casos obligatorios de la corrección de stock

Convertí estos escenarios en pruebas que ejerzan la lógica y la API contra PostgreSQL de prueba. Sumá los casos de borde que exija el diseño. Los números son de un único producto en la misma unidad.

| Caso | Resultado exigido |
| :--- | :--- |
| Saldo 10, pedido 4, entrada a producción | Saldo 6; cobertura 4 y faltante 0. Avances a Completado y Entregado conservan 6. |
| Cancelación previa a cualquier afectación | No cambia el saldo. |
| Recuperación total de las 4 respaldadas | De 6 a 10; reintegro real 4. |
| Recuperación parcial: 3 devueltas, 0 conservadas, 1 perdida | De 6 a 9; reintegro real 3. Reactivar y producir nuevamente 4 deja 5, porque hubo una pérdida anterior de 1. |
| Conservación parcial: 3 devueltas, 1 conservada, 0 perdidas | De 6 a 9. Al reactivar usando la conservada, se afecta demanda nueva 3 y el saldo queda 6. |
| Todo conservado para la misma orden | Cancelar no aumenta 6; reactivar usando las 4 no descuenta de nuevo. |
| Todo perdido/no utilizable | Cancelar no aumenta 6; reactivar demandando 4 nuevas deja 2. |
| Retroceso dentro del conjunto descontado | Completado → En Producción y Entregado → Completado no generan reintegros ni descuentos nuevos. |
| Saldo 4, demanda 6 | Sin confirmar: no cambia nada. Confirmado: saldo -2, cobertura 4, pendiente 2; Entregado rechazado. |
| Carga 1 sobre el caso anterior | Saldo -1 y pendiente 1; Entregado continúa rechazado. Nueva carga 1 deja saldo 0 y pendiente 0; puede entregarse sin otro descuento. |
| Saldo -2 por otra orden, nueva demanda 3 | El faltante nuevo es 3, no 5. No adjudicar el déficit previo a la nueva orden. |
| Cancelación con faltante: 4 respaldadas y 2 pendientes; devuelve 3 y pierde 1 | Desde -2: +2 por compromiso liberado y +3 por devolución real → saldo 3. No registrar 5 como unidades físicas devueltas. |
| Dos pedidos del mismo producto y una carga parcial | La carga respalda pendientes por prioridad estable sin duplicarse. Un pedido ya respaldado puede entregarse aunque el otro mantenga déficit. |
| Solicitud repetida, doble clic o confirmación antigua | Sin reintegro ni descuento duplicado; respuesta idempotente o conflicto verificable. |
| Cantidades negativas, superiores al saldo afectado, NaN, infinito, duplicación de productos o precisión excesiva | Rechazo sin cambios parciales, registros ni transacciones pendientes. |
| Edición de una orden retrocedida con trabajo conservado | No pierde el vínculo ni genera unidades libres por borrar/reinsertar filas. |
| Migración de una orden de situación incierta | Conserva saldo e historial; queda en revisión y no puede entregarse hasta conciliar. |
| Operaciones concurrentes sobre un producto | Consistencia, sin doble asignación, ni transacciones abiertas, ni bloqueos cruzados sin tratamiento. |

## 6. Fase B - Implementar las cinco consultas del Sprint 5

Usá las HU y mockups completos de las secciones 6 y 7 de `docs/sprint-5/cambios-informe-sprint5.md`. Implementá cada criterio. El resumen siguiente fija los puntos críticos y las rutas esperadas; podés ampliar respuestas sin romper contratos existentes.

Crear `/informes`, acceso en `Layout` y cinco vistas internas o pestañas. Mantener las restricciones por rol. No sustituir esta pantalla por enlaces al Dashboard o a los ABM existentes.

| HU / API | Requisitos específicos |
| :--- | :--- |
| HU25 · `GET /api/reports/orders` | Cliente, estado, fecha de registro/entrega, Desde/Hasta y situación Todos/Atrasados/Vencen hoy/Listos para entregar. Orden por entrega ascendente e ID. Mostrar número, cliente, fechas, estado, situación y acceso a ficha de lectura. Resumen filtrado completo de pedidos, atrasados, vencen hoy y listos; las categorías pueden superponerse. |
| HU26 · `GET /api/reports/critical-stock` | Productos e insumos activos con saldo <= mínimo. Filtros por tipo y nombre. Identidad compuesta por tipo e ID. Mostrar unidad, saldo, mínimo, diferencia `max(mínimo - saldo, 0)` y clasificación Faltante/Agotado/Crítico; igualdad con el mínimo incluida. Contadores por tipo, sin sumar unidades diferentes. No requiere período. |
| HU27 · `GET /api/reports/budgets` | Solo Admin. Período por registro de pedido. Seis estados actuales, con ceros donde falten datos. Contar y sumar desde cabecera, sin multiplicar por renglones o historial. Cantidad/importe de no cancelados y cancelados separados; promedio de no cancelados, cero si no hay. |
| HU28 · `GET /api/reports/requested-products` | Solo Admin. Período por registro de pedido, excluir actualmente cancelados. Filtro por producto, incluidos inactivos con historia. Agrupar por producto, sumar cantidades y subtotales históricos, contar pedidos distintos. Orden descendente por importe o cantidad, con desempate estable. Resumen de productos distintos e importe; no sumar cantidades de unidades heterogéneas. |
| HU29 · `GET /api/reports/stock-movements` | Período del movimiento, producto, tipo y usuario. Incluir todos los tipos pertinentes tras la corrección de stock, también liberaciones de compromiso si afectan el saldo. Fecha/hora, producto/unidad, tipo, cantidad con signo, saldo anterior/resultante, usuario, pedido y motivo. Orden fecha e ID descendentes. Conservar conteos sin diferencia y registros de productos inactivos. Variación neta solo para un producto específico. |

### Reglas comunes de consultas

- Fechas Desde y Hasta obligatorias para vistas por período, con valor inicial primer día del mes actual y hoy en Argentina. Validar fechas reales, orden del rango, IDs y valores de enumeración en backend.
- Extremos inclusivos sin perder registros al final del día. No depender de la zona horaria del host para cambiar el día del taller. No mezclar un DATE puro con conversiones UTC que lo desplacen.
- Atrasado: Pendiente, En Diseño o En Producción con entrega anterior a hoy. Completado es listo para entregar y puede tener retiro vencido; no se cuenta como atraso de producción.
- Vencen hoy: Pendiente, En Diseño, En Producción o Completado con entrega hoy.
- «Consultar» aplica filtros; los campos en edición no cambian los resultados aplicados ni la descarga hasta una nueva consulta. «Limpiar filtros» restaura valores y deja claramente identificado el resultado vigente o pendiente de consulta.
- Mostrar filtros aplicados y generación. Diferenciar carga, vacío y error. No presentar un resultado anterior como si fuera respuesta exitosa a una consulta fallida.
- Paginación de 10 registros, orden estable y reinicio al aplicar filtros. Preferir paginación de servidor para estas consultas; los resúmenes siempre abarcan todos los registros filtrados.
- Una respuesta de consulta debe incluir, con nombres consistentes, filas, total filtrado, paginación, resumen, filtros normalizados y fecha/hora de generación. No calcular agregados globales sumando la página visible en React.
- Consultas parametrizadas y columnas/ordenamientos por lista cerrada; sin SQL construido con identificadores arbitrarios del cliente.
- Exactitud decimal para importes y cantidades; evitar acumulaciones monetarias inexactas con flotantes. Formato de presentación argentino.
- Cliente/email/usuario/motivo ausente tiene un texto de sustitución comprensible; no ocultar filas por JOIN interno si el vínculo puede faltar.
- Los movimientos anteriores a la corrección se mantienen identificables; no presentarlos como recuperaciones físicamente verificadas si eso no consta.
- La disponibilidad de la ficha de lectura debe ser real: reutilizar o extraer el componente de detalle, o implementar navegación que abra esa orden. No dejar un botón «Ver ficha» que solo lleve al listado sin identificar el pedido.

## 7. Fase C - HU30: exportación completa a PDF

Implementar `GET /api/reports/:report/pdf`, con lista cerrada de los cinco tipos y controles de rol idénticos a sus consultas.

- Reutilizar la misma normalización de filtros, consultas y reglas de negocio para pantalla y PDF. Cambiar el formato de salida no debe cambiar la selección ni los cálculos.
- Exportar todas las filas filtradas en el mismo orden; ignorar paginación de pantalla. No establecer un límite silencioso ni truncar el archivo a los primeros registros.
- Generar con una lectura consistente del conjunto y sus agregados; usar una instantánea o transacción de lectura adecuada si se ejecutan varias consultas.
- La exportación consulta los datos actualizados con los filtros aplicados. Mostrar su propia hora de generación y avisar en la interfaz que puede diferir de la consulta previa por cambios posteriores.
- Incluir JYF Lab, nombre del informe, filtros y período o existencias actuales, generación, usuario emisor, detalle, resumen, unidades, aclaraciones y numeración de páginas.
- Resolver encabezados repetidos, filas de altura variable, nombres/motivos extensos, saltos y pie. Si una descripción es mayor que una página, permitir su continuación sin pérdida ni superposición. Mantener precisión y signos.
- PDFKit ya está disponible. Reutilizá la dependencia y corregí el diseño necesario; no supongas que el comprobante de orden individual resuelve tablas multipágina.
- Descargar con nombre identificable, `Content-Type` y `Content-Disposition` correctos. Manejar fallos antes y durante la generación sin responder JSON después de haber empezado un PDF como si fuera un archivo válido.
- Deshabilitar descarga sin consulta válida, durante carga, tras una consulta fallida o cuando no hay resultados. Si al regenerar ya no hay filas, informar sin descargar un PDF vacío o un JSON renombrado.
- Rechazar con 401/403 los accesos no autorizados y con 400 filtros/tipo inválidos. Validar en servidor aunque el botón esté oculto.
- Probar nombres con acentos y caracteres de los datos del taller. Inspeccionar visualmente los PDF generados de las cinco vistas y casos de varias páginas; no basta comprobar que el archivo existe.

## 8. Arquitectura y archivos

La estructura concreta queda a tu criterio, con estas obligaciones:

- Separar dominio de stock, acceso a consultas de informes y presentación PDF para evitar duplicar reglas en las rutas.
- Mantener las rutas existentes que utilizan otras pantallas. Ampliar contratos con validación y respuestas compatibles donde corresponda; actualizar los consumidores al agregar nuevos tipos de movimiento.
- Preservar nombres de estados, roles, verificación de cuenta, cookies de sesión y el tratamiento de 401 existente.
- Revisar bloqueos y orden de adquisición para todas las operaciones que comparten productos, órdenes y asignaciones. Una carga que asigna a varias órdenes no puede introducir un orden inverso de bloqueos respecto de cancelaciones/entradas a producción.
- Usar la misma conexión dentro de cada transacción, `ROLLBACK` en errores/rechazos y liberación en `finally`. Resolver conflictos de concurrencia con respuesta o reintento acotado y seguro.
- No convertir unidades para sumarlas sin una regla de negocio. No tocar consumo de `supplies` desde el flujo corregido de productos.
- Reutilizar `src/styles/ui.css`, componentes, hooks y utilidades. Mantener la adaptación a escritorio y tablet horizontal/vertical.
- No introducir infraestructuras externas, pagos, servicios de correo nuevos o un despliegue como requisito de esta entrega.

## 9. Datos, entorno y seguridad del trabajo

- Preservar los cambios ajenos y no utilizar reset/clean para despejar el repositorio.
- Leer configuración existente sin imprimir credenciales, tokens ni contenido sensible de `.env`. No publicar ni modificar secretos para facilitar una prueba.
- Crear respaldo comprobable antes de aplicar migraciones al entorno de trabajo con datos. Preferir desarrollar y verificar en una base aislada; proporcionar el comando de migración para el entorno real con su estado de ejecución claro.
- Los seeds y pruebas se ejecutan en una base/schema de prueba inequívoco, nunca sobre la base de trabajo por defecto. Agregar un control que impida ejecutar pruebas destructivas contra la base configurada para uso normal.
- No borrar pedidos, movimientos, clientes o usuarios existentes para hacer pasar una prueba. No alterar contraseñas reales para acceder a una demo.
- No lanzar correos reales durante las pruebas. Usar cuentas controladas y configuración de test para la autenticación necesaria.
- No hacer deploy, push remoto ni cambios sobre servicios externos por esta orden. Los commits locales del trabajo realizado sí están dentro del cierre previsto.

## 10. Verificación requerida

### 10.1. Pruebas automatizadas

Implementar pruebas necesarias para las reglas de stock y los contratos de consultas/PDF. Elegí herramientas compatibles y agregá comandos reproducibles; no simules con mocks todos los accesos a PostgreSQL en pruebas cuya finalidad es verificar transacciones y concurrencia.

Cubrir al menos:

- Casos de la sección 5, incluidas repeticiones, concurrencia, liberación del faltante y recuperación parcial.
- Bloqueo de Entregado por faltante de esa orden y autorización cuando ya fue respaldada aunque otro pedido tenga saldo pendiente.
- Base nueva y migración idempotente de base antigua con conciliación de datos desconocidos.
- Matriz de permisos por rol para JSON y PDF; 401 sin sesión y 403 donde corresponda.
- Rango de un día, límites de fin de día, fechas inválidas, Desde > Hasta, valores desconocidos e identificadores inválidos.
- Cancelados separados de presupuestos e ignorados en productos solicitados; productos inactivos conservados en consultas históricas.
- Totales de cabecera no duplicados por detalles o historial; subtotales históricos sin recalcular a precio actual.
- Igualdad de stock con mínimo, saldo negativo, unidades distintas y coincidencia entre resumen, total filtrado y filas.
- Más de una página en pantalla, mismo resumen al paginar y PDF con el conjunto completo.
- Nuevos tipos de movimiento, ausencia de usuario/orden, conteo de variación cero y motivos extensos.
- Cambio de filtros borrador sin consultar y manejo de errores/archivo que dejó de tener filas al regenerar.

### 10.2. Aplicación y presentación

- Ejecutar build del frontend y controles de lint apropiados. El ESLint actual usa entorno navegador para todos los JS; si se adapta al backend o a pruebas, configurar entornos/alcances correctos, no desactivar reglas indiscriminadamente ni convertir todo CommonJS a ESM para silenciar errores.
- Probar en navegador como Admin y Operador: stock, cancelación/retroceso/reactivación y bloqueo de entrega; después las cinco vistas y sus descargas.
- Revisar resoluciones de referencia 1006 × 601 y 601 × 1006, además de escritorio. Verificar filtros, tablas/tarjetas, campos por renglón, modales y botones accesibles.
- Revisar al menos un PDF por vista y un caso largo de varias páginas. Registrar qué archivos/casos se inspeccionaron y los problemas corregidos.
- Resolver errores introducidos antes de dar por terminada la tarea. No repetir baterías completas sin motivo después de pasar, salvo cambios posteriores que afecten lo verificado.

Si una herramienta de navegador o render no está disponible, intentar una alternativa local razonable. Diferenciar comprobación programática de revisión visual; no afirmar una revisión visual que no se pudo realizar. La ausencia de una herramienta no habilita a omitir la implementación de las funciones.

## 11. Documentación y Git

Crear o actualizar documentación suficiente para que Codex y Facundo puedan revisar el resultado sin reconstruir tu conversación:

- Decisiones técnicas definitivas del modelo de stock, campos, invariantes y ejemplos numéricos.
- Instrucciones de migración, respaldo, base limpia, idempotencia y conciliación de datos anteriores.
- Contratos de endpoints nuevos/ampliados, roles y códigos de error; cómo se regulariza cada faltante.
- Correspondencia entre HU25 a HU30, archivos y verificaciones realizadas.
- Comandos exactos de build/lint/tests y resultados observados, con límites reales.
- Actualización de la guía de cambios del informe académico para sustituir «pendiente de implementación» solo en funciones efectivamente terminadas. Conservar la cronología de Sprint 3/Sprint 4 y no modificar ni reexportar sus PDF como efecto colateral de programar.
- Guion breve de demostración: recuperación parcial, trabajo conservado, faltante y entrega bloqueada/regularizada, consultas y PDF.

Usar nombres claros dentro de `docs/sprint-5/`, por ejemplo `implementacion-stock-y-sprint5.md` y `verificacion-stock-y-sprint5.md`. Evitar copiar logs enormes o datos sensibles.

Registrar el avance en un archivo breve si el trabajo requiere varias sesiones, de forma que una compactación no lo reinicie. Al finalizar, crear commits locales con mensajes que describan los cambios implementados, evitando incluir cambios ajenos o credenciales. Verificar estado de Git y reportar los hashes. No hacer push remoto.

## 12. Condición de finalización y respuesta final

La tarea está terminada cuando:

- [ ] Migración y esquema soportan el modelo de stock sin borrar datos existentes.
- [ ] Cancelación y retroceso distinguen devolución, conservación, pérdida y liberación de compromisos.
- [ ] Reactivación y entrada a producción reutilizan correctamente trabajo conservado y no duplican efectos.
- [ ] Cargas/ajustes respaldan faltantes de pedidos y conservan trazabilidad.
- [ ] Entregado queda bloqueado en backend con faltantes o conciliación pendiente de esa orden.
- [ ] La interfaz permite operar el ciclo completo y conciliar los datos antiguos que lo requieran.
- [ ] HU25 a HU29 están implementadas con todos sus filtros, resúmenes, permisos y paginación.
- [ ] HU30 exporta las cinco consultas completas con el mismo criterio y PDF legible multipágina.
- [ ] Build, lint y pruebas requeridas fueron ejecutados con resultados reales; los fallos introducidos están resueltos.
- [ ] Las revisiones de interfaz y PDF se hicieron o se identificó con precisión una limitación externa que impidió alguna revisión.
- [ ] Documentación, guía académica y guion reflejan el resultado real.
- [ ] Cambios guardados en commits locales, con estado de Git informado.

No termines al completar solo la Fase A. Continuá con las consultas, los PDF y el cierre.

En la respuesta final indicá brevemente: qué quedó implementado, decisiones técnicas relevantes, pruebas y revisiones realmente realizadas, archivos principales, estado de migración de la base de trabajo, conciliaciones reales pendientes si las hubiera, y commits. Cualquier condición de finalización incumplida debe figurar como pendiente: no declares «todo terminado» si falta trabajo o una verificación requerida.
