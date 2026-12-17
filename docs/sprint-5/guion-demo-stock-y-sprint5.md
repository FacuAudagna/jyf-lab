# Sprint Review — Demo individual del Sprint 5

**Proyecto:** JYF Lab. **Expositor:** Facundo Audagna. **Duración objetivo:** 11 min 30 s, con margen hasta 12 min. **Entrega:** Parcial 2, documentación del proyecto y video funcional del Sprint 5.

Esta versión reemplaza el guion corto anterior. Facundo participa y habla como único integrante. El guion describe una grabación por realizar; no certifica un ensayo ni una nueva ejecución de pruebas.

## 1. Enfoque

Mostrar una secuencia coherente: **registrar un pedido → producirlo → completarlo → entregarlo → consultar su información y sus movimientos en los informes → descargar el PDF**. Complementar con un faltante y su regularización, y con una cancelación de recuperación parcial.

Pedidos corresponde a HU19–HU24, desarrolladas previamente y corregidas antes de implementar los informes. Los listados, informes y PDF del Sprint 5 corresponden a **HU25–HU30**. Explicar esa relación sin presentar todo Pedidos como una funcionalidad creada durante este sprint.

Dedicar aproximadamente 6 min 30 s a los informes, PDF y permisos. Las operaciones transaccionales muestran el origen de los datos que después se consultan. Evitar una presentación teórica extensa y un recorrido por los archivos del código.

## 2. Preparación — fuera del video

### Base y sesiones

Utilizar **`jyf_lab_demo`**, separada de la base de trabajo. El script recrea esa base: ejecutarlo antes del ensayo y volver a ejecutarlo antes de la toma definitiva si se quiere recuperar el estado inicial. No ejecutarlo durante la grabación ni trasladar sus datos a la base de trabajo.

En PowerShell, desde la raíz del proyecto, con el backend de demostración detenido:

```powershell
Set-Location .\server
node scripts/seed-demo.js
$env:DB_NAME = 'jyf_lab_demo'
npm start
```

En otra terminal, desde la raíz del proyecto:

```powershell
npm run dev
```

El backend usa el puerto 3001 y Vite redirige allí `/api`. Comprobar que ese puerto no esté atendido por otra instancia conectada a la base de trabajo. Usar la dirección que muestre Vite. No modificar `server/.env` para la grabación.

`DB_NAME` queda configurada en la terminal del backend. Cerrar esa terminal al terminar; no iniciar luego el servidor de trabajo en esa misma sesión sin quitar primero esa variable.

| Sesión | Cuenta demo | Clave | Uso |
| :--- | :--- | :--- | :--- |
| Ventana normal | `admin@demo.local` | `demo1234` | Pedido, cargas e informes completos. |
| Ventana privada separada | `operador@demo.local` | `demo1234` | Comprobar las tres vistas permitidas. |

Dejar ambas sesiones abiertas antes de grabar, en ventanas separadas para no reemplazar la cookie del Administrador al ingresar como Operador. Las cuentas son exclusivas de la base demo. No hace falta mostrar las contraseñas ni el inicio de sesión.

### Casos preparados

Estos números corresponden a una base demo recién recreada. Si ya se modificó, restaurar el escenario o localizar las órdenes por producto y situación. No improvisar ajustes sobre datos reales.

| Caso | Estado inicial relevante | Uso |
| :--- | :--- | :--- |
| Pedido nuevo durante el video | Estudio Creativo; 2 Banner Roll-Up; entrega futura. | Flujo completo; total $70.000 con el precio demo de $35.000. Anotar el número asignado. |
| ORD-00001 | Cancelada: 3 banners devueltos y 1 no utilizable. | Recuperación parcial y movimientos −4 / +3. |
| ORD-00002 | En Diseño; 3 talonarios conservados para esa misma orden. | Reserva si queda tiempo; no integra el recorrido principal. |
| ORD-00003 | Completado; 6 packs de folletos, 2 pendientes; saldo −2. | Bloqueo de entrega, carga real de 5, saldo final 3 y entrega habilitada. |
| ORD-00024 | Datos anteriores simulados con conciliación pendiente. | Referencia opcional; no conciliar en el recorrido principal. |

El Banner tiene saldo 9 después de la cancelación parcial preparada. El pedido nuevo de 2 deja 7 al entrar en producción y conserva 7 al completar y entregar, si no hubo otras operaciones durante el ensayo.

Las órdenes reales ORD-00098, ORD-00101 y ORD-00102 no se utilizan ni se concilian para preparar esta demo.

### Ensayo previo

- Ejecutar el recorrido con los datos demo; si aparece un error inesperado, resolverlo antes de grabar. No marcar este ensayo como realizado sin ejecutarlo.
- Para los informes por período, usar desde el primer día del mes hasta el día de grabación. En Seguimiento elegir **fecha de registro**, para incluir el pedido nuevo aunque su entrega sea futura. Si se graba otro día o mes, revisar los rangos: los movimientos del script tienen la fecha en que se recreó la base.
- Comprobar que Movimientos tenga más de 10 resultados y que su PDF ocupe varias hojas. Así se puede demostrar que no exporta solo la página visible y que repite encabezados.
- Comprobar dónde se descarga y cómo se abre el PDF. Cerrar los de ensayos anteriores y abrir durante la toma el recién generado.
- Ensayar una vez con cronómetro. Los tiempos siguientes incluyen clics, lectura y navegación; no son tiempos de narración continua.
- Capturar pantalla y voz con texto legible, ocultando notificaciones y datos personales. La consigna compartida no exige cámara; tu participación se evidencia con la voz durante la demo.

## 3. Recorrido cronometrado

| Tiempo | Contenido | Relación con las HU |
| :--- | :--- | :--- |
| 00:00–00:30 | Presentación y alcance. | Contexto del Sprint 5. |
| 00:30–02:00 | Alta y flujo completo del pedido. | HU19–HU23; datos para los informes. |
| 02:00–03:15 | Faltante, bloqueo y carga real. | Correcciones de HU22–HU23. |
| 03:15–04:00 | Cancelación con recuperación parcial. | HU24. |
| 04:00–05:10 | Seguimiento de pedidos. | HU25. |
| 05:10–05:55 | Stock crítico. | HU26. |
| 05:55–06:50 | Presupuestos y validación de fechas. | HU27. |
| 06:50–07:40 | Productos solicitados. | HU28. |
| 07:40–08:35 | Movimientos de stock. | HU29. |
| 08:35–09:50 | Filtros aplicados y PDF completo. | HU30. |
| 09:50–10:30 | Permisos del Operador. | Acceso por rol. |
| 10:30–11:30 | Ajustes al plan, decisiones y cierre. | Sprint Review. |

## 4. Qué mostrar y qué decir

Los textos entre comillas son una propuesta para hablar con naturalidad, no una lectura obligatoria. No afirmar que se mostró algo si se omitió durante la toma.

### 00:00–00:30 — Presentación

**Pantalla:** inicio o Pedidos, con sesión de Administrador iniciada.

> Soy Facundo Audagna, único integrante del proyecto JYF Lab. Es un sistema para organizar pedidos de un taller gráfico, sus productos y su stock. En el Sprint 5 desarrollé cinco vistas de consulta y su exportación a PDF, correspondientes a HU25 a HU30. Voy a mostrar un pedido completo y cómo sus operaciones se reflejan en esos informes, junto con las correcciones de stock que hice antes de implementarlos.

### 00:30–02:00 — Flujo transaccional completo

**Acciones:**

1. En Pedidos, abrir el alta. Intentar guardar sin cliente para mostrar la validación. Completar después los campos necesarios.
2. Elegir Estudio Creativo y entrega futura. El alta empieza sin productos y con total $0,00. En «Buscar producto», escribir «banner», pulsar «Elegir» en Banner Roll-Up, indicar 2 en «Cantidad» y revisar el subtotal a agregar ($70.000, todavía fuera del total). Pulsar «Agregar al pedido», mostrar el total calculado y guardar.
3. Anotar el número asignado; abrir su ficha para identificar cliente, detalle y total.
4. Avanzar por **Pendiente → En Diseño → En Producción → Completado → Entregado**, sin saltarse estados. Mostrar el historial resultante.
5. Señalar la afectación de 2 unidades al entrar en producción. Si la ficha no muestra ambos saldos, comprobar 9 → 7 en el historial de Productos o después en HU29, en lugar de afirmar que se ven allí.

> El pedido necesita cliente y fecha de entrega. Al elegir el producto y la cantidad, el sistema calcula el importe: dos banners suman setenta mil pesos en estos datos de demostración. Las etapas se avanzan en orden y quedan registradas. La afectación ocurre al entrar en producción; completar y entregar no vuelven a descontar ni devuelven stock. Este flujo corresponde a las HU transaccionales anteriores y genera los datos que ahora voy a consultar desde los informes nuevos.

**Debe verse:** pedido creado durante la toma y Entregado, con detalle e historial. No sustituirlo por una orden ya terminada.

### 02:00–03:15 — Faltante y regularización

**Acciones:** abrir ORD-00003, Completado, mostrar sus 2 packs pendientes y el bloqueo de Entregado. Si la acción está deshabilitada, mostrar el aviso sin prometer una confirmación que la pantalla impide. En Productos, ubicar Folletos, saldo −2, y registrar **carga real de 5**, referencia «Ingreso verificado para demostración». Mostrar vista previa −2 → 3 y cobertura de 2. Volver, actualizar el detalle y entregar la orden.

> Esta orden se había completado usando la excepción de avanzar con faltante. Eso permite continuar el trabajo, pero no entregarlo sin disponibilidad verificada. El control es por pedido. Menos dos representa compromisos pendientes, no productos físicos negativos. Ahora simulo un ingreso real de cinco packs: dos cubren el compromiso y quedan tres libres. La cobertura no vuelve a descontar el pedido; una vez resuelto el faltante, puedo entregarlo.

La carga es una operación simulada en la base demo. No implica que se haya recibido mercadería real del taller.

### 03:15–04:00 — Recuperación parcial

**Acciones:** abrir ORD-00001 y mostrar el tratamiento: 3 devueltas, 0 conservadas y 1 no utilizable. Mostrar la afectación −4 y el reintegro +3 en la ficha o el historial del Banner. No intentar cancelar de nuevo una orden ya cancelada.

> Una corrección solicitada fue evitar que cancelar significara devolver todo automáticamente. Se afectaron cuatro unidades, pero solo tres quedaron disponibles para reutilizar: el reintegro es de tres. La restante no genera existencias. También se pueden conservar unidades para esa misma orden; al reactivarla se confirma cuáles sirven y esas no se descuentan otra vez. El motivo de cancelación es recomendado y opcional, con advertencia si está vacío o es muy corto.

Este bloque muestra una operación preparada y sus efectos. Las operaciones realizadas en vivo son el pedido nuevo y la regularización del faltante.

### 04:00–05:10 — HU25: Seguimiento de pedidos

**Acciones:** abrir Informes → Seguimiento. Consultar el mes por fecha de registro, sin restringir estado. Localizar el pedido nuevo mediante el cliente y abrir «Ver ficha». Mostrar después una consulta de Atrasados y sus indicadores. Volver a una consulta amplia si se quiere señalar la paginación.

> HU25 permite consultar pedidos por cliente, estado, período y situación. Recupero el pedido que acabo de entregar y abro su ficha sin editarlo desde el informe. Atrasados localiza trabajos con fecha vencida; uno completado pendiente de retiro se distingue de un atraso de producción. La pantalla presenta diez filas por página, pero los indicadores se calculan sobre todo el resultado filtrado, no solamente sobre las diez filas visibles.

**Criterios visibles:** filtros, consulta explícita, ficha de solo lectura, situaciones y resumen completo.

### 05:10–05:55 — HU26: Stock crítico

**Acciones:** consultar Stock crítico. Señalar Papel ilustración agotado, Tinta magenta igual al mínimo y Lona frontlit por debajo, utilizando los valores que muestre la pantalla. Los folletos regularizados pueden haber dejado de aparecer.

> HU26 reúne productos e insumos activos que están en el mínimo o por debajo. La igualdad también cuenta. Distingue un saldo negativo, un ítem agotado y uno positivo que necesita reposición. Cada cantidad conserva su unidad: no sumo hojas, mililitros y metros cuadrados. Consultar insumos acá no significa que se haya implementado su consumo automático por pedido; ese alcance continúa pendiente.

### 05:55–06:50 — HU27: Presupuestos por período

**Acciones:** consultar el mes, mostrar los seis estados, los cancelados separados y el promedio. Cambiar Desde a una fecha posterior a Hasta, consultar y mostrar el error. Restablecer el período válido.

> HU27 está reservado al Administrador. Agrupa por estado actual y mantiene con cero los estados sin pedidos. Los cancelados aparecen separados de los importes y del promedio principal. Cada pedido cuenta una vez aunque tenga varios productos. Se usan los importes históricos guardados, no los precios actuales del catálogo. Esto es presupuesto registrado, no facturación ni dinero cobrado. Un período inválido se informa y no produce una consulta válida con esas fechas.

### 06:50–07:40 — HU28: Productos solicitados

**Acciones:** consultar el mismo período. Señalar Banner Roll-Up, cantidad e importe; mostrar el ordenamiento y, si se ubica rápidamente, Cuadernos Corporativos como producto inactivo con historia.

> HU28 analiza la demanda en pedidos que actualmente no están cancelados. Suma subtotales históricos, cuenta pedidos distintos y permite ordenar por importe o cantidad. El pedido que agregué participa con dos banners y su importe registrado. La baja posterior de un producto no borra su historia. Cada cantidad lleva su unidad, sin una suma general de packs, unidades y metros cuadrados.

Si no se encuentra el producto inactivo en el tiempo previsto, explicar la regla sin afirmar que se mostró su fila.

### 07:40–08:35 — HU29: Movimientos de stock

**Acciones:** consultar movimientos del mes. Filtrar Folletos para mostrar carga +5 y cobertura de 2 con variación de saldo 0; ubicar la orden relacionada. Mostrar variación neta para un solo producto. Volver a Todos los productos y Todos los tipos, y consultar para preparar el PDF.

> HU29 permite rastrear fecha, producto, tipo, usuario, pedido, motivo y saldos. La carga aumenta cinco y la cobertura asigna dos al pedido sin volver a cambiar el saldo. La liberación de un faltante tampoco es lo mismo que devolver unidades físicas. La variación neta se informa para un solo producto, evitando mezclar unidades. El historial es de solo lectura y no reconstruye movimientos anteriores que nunca se registraron.

### 08:35–09:50 — HU30: PDF y filtros aplicados

**Acciones:**

1. Con la consulta amplia aplicada, señalar que hay más de 10 registros y la pantalla muestra una página.
2. Cambiar tipo a Carga **sin Consultar** y mostrar el aviso: resultado y descarga siguen usando la última consulta aplicada. Restaurar a Todos o dejar visible el aviso explicando su alcance.
3. Descargar y abrir el PDF recién generado. Mostrar título, filtros, fecha, emisor y resumen.
4. Pasar a la segunda hoja y a la última: encabezados repetidos, numeración y registros que exceden las diez filas visibles.

> HU30 exporta las cinco vistas con sus permisos. Incluye todo el resultado de los filtros aplicados, no solo la página visible. Cambiar un selector sin consultar no cambia silenciosamente qué exporto. El PDF identifica filtros, usuario, fecha y resúmenes, con encabezados y numeración en cada hoja. Al descargar se consultan otra vez los datos vigentes: si hubo operaciones desde la consulta, puede haber diferencias. Se conservan los filtros, pero no se promete una captura inmutable de pantalla.

El PDF debe tener varias páginas; comprobarlo durante el ensayo. No mostrar un archivo anterior como si se hubiera generado en la toma.

### 09:50–10:30 — Permisos

**Acciones:** pasar a la ventana privada ya iniciada como Operador y abrir Informes. Mostrar Seguimiento, Stock crítico y Movimientos. Regresar al Administrador solo si hace falta para cerrar.

> El Operador dispone de tres vistas. Presupuestos y Productos solicitados son del Administrador. La restricción también se valida en el servidor para consultas y PDF; no depende solo de ocultar botones. Acá muestro la diferencia de interfaz; las denegaciones directas están cubiertas por pruebas automáticas. Las cargas y conciliaciones también corresponden al Administrador.

No presentar la ausencia de un botón como evidencia visual de una respuesta 403. Mostrar una solicitud directa es opcional: ensayarla antes y reservar tiempo si se incorpora.

### 10:30–11:30 — Ajustes, decisiones y cierre

**Pantalla:** Informes o la ficha del pedido nuevo, sin diapositivas extensas.

> Planifiqué HU25 a HU30 con una estimación inicial de treinta y dos horas para listados, informes y PDF. Antes resolví las observaciones de stock: motivo opcional, reintegro según recuperación real, conservación para una orden y faltantes controlados por pedido. Fue trabajo adicional; las treinta y dos horas no son una medición del tiempo real ni incluyen ese ajuste.
>
> Decidí separar disponibilidad de productos del consumo de materias primas, conservar importes históricos y compartir las reglas de consulta y permisos entre pantalla y PDF. También protegí las operaciones de stock para que un reintento no duplique su efecto. En el último cierre documentado aprobaron cincuenta pruebas, además de lint y compilación.
>
> Quedan la conciliación física de tres órdenes anteriores de la base de trabajo y la prueba en la tablet física: no se resuelven usando datos demo. Mostré un pedido completo, sus validaciones, los cinco informes y la exportación. Soy Facundo Audagna y esta fue la demo del Sprint 5 de JYF Lab.

No afirmar que las 50 pruebas se ejecutaron el día de grabación si no se volvieron a ejecutar. Se cita el último resultado documentado y revisado.

## 5. Correspondencia con la consigna

| Requisito | Evidencia prevista |
| :--- | :--- |
| Presentar el proyecto | Primeros 30 segundos con la app visible. |
| Flujo transaccional completo | Pedido creado y avanzado desde Pendiente hasta Entregado; luego consultado en los informes. |
| Reglas y validaciones | Cliente obligatorio, importe, estados secuenciales, entrega bloqueada, cobertura real, reintegro parcial, fechas inválidas y permisos. |
| Relación con HU y aceptación | Nombrar HU25–HU30 en sus vistas y relacionarlas con filtros, indicadores, históricos, auditoría y exportación; distinguir las HU transaccionales anteriores. |
| Ajustes al plan | Correcciones de stock previas a los informes, explicadas en sus casos y al cerrar. |
| Decisiones | Disponibilidad neta, históricos, consultas compartidas con PDF, permisos en servidor y protección contra duplicados. |
| Participación de todos | Facundo presenta y narra como único integrante. |
| Duración de 10–12 minutos | Objetivo 11:30, a confirmar mediante ensayo. |

## 6. Ajustes de duración

Si el ensayo supera 12 minutos, recortar primero la búsqueda del producto inactivo y la explicación adicional de unidades conservadas. Comprimir navegación y evitar repetir botones comunes. Mantener el flujo completo, los cinco informes, validación de fechas, faltante, PDF y permisos.

No agregar al recorrido principal conciliación, reactivación completa, conteo, lectura del código ni ejecución de toda la batería. Son casos de reserva o evidencia complementaria; no hace falta mostrar cada variante en un único video.

Si queda por debajo de 10 minutos, ampliar la explicación de un resultado concreto y su correspondencia con una orden o movimiento. No completar el tiempo con teoría extensa.

## 7. Antes de entregar

- Confirmar duración aproximada de 10–12 minutos, audio entendible y texto legible.
- Comprobar que se vean el pedido completo, las cinco vistas y el PDF realmente generado.
- Probar el enlace del video desde una sesión sin acceso del propietario, con permisos para que lo vea la profesora.
- Cuando se incorpore al informe, identificarlo como **Demo del Sprint 5 — Parcial 2**, conservando el enlace anterior del Sprint 4 como evidencia distinta. La edición del informe queda para cuando lo indique Facundo; este guion no lo modifica.

## Fuentes

- Consigna de Sprint Review compartida por Facundo el 08/11/2026.
- `server/scripts/seed-demo.js`: casos y datos preparados.
- `src/pages/Pedidos.jsx`, `src/pages/Productos.jsx`, `src/pages/Informes.jsx`: acciones y vistas.
- `implementacion-stock-y-sprint5.md`: alcance y reglas.
- `verificacion-stock-y-sprint5.md` y `revision-codex-sprint5.md`, sección 9: resultados y límites del último cierre.
