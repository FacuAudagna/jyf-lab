# Guion de la Demo – Sprint 4: ABM Transaccional de Pedidos

**Proyecto:** JYF Lab · **Materia:** Práctica Profesionalizante III · **Presenta:** Facundo Audagna (único integrante)
**Duración objetivo:** 11 minutos (rango pedido: 10 a 12)

La consigna pide mostrar un flujo transaccional completo, las reglas de negocio y validaciones, la relación con las HU y sus criterios, los cambios respecto de lo planificado y las decisiones tomadas. El guion sigue **un solo pedido de punta a punta** (la orden nueva ORD-00105) y usa los pedidos que ya existen para mostrar los casos que el flujo principal no cubre.

---

## 1. Preparación antes de grabar

### 1.1. Respaldo de la base
La demo modifica datos (crea una orden, mueve stock, cancela y reactiva). Hacer un respaldo antes del ensayo y restaurarlo antes de la grabación final, así se graba con los mismos datos:

```powershell
# Respaldo (pide la contraseña de PostgreSQL)
& "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe" -h localhost -p 5433 -U postgres -F c -f "$HOME\Desktop\jyf-backup-demo.dump" jyf-lab-db

# Restauración (vuelve la base al estado del respaldo)
& "C:\Program Files\PostgreSQL\18\bin\pg_restore.exe" -h localhost -p 5433 -U postgres -d jyf-lab-db --clean --if-exists "$HOME\Desktop\jyf-backup-demo.dump"
```

Si el servidor del puerto 5433 es el de PostgreSQL 17, cambiar `18` por `17` en la ruta.

### 1.2. Estado esperado de los datos al empezar

| Orden | Cliente | Estado | Uso en la demo |
| :--- | :--- | :--- | :--- |
| ORD-00098 | Distribuidora Sur | Entregado | Mostrar que no se puede cancelar y que sí puede volver atrás |
| ORD-00101 | Imprenta Central | Completado | Aparece en "Listos para entregar" del Dashboard |
| ORD-00102 | Mariana Gómez | En Producción | Cancelación con reintegro de stock y reactivación |
| ORD-00103 | GraficArte S.R.L. | En Diseño | Mostrar que no tiene botón de edición |
| ORD-00104 | Estudio Creativo | Pendiente | Mostrar que sí tiene botón de edición |

Producto clave: **Cuadernos Corporativos A5 x 50**, con stock 4 y mínimo 2. La orden nueva pide 6 para provocar la advertencia de stock.

### 1.3. Checklist técnico
- [ ] Backend (`node index.js` en `server/`) y frontend (`npm run dev`) levantados; probar el login antes de grabar.
- [ ] Contraseñas del admin y del operador confirmadas (ver el final de este documento).
- [ ] Navegador en pantalla completa (F11), zoom al 100 %, sin barra de favoritos ni pestañas ajenas.
- [ ] Grabación: OBS Studio o la Barra de juegos de Windows (Win + G), 1080p, micrófono probado.
- [ ] Un ensayo completo cronometrado. Si se pasa de 12 minutos, recortar la sección 9 (tablet).
- [ ] Opcional: grabar por bloques y unirlos después, para no repetir todo si algo sale mal.

---

## 2. Guion

Cada bloque indica qué mostrar en pantalla, qué decir y con qué HU y criterio se relaciona.

### Bloque 1 · Presentación (0:00 – 0:45)
**Pantalla:** login, ingresar como **admin**; queda el Dashboard.
**Decir:**
- "Soy Facundo Audagna, este es JYF Lab, un sistema de gestión para un taller de diseño gráfico e impresión."
- "En el Sprint 4 desarrollé el ABM transaccional de Pedidos: seis historias, de la HU19 a la HU24, que cubren el ciclo completo de una orden de trabajo, desde el alta hasta la entrega o la cancelación, con descuento automático de stock."
- "Stack: React con Vite en el frontend, Express en el backend y PostgreSQL. Las operaciones que tocan stock se hacen en transacciones atómicas."

### Bloque 2 · Consulta de pedidos – HU19 (0:45 – 2:00)
**Pantalla:** menú **Pedidos**.
1. Mostrar la tabla: columnas, etiquetas de color por estado y la etiqueta roja "Atrasado N días".
2. Escribir `GraficArte` en el buscador; después `ORD-00102`. Borrar.
3. Filtro **Estado: En Producción**; volver a "Todos".
4. **Filtrar por: Fecha de Entrega**, Desde 01/09/2026 Hasta 05/09/2026. Después un rango sin pedidos para mostrar "Sin resultados para los filtros seleccionados". Limpiar filtros.
5. Señalar la paginación: "Mostrando 5 de 5 pedidos".

**Decir:** "Esto cubre los criterios de la HU19: búsqueda en tiempo real por cliente o número, filtro por estado, rango de fechas de registro o de entrega, y mensaje cuando no hay resultados. La etiqueta de atraso la agregué después: avisa cuando la fecha de entrega pasó y el trabajo sigue en curso."

### Bloque 3 · Alta de pedido maestro-detalle – HU20 (2:00 – 4:00)
**Pantalla:** **+ Nueva Orden**.
1. Tocar **Guardar** sin datos: aparece "Seleccioná un cliente…". *(Criterio: cliente y fecha obligatorios.)*
2. **+ Nuevo Cliente**: nombre `Librería del Centro`, teléfono `351 555-0101`, **sin email**. Guardar: el cliente queda seleccionado. *(Cambio: el email pasó a ser opcional porque muchos clientes de mostrador solo dejan teléfono.)*
3. Fecha de entrega: **ayer**. Observaciones: `Cuadernos institucionales para fin de año`.
4. **+ Agregar Producto** → **Cuadernos Corporativos A5 x 50**, cantidad **6**. Mostrar que el precio se completa solo y que subtotal y total se recalculan.
5. Agregar un segundo renglón: **Banner Roll-Up**, cantidad 1. Mostrar el total.
6. Abrir el selector y comentar que solo aparecen productos **activos** y que no se puede repetir un producto ya cargado.
7. **Guardar Pedido**: aparece la advertencia de **fecha de entrega pasada**. Elegir **"Revisar fecha"**, poner una fecha dentro de 10 días y guardar.
8. La orden **ORD-00105** aparece como **Pendiente**.

**Decir:** "La cabecera y los renglones se guardan en una sola transacción, y cada renglón congela el precio unitario del momento, así una suba posterior del catálogo no altera lo presupuestado. La fecha pasada no bloquea: el sistema advierte y el usuario decide; puede ser un trabajo que se registra tarde."

Mostrar al pasar: **ORD-00105** y **ORD-00104** tienen el lápiz de edición y **ORD-00103** no. "La edición solo se permite en Pendiente: una vez que el trabajo entró a diseño, los renglones no se tocan."

### Bloque 4 · Estados y descuento de stock – HU22 y HU23 (4:00 – 6:30)
**Pantalla:** botón de cambio de estado de **ORD-00105**.
1. Mostrar la línea de tiempo y que la única opción para avanzar es el **estado siguiente** (En Diseño). Observación: `Diseño aprobado por el cliente`. Confirmar. *(HU22: secuencia sin saltos y registro de cada cambio.)*
2. Abrir de nuevo y avanzar a **En Producción**: aparece la **advertencia de stock insuficiente** con la tabla (Cuadernos: stock 4, requerido 6, faltan 2).
3. **Decir:** "Lo planificado era rechazar el cambio. En el taller eso frenaba trabajos que se podían empezar igual, así que lo cambié por una advertencia: el usuario puede cancelar o avanzar igual, y si avanza el stock queda en negativo y queda registrado. Como administrador, además, veo el botón Ir a Productos; el operador no lo ve porque el stock solo lo modifica un administrador."
4. **Ir a Productos** → en Cuadernos, **Cargar o ajustar stock** → **Carga** de **3** unidades, referencia `Remito 0001-00045`. El stock pasa a 7.
5. Abrir **Historial de stock** de Cuadernos: se ve la carga con usuario, stock anterior y resultante.
6. Volver a **Pedidos** y avanzar ORD-00105 a **En Producción**: ahora alcanza; aparece el mensaje de éxito con el aviso de **stock crítico** (Cuadernos queda en 1, con mínimo 2).
7. Volver a **Productos** → historial de Cuadernos: aparece el movimiento de **consumo** asociado a la orden.

**Decir:** "El descuento bloquea las filas de los productos mientras dura la transacción, con FOR UPDATE, para que dos órdenes simultáneas no descuenten el mismo stock. Cada movimiento queda auditado en una tabla nueva, product_stock_movements."

### Bloque 5 · Ficha técnica y comprobante – HU21 (6:30 – 7:30)
**Pantalla:** **Ver Ficha Técnica** de ORD-00105.
1. Mostrar los datos del cliente, las fechas, quién la registró, el desglose con precios históricos y la **línea de tiempo** con cada cambio de estado, su autor y las observaciones.
2. **Descargar Comprobante PDF** y abrir el archivo.

**Decir:** "En la planificación figuraba imprimir desde el navegador. Lo cambié por un PDF generado en el servidor con pdfkit: el formato sale igual en cualquier equipo y se puede mandar al cliente por WhatsApp o mail."

### Bloque 6 · Cancelación, retroceso y reactivación – HU24 y HU22 (7:30 – 9:15)
1. **ORD-00102** (En Producción) → **Cancelar Orden**. Mostrar la lista de productos que se reintegran. Escribir el motivo `error` y mostrar la **advertencia de motivo corto**; reemplazarlo por `El cliente postergó el evento para el año próximo` y confirmar.
2. **Productos**: el Banner pasó de 5 a 7 (reintegro). Mencionar que en el historial queda el movimiento de **reintegro**.
3. ORD-00102 ahora tiene el botón **Reactivar orden**: reactivarla en **En Producción** con un motivo. El stock se vuelve a descontar.
4. **ORD-00098** (Entregado): no tiene botón de cancelar. Abrir el cambio de estado y mostrar **"Volver orden a:"** con los estados anteriores, **sin confirmar**.

**Decir:** "La cancelación es una baja lógica: la orden no se borra y queda en el historial. Si ya había consumido stock, lo devuelve dentro de la misma transacción. Un pedido entregado no se puede cancelar. Agregué el retroceso y la reactivación para corregir errores de carga sin tener que rehacer la orden; el stock se ajusta solo según el estado al que vuelve."

### Bloque 7 · Cambios respecto de lo planificado y decisiones (9:15 – 10:15)
**Pantalla:** Dashboard (ahora refleja ORD-00105, los atrasados y Cuadernos en stock crítico).
**Decir, en forma de lista:**
- "Las validaciones que frenaban el trabajo del taller pasaron a ser advertencias: stock insuficiente, fecha de entrega pasada y motivos cortos. Mantuve los bloqueos que protegen los datos: productos inactivos, edición fuera de Pendiente, cancelar un pedido entregado y los datos obligatorios."
- "Retroceso de estados y reactivación de canceladas, con ajuste automático de stock."
- "Comprobante en PDF descargable en lugar de impresión."
- "Precios y stock solo los modifica un administrador, y cada movimiento queda auditado."
- "Email opcional en el alta rápida de clientes."
- "El Dashboard muestra datos reales: resolví ahí la HU16, que había quedado postergada en el Sprint 3, y la HU18 de habilitar y deshabilitar usuarios."
- "Los criterios de aceptación se reescribieron en formato Dado – Cuando – Entonces, como pidió la profesora, y ya describen este comportamiento."

### Bloque 8 · Vista del operador (10:15 – 10:45)
**Pantalla:** cerrar sesión e ingresar como **operador**.
- No aparece **Usuarios** en el menú; en Productos se ve el aviso de solo consulta y no están los botones de edición ni de stock.

**Decir:** "Los permisos se validan en el backend, no solo ocultando botones: si el operador intenta modificar stock por la API, el servidor responde 403."

### Bloque 9 · Tablet del taller (10:45 – 11:15) – opcional
**Pantalla:** F12 → modo dispositivo (Ctrl + Shift + M) → dimensiones **1006 × 601** y después **601 × 1006**.
- Horizontal: menú como barra de íconos y tabla completa. Vertical: botón ☰ y filas como tarjetas.

**Decir:** "Adapté la interfaz a la Galaxy Tab A11 que se usa en el taller, en las dos orientaciones."

### Bloque 10 · Cierre (11:15 – 11:30)
**Decir:** "Con esto quedan implementadas las seis historias del Sprint 4, con sus criterios de aceptación y los ajustes que surgieron del uso real del taller. Para el próximo sprint quedan Clientes y Diseños. Gracias."

---

## 3. Relación entre bloques e historias

| HU | Bloque | Criterios que se ven en pantalla |
| :--- | :--- | :--- |
| HU19 | 2 | Tabla, búsqueda en tiempo real, filtros por estado y fechas, etiquetas, "Sin resultados", paginación |
| HU20 | 3 | Datos obligatorios, alta rápida de cliente, solo productos activos, cálculo automático, fecha pasada, transacción y precio congelado |
| HU21 | 5 | Ficha de solo lectura, precios históricos, línea de tiempo, PDF |
| HU22 | 4 y 6 | Avance secuencial, historial, retroceso, reactivación, estados finales |
| HU23 | 4 | Verificación, advertencia con faltantes, Ir a Productos (admin), descuento atómico, alerta de stock crítico |
| HU24 | 6 | Baja lógica, motivo recomendado, reintegro, no cancelar Entregado |

## 4. Si algo falla durante la grabación
- **Error de conexión o pantalla en blanco:** revisar que el backend siga corriendo y recargar con F5.
- **El stock no coincide con el guion:** restaurar el respaldo (sección 1.1) y empezar de nuevo.
- **Te quedás sin tiempo:** el bloque 9 es opcional, y el 8 se puede resumir en una frase.
