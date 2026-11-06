# Frontend y Enrutamiento (Routing)

El frontend de React no tiene páginas físicas como en PHP o HTML plano; es una **Single Page Application (SPA)**. Para simular la navegación entre pantallas, se utiliza la librería `react-router-dom`.

## Configuración del Router (`App.jsx`)

En `App.jsx`, toda la aplicación está envuelta en tres capas principales:

1. `<Router>`: Mantiene sincronizada la barra de URL del navegador con los componentes de React.
2. `<AuthProvider>`: Proveedor de contexto que inyecta los datos de sesión y funciones de login/logout a cualquier componente interno.
3. `<Routes>`: El switch que evalúa la URL actual y decide qué `<Route>` mostrar.

### Tipos de Rutas
 
 - **Rutas Públicas**:
   - `/login`: Inicio de sesión de usuarios.
   - `/register`: Registro de nuevos operadores.
   - `/verify-email`: Verificación de correo electrónico.
   - `/reset-password`: Restablecimiento de contraseña por token.
 - **Rutas Protegidas** (envueltas en `<ProtectedRoute>`):
   - `/dashboard`: Resumen del taller con datos reales (`GET /api/dashboard/summary`): pedidos activos, atrasados, próximos a entregar, listos para entregar y stock crítico.
   - `/pedidos`: Módulo transaccional de órdenes de trabajo (Sprint 4: HU19 a HU24).
   - `/productos`: Catálogo comercial de productos terminados. Todos lo consultan; alta, edición, stock y baja solo para Admin.
   - `/insumos`: Gestión de inventario de materias primas (Sprint 2: HU05 a HU11).
   - `/usuarios`: Administración de usuarios y asignación de roles (solo Admin).
   - `/informes`: Listados e informes del Sprint 5 (HU25 a HU30). Admin y Operador; las vistas de presupuestos y productos solicitados solo se muestran al Admin. La vista activa se indica con `?vista=` (`seguimiento`, `stock-critico`, `presupuestos`, `productos-solicitados`, `movimientos`).
   - `/clientes` y `/disenos`: Vistas reservadas para próximos sprints.
 - **Ruta Catch-all**: `<Route path="*" element={<Navigate to="/dashboard" replace />} />`. Redirige cualquier URL no reconocida.

## Piezas compartidas de interfaz

Todas las pantallas usan la misma base visual y de comportamiento:

- `src/styles/ui.css`: estilos globales (botones, tablas, filtros, paginación, etiquetas, mensajes, modales, formularios). Se importa una sola vez en `main.jsx`.
- `src/components/`: `AlertMessage` (mensajes de éxito/advertencia/error/información), `ConfirmModal` (confirmaciones en lugar de `window.confirm`), `Pagination`, `StatusBadge`, `OrderDetailModal` (ficha técnica de solo lectura, usada en Pedidos e Informes) y `StockDistribution` (cantidades por renglón con errores junto al campo).
- `src/hooks/`: `usePagination` (paginado en memoria), `useFlash` (mensajes temporales de la página) y `useReport` (filtros en edición vs. aplicados, paginación de servidor y descarga PDF de Informes).
- `src/utils/stockLabels.js` y `distribution.js`: nombres de movimientos/tratamientos de inventario y validación de distribuciones.
- `src/utils/`: `format.js` (moneda, cantidades y fechas en formato argentino) y `orderStatus.js` (nombres, colores y secuencia de estados de pedidos).

### Diseño responsive (tablet Galaxy Tab A11)

- **Hasta 1100 px (tablet horizontal):** el menú lateral de `Layout.jsx` se muestra como riel de íconos y las tablas compactan sus celdas.
- **Hasta 720 px (tablet vertical):** el menú se abre con el botón ☰ como panel desplegable. Las tablas con la clase `table-stack` muestran cada fila como tarjeta y toman la etiqueta de cada dato del atributo `data-label` de la celda. La primera celda es el título y la última, las acciones.
- **Pantallas táctiles (`pointer: coarse`):** botones y campos con área de toque de al menos 40 px.
- Para que una tabla nueva se adapte, hay que agregarle `table-stack` y poner `data-label` en las celdas intermedias.

El detalle está en `docs/10-sprint4-implementacion-pedidos.md`, sección 7.10.

## El problema de CORS y el Proxy de Vite

Normalmente, si React en el puerto `5173` intenta hacer un POST a Express en el puerto `3001`, el navegador lo bloquea lanzando un error de CORS (Cross-Origin Resource Sharing) por seguridad.

Para evitar tener que configurar encabezados complejos en desarrollo, **Vite actúa como intermediario**.

En el archivo `vite.config.js`:
```javascript
server: {
  proxy: {
    '/api': {
      target: 'http://localhost:3001',
      changeOrigin: true,
    }
  }
}
```

**¿Cómo funciona?**
1. React hace una petición a `http://localhost:5173/api/auth/login`.
2. Como es el mismo dominio de React, el navegador no tira error de CORS.
3. El servidor de Vite detecta el `/api`, y silenciosamente redirige esa petición a `http://localhost:3001/api/auth/login`.
4. Devuelve la respuesta al navegador sin alertar problemas de seguridad.
