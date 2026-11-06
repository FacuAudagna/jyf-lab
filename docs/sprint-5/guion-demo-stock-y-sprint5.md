# Guion de demostración - Stock corregido e Informes (Sprint 5)

Preparación: `cd server && node scripts/seed-demo.js`, luego `DB_NAME=jyf_lab_demo node index.js` y `npm run dev` en la raíz. Ingresar con `admin@demo.local` / `demo1234` (base de demostración, no la de trabajo).

1. **Recuperación parcial (≈1 min).** Pedidos → ficha de ORD-00001 (Cancelada): tratamientos «3 devueltas al stock, 1 no utilizable». Productos → historial del Banner: «Afectación a pedido -4» y «Reintegro real +3». Mensaje: solo vuelve lo reutilizable.
2. **Trabajo conservado (≈1 min).** ORD-00002 (En Diseño) muestra «Conservadas 3». Avanzar a En Producción: el aviso indica que se reutilizan 3 y solo se descuentan 2 nuevas. Explicar que conservado ≠ stock general.
3. **Faltante y entrega bloqueada (≈1,5 min).** ORD-00003 (Completado, «Faltante 2»): intentar Entregado → bloqueo con el detalle. Productos → Folletos: saldo neto -2 con «Faltante de pedidos: 2». Cargar 5 con referencia: la vista previa muestra -2 → 3 y que respalda 2; el mensaje confirma la cobertura de ORD-00003. Volver y entregar.
4. **Cancelación con tratamiento (≈1 min).** Cancelar una orden En Producción: completar devueltas/conservadas/no utilizables; mostrar error si la suma no coincide y el efecto en el saldo.
5. **Conciliación (≈0,5 min).** ORD-00024 «Conciliación pendiente»: como Admin, «Conciliar inventario»; explicar que las órdenes anteriores sin evidencia no se marcan como cubiertas automáticamente.
6. **Informes (≈2 min).** Seguimiento con «Atrasados» y resumen superpuesto; «Ver ficha». Stock crítico (faltante/agotado/crítico). Presupuestos (cancelados aparte, «no es facturación»). Productos solicitados (inactivo con historia). Movimientos: tipos nuevos y variación neta al elegir un producto.
7. **PDF (≈0,5 min).** Descargar movimientos: encabezados repetidos, filtros, emisor, numeración. Cambiar un filtro sin consultar y mostrar el aviso de que la descarga usa la consulta aplicada.
8. **Permisos (≈0,5 min).** Ingresar como `operador@demo.local`: solo tres vistas de Informes y sin carga de stock ni conciliación.
