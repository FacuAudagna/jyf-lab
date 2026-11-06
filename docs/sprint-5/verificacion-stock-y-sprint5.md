# Verificación - Corrección de stock y Sprint 5

**Fecha de ejecución:** 05/11/2026 · Entorno: Windows 11, Node 24.11.1, PostgreSQL 17.9 (puerto 5433).

Se distingue comprobación programática (pruebas automáticas, extracción de texto) de revisión visual (capturas de pantalla y PDF renderizados).

## 1. Comandos y resultados

| Comando | Dónde | Resultado observado |
| :--- | :--- | :--- |
| `npm test` | `server/` | Tras C5: 50 pruebas, 50 OK, 0 fallos. (C1-C4: 47/47; primera entrega: 35/35.) |
| `npx eslint .` | raíz | Sin errores (frontend con entorno navegador; `server/**` con entorno Node/CommonJS). Antes de esta entrega había 97 errores, todos por aplicar el entorno navegador al backend. |
| `npx vite build` | raíz | Build correcto. |
| `npm run migrate` | `server/` | Base de trabajo: aplicada una vez; segunda ejecución «Sin migraciones pendientes». |

### Base de pruebas

Las pruebas usan `jyf_lab_test` (configurable con `TEST_DB_NAME`). `tests/helpers/env.js` rechaza cualquier base que no termine en `_test` o que coincida con `DB_NAME` de `server/.env`, fija un secreto JWT de prueba y vacía la configuración SMTP (no se envían correos). Cada archivo recrea el esquema `public` de esa base. `migration.test.js` usa además `jyf_lab_schema_test`. Ejecutan contra PostgreSQL real, sin mocks.

## 2. Cobertura de las pruebas

**`tests/stock.test.js` (20):** todos los casos de la sección 5 de la orden: avance 10→6 y conservación hasta Entregado; cancelación sin afectación; recuperación total, parcial (3/0/1 → 9 → reactivar 5), conservación parcial (3/1/0 → 9 → reactivar 6), todo conservado, todo perdido; decisión obligatoria sobre conservadas; retrocesos internos sin movimientos; retroceso desde Entregado con confirmación del taller; saldo 4/demanda 6 (sin confirmar nada cambia; confirmado -2; entrega rechazada con `ORDER_STOCK_UNRESOLVED`; cargas 1+1 regularizan y permiten entregar sin otro descuento); déficit previo -2 con nueva demanda 3 (faltante 3); cancelación con faltante (+2 liberación +3 reintegro = 3); dos pedidos y carga parcial con prioridad estable; conteo `F - P`; solicitud repetida con `request_id`, doble clic simultáneo (200 + 409 `STALE_ORDER_STATE`) y «Avanzar igual» con versión vieja; cantidades negativas, superiores, `abc`, `Infinity`, `1.234`, `1e1`, renglones duplicados o ajenos (400, sin cambios ni transacciones `idle in transaction`); edición conservando el vínculo con conservadas y liberación; permisos (operador sin carga ni conciliación, 401 sin sesión); concurrencia de 4 entradas a producción + 2 cargas y de cancelaciones + carga sobre el mismo producto sin bloqueos cruzados ni doble asignación.

**`tests/migration.test.js` (3):** base del Sprint 4 (`tests/fixtures/schema-sprint4.sql`) con datos históricos migrada dos veces: saldos, movimientos, órdenes y renglones idénticos; movimientos previos marcados `legacy`; una orden reconstruida, dos en revisión. Base nueva desde `schema.sql` equivalente en columnas y restricciones y sin migraciones pendientes. Orden incierta: entrega y cancelación bloqueadas, 403 al operador, 400 por cantidad inválida, conciliación del administrador con descuento auditado y cobertura, luego entrega.

**`tests/reports.test.js` (12):** matriz de roles JSON y PDF (401/403/200), 400 por tipo inválido; fechas faltantes, inexistentes, formato incorrecto, Desde > Hasta, enumeraciones e ids inválidos o inexistentes. HU25: orden, situaciones superpuestas, retiro vencido no contado como atraso, cliente ausente, rango de un día con 23:59:59 incluido y 00:00 del día siguiente excluido, filtro por entrega, 23 registros en 3 páginas con resumen constante y PDF con las 23 filas. HU26: igualdad con el mínimo, negativo/agotado/crítico, inactivos excluidos, identidad tipo+id, filtro literal `100%`, vacío y PDF 409. HU27: seis estados con ceros, sin duplicar por renglones ni historial, cancelados aparte, promedio, período vacío. HU28: subtotales históricos, cancelados excluidos, inactivos incluidos, orden y desempate. HU29: tipos `cobertura` y `liberacion`, conteo cero, usuario/orden/motivo ausentes, producto inactivo, variación neta solo con producto, filtro «sin usuario». HU30: 60 filas con nombres extensos y acentos en ≥ 3 páginas, `REPORT_EMPTY` en JSON, y que consultar/descargar no cambia datos.

**`tests/regression-codex.test.js` (10), `tests/migration-duplicates.test.js` (1), `tests/migration-002.test.js` (1):** regresiones de la revisión de Codex, escritas antes de corregir y verificadas fallando con el código anterior (9 de 11 casos fallaban; los 2 restantes son controles: claves distintas y error previo al commit).
- C1: Entregado → Completado → Cancelado y Entregado → En Producción → Pendiente: devolver o conservar sin confirmación se rechaza sin cambios de saldo, movimientos, estado ni eventos; con confirmación, un único evento de devolución declarada; descartar no la exige; conservar con confirmación y liberar después; nuevo ciclo sin entrega no la exige y una nueva entrega vuelve a exigirla.
- C2: la misma carga con la misma clave, secuencial y con 3 envíos concurrentes, aplica una sola vez y una sola cobertura; claves distintas aplican ambas; el reintento de un conteo no vuelve a aplicarse después de que otra orden tomó unidades; un error previo al commit no guarda éxito.
- C3: replay válido; la misma clave en otra orden, otro tipo de operación, otro contenido, otro actor, otro producto, otra cantidad y entre Pedidos y Productos → 409 `REQUEST_ID_CONFLICT` sin cambios y sin devolver la orden original.
- C4: base anterior con dos órdenes con renglones repetidos y precios históricos distintos; migraciones 001+002 una vez y luego sin cambios; operador 403; conciliación por renglón del Admin, entrega sin duplicar existencias; orden Pendiente con duplicados conciliada y llevada a producción con el disponible repartido entre renglones (faltante 0 y 2); detalle comercial idéntico al inicio.
- Migración 002 sobre una base con la 001 ya aplicada: marca como entregadas solo las unidades de la orden entregada y retrocedida, no altera saldos ni movimientos, segunda ejecución sin cambios.

**`tests/migration-003.test.js` (3), C5:** historial «entrega → retroceso → cancelación → reactivación directa en Completado». (1) Base con la 001 y la 002 aplicadas y el estado erróneo reproducido: la 003 corrige solo ese renglón (`delivered_qty` 4 → 0), conserva la entrega legítima de otra orden que se entregó de nuevo, y deja idénticos saldos, movimientos, detalle comercial, historial y eventos; segunda ejecución sin cambios. (2) Cancelar el ciclo nuevo con las 4 devueltas es aceptado sin confirmar devolución, no crea evento de devolución declarada y el saldo pasa de 6 a 10; la orden con entrega legítima sigue exigiéndola. (3) Mismo historial en conciliación pendiente: la conciliación no marca el ciclo nuevo como entregado. Verificado que con el predicado anterior las tres fallan.

## 3. Revisión visual de PDF

Generados desde la base demo y desde una base de prueba con un motivo de ~8.400 caracteres y 40 filas adicionales; renderizados a PNG con PyMuPDF e inspeccionados:

| Archivo | Páginas | Revisado |
| :--- | :--- | :--- |
| `jyf-seguimiento-pedidos` | 2 | Encabezado repetido, «(continuación)», nombres largos con «» y ñ en varias líneas, resumen, aclaraciones, «Página X de Y». |
| `jyf-stock-critico` | 1 | Unidades por ítem, negativos, «igual al mínimo», faltante de pedidos. |
| `jyf-presupuestos-periodo` | 1 | Seis estados, importes con formato argentino, cancelados aparte. |
| `jyf-productos-solicitados` | 1 | Producto inactivo identificado, cantidades con unidad. |
| `jyf-movimientos-stock` (demo) | 3 | Signos, «asigna 1» en cobertura, usuario/orden en dos líneas. |
| `jyf-movimientos-stock` (caso largo) | 13 | La fila de ~8.400 caracteres ocupa 6 páginas: las 1.260 palabras del motivo aparecen completas y en orden (verificación por extracción de texto); las 40 filas cortas presentes. |

**Problema detectado y corregido:** una fila de 3 líneas se partía 2+1 entre páginas; ahora solo se parten filas más altas que una página completa.

## 4. Revisión en navegador

Chrome con la base demo `jyf_lab_demo` (backend `DB_NAME=jyf_lab_demo node index.js`, Vite en 5173), como Admin y como Operador:

- Cancelación de una orden En Producción: errores junto a cada renglón con distribución incompleta; con 2/0/1 y 0/1/0 el mensaje distingue devuelto, conservado y no utilizable; la fila muestra «Conservadas 1».
- Reactivación con decisión sobre conservadas: reutiliza sin nuevo descuento.
- Entrega de una orden con faltante: bloqueo con detalle y botón deshabilitado. Carga de 5 en Productos con vista previa (-2 → 3, respalda 2) y aviso de cobertura; historial con «Cobertura de faltante · asigna 2».
- Conciliación de una orden marcada (Admin) registrada; el Operador no ve la acción y su cancelación queda bloqueada con aviso.
- Informes: cinco vistas sin errores de consola; filtros sin consultar con aviso y resultado previo intacto; Desde > Hasta con error junto al campo; «Ver ficha» abre la ficha de solo lectura; estado vacío con PDF deshabilitado; descarga PDF (interceptada para no guardar archivos) con nombre `jyf-seguimiento-pedidos-2026-11-05.pdf` y aviso de 5 registros. Operador: solo tres vistas; URL directa a presupuestos muestra la primera vista; API JSON y PDF devuelven 403.
- Resoluciones: escritorio 1920 × 911. La ventana de Chrome no se pudo redimensionar (maximizada), por lo que 1006 × 601 y 601 × 1006 se revisaron cargando la app en un iframe de ese tamaño en el mismo origen (mismo CSS y media queries). Sin desborde de página en ambas orientaciones; la tabla de movimientos (8 columnas) usa el scroll interno de la tarjeta en horizontal y tarjetas en vertical.

**Problemas detectados y corregidos durante la revisión:** búsqueda de Pedidos que mostraba una respuesta anterior llegada tarde (control de secuencia); N.º de orden partido en Informes; pestañas de Informes con scroll horizontal (ahora envuelven); tabla de distribución con columna oculta tras el scroll en vertical (ahora entra completa); columna «Detalle» del historial demasiado angosta; selector de conciliación alineado a la derecha.

**Límite:** la revisión de tablet fue por emulación de viewport en escritorio, no en el dispositivo Galaxy Tab A11.

### Revisión en navegador de las correcciones (05/11/2026, posterior)

Base demo recreada; Chrome en escritorio:
- C1: una orden entregada retrocedida a Completado muestra en la cancelación la casilla de devolución con las unidades entregadas; sin marcarla el servidor rechaza con el mensaje junto al formulario; marcada, cancela y devuelve.
- C2: la carga desde Productos envía `request_id`; reenviar exactamente ese cuerpo devolvió `idempotent_replay` y el saldo siguió en 11. Se corrigió el doble punto del mensaje («unid..»).
- C4: una orden histórica con dos renglones del mismo producto (12.000 y 11.000) muestra ambos en «Conciliar inventario»; conciliados con descuento ahora, el saldo pasó de 10 a 5 y los precios y subtotales quedaron intactos.

## 5. Datos de demostración

`cd server && node scripts/seed-demo.js` recrea `jyf_lab_demo` (rechaza otra base que no termine en `_demo`/`_test` o que sea la de trabajo) ejecutando los flujos reales por la API. Cuentas solo de esa base: `admin@demo.local` y `operador@demo.local`, clave `demo1234`. Para usarla: `DB_NAME=jyf_lab_demo node index.js`.

## 6. Base de trabajo

Migración 001 aplicada el 05/11/2026 (respaldo `jyf-lab-db-antes-migracion-001-20261105-223846.dump`) y Migración 002 aplicada después de las correcciones (respaldo `jyf-lab-db-antes-migracion-002-20261105-230946.dump`, restauración comprobada, ensayo doble en copia). Ambas sin cambios en saldos, órdenes, renglones ni movimientos.

Migración 003 (C5): respaldo `jyf-lab-db-antes-migracion-003-20261105-232444.dump` con restauración comprobada, ensayo en copia y aplicación a `jyf-lab-db`; corrigió 0 renglones (la base real no tenía órdenes afectadas) y dejó idénticos órdenes (6), renglones (10), saldo total (64), movimientos (0), eventos (3) e historial (19).

## 7. Pendientes reales

- **Conciliación de ORD-00098, ORD-00101 y ORD-00102** en la base de trabajo: requiere verificación física de Facundo (qué unidades existen y si el saldo ya las descontó). Hasta entonces no se pueden entregar, cancelar desde producción ni retroceder a estados previos.
- Prueba en el dispositivo físico de referencia.
