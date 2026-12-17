# Guía de cambios para el informe - Sprint 5: Listados e Informes

**Versión preparada para Gemini en Google Docs:** [cambios-informe-sprint5-para-gemini.md](./cambios-informe-sprint5-para-gemini.md). Esa versión contiene instrucciones de edición, referencias de formato dentro del documento y los textos completos que deben incorporarse. Esta guía conserva el análisis técnico y la trazabilidad de las decisiones.

**Orden de implementación cerrada el 05/11/2026:** [prompt-claude-implementacion-sprint5.md](./prompt-claude-implementacion-sprint5.md). Facundo confirmó corregir primero el stock y después HU25 a HU30, permitir avanzar con faltantes pero bloquear la entrega hasta resolverlos por pedido, y confirmar por renglón qué trabajo se conserva al reactivar. La orden fija los criterios técnicos para implementar y verificar todo el alcance. Estas decisiones no significan que el código ya esté modificado.

**Proyecto:** JYF Lab · **Integrante:** Facundo Audagna · **Materia:** Práctica Profesionalizante III.

**Fecha de revisión:** 04/11/2026.

**Informe a continuar:** `docs/sprint-5/GrupoFacundoAudagna_Parcial1.pdf` (21 páginas en la versión revisada).

**Objetivo de esta guía:** indicar qué corregir o agregar, dónde hacerlo y cómo redactarlo en el documento original del informe. Incluye una propuesta completa de documentación del Sprint 5, lista para revisar y trasladar a Google Docs.

**Estado general:** planificación disponible para implementar. El alcance de HU25 a HU30 y el orden de trabajo quedaron confirmados el 05/11/2026; la orden para Claude establece los criterios de ejecución. Las estimaciones siguen siendo orientativas y no incluyen la corrección del stock. Ninguna función se considera programada o probada por el solo hecho de estar documentada.

**Forma de trabajo acordada:** Codex analiza, documenta y prepara las instrucciones; Claude realizará la programación cuando se indique. Esta etapa es documental: no se inicia trabajo de Claude ni se modifica el sistema o el PDF.

**Actualización por devolución de la profesora:** antes de cerrar la documentación del Sprint 5, resolver la coherencia de HU24, la distinción entre insumos y productos, el significado del stock negativo y las condiciones de reintegro. La matriz de la sección 3.10 vincula cada observación con sus cambios. La aclaración de Facundo es que los productos generalmente pueden reutilizarse al cancelar, **pero depende del producto**; por lo tanto, no corresponde justificar un reintegro total para todos los casos.

**Estados para seguir las modificaciones:** `Pendiente en el informe` · `Propuesta para validar` · `Pendiente de implementación` · `Implementado y verificado` · `Aplicado en el informe` · `Ya incorporado` · `Fuera de alcance`.

### Estado de implementación al 05/11/2026 (posterior a la redacción de esta guía)

Claude programó y verificó la corrección de stock y HU25 a HU30. Detalle técnico: [implementacion-stock-y-sprint5.md](./implementacion-stock-y-sprint5.md); pruebas y revisiones: [verificacion-stock-y-sprint5.md](./verificacion-stock-y-sprint5.md); guion: [guion-demo-stock-y-sprint5.md](./guion-demo-stock-y-sprint5.md). Este cambio afecta al **código**; el informe académico y su PDF siguen sin editar (estado `Pendiente en el informe`). Al trasladarlo, conservar la cronología: Sprint 3 y Sprint 4 describen lo que se entregó entonces y la corrección se presenta como respuesta a la devolución.

| Tema | Estado en el código | Qué cambia en los textos propuestos de esta guía |
| :--- | :--- | :--- |
| Reintegro según recuperabilidad (3.14) | `Implementado y verificado` | Ya no presentarlo como «pendiente de implementación». Al cancelar o retroceder desde producción el usuario distribuye por renglón las unidades respaldadas en **devueltas al stock**, **conservadas para la orden** y **no utilizables**; solo las devueltas aumentan el saldo. El faltante se libera aparte y no se presenta como unidad física devuelta. El mockup de cancelación de HU24 debe reemplazarse por esta pantalla. |
| Reactivación y trabajo conservado (3.14, HU22) | `Implementado y verificado` | Al reactivar se confirma por renglón cuántas conservadas siguen útiles; esas no se vuelven a descontar y solo se afecta el resto. |
| Saldo negativo y regularización (3.12, HU23) | `Implementado y verificado` | «Avanzar igual» registra el faltante **de esa orden**; la orden puede completarse pero **no entregarse** hasta que una carga real o un conteo de unidades libres lo respalde. Ya existe ese bloqueo: reemplazar las frases que afirman que el sistema no administra un bloqueo de entrega. El saldo se define como saldo disponible neto. |
| Conteo físico frente a reservas (3.12) | `Implementado y verificado` | El ajuste cuenta **unidades libres** (sin las afectadas o conservadas); el saldo resultante es libres menos faltantes pendientes. |
| Retrocesos desde Entregado | `Implementado y verificado` (corregido tras la revisión de Codex, C1) | Devolver o conservar unidades entregadas exige confirmar que regresaron al taller, también si antes la orden retrocedió de Entregado a Completado o En Producción. Darlas por no utilizables no lo exige. |
| Órdenes anteriores a la corrección | `Implementado y verificado` | Se migraron sin borrar datos; las que no tenían evidencia quedaron en «conciliación pendiente», que resuelve el administrador. En la base de trabajo quedan ORD-00098, ORD-00101 y ORD-00102 por conciliar con verificación física. |
| Evidencia de 3.15 | `Implementado y verificado` (pruebas automatizadas) | Los casos de la tabla de 3.15 se ejecutaron como pruebas contra PostgreSQL con los resultados exigidos; pueden rotularse como verificados. Para el informe, capturar la evidencia visual siguiendo el guion de demostración. |
| HU25 a HU29 | `Implementado y verificado` | Sus estados en la sección 7 pasan de «Planificadas» a implementadas. HU29 incorpora además los tipos «Liberación de compromiso» y «Cobertura de faltante», y distingue movimientos anteriores a la corrección. |
| HU30 | `Implementado y verificado` | PDF de las cinco vistas con filtros, emisor, resumen, encabezados repetidos y numeración, revisado visualmente. |
| Estimaciones (sección 9) | Sin cambios | Las 32 h siguen siendo la estimación inicial de Listados e Informes; no se registraron horas reales. La corrección de stock no estaba incluida en ellas. |

---

## 1. Fuentes revisadas y cómo usar esta guía

### 1.1. Documentos de referencia

| Fuente | Para qué se utiliza |
| :--- | :--- |
| [07 - PP - Módulo Digital.pdf](./07%20-%20PP%20-%20M%C3%B3dulo%20Digital.pdf) | Consigna principal: planificación del Sprint 5, entregables y formato. |
| [GrupoFacundoAudagna_Parcial1.pdf](./GrupoFacundoAudagna_Parcial1.pdf) | Documento que se continúa. Contiene Sprint 3, Sprint 4 y el enlace al video. |
| [Material de Estimación.pdf](./Material%20de%20Estimaci%C3%B3n.pdf) | Descomposición, dependencias, priorización y estimación en horas. Especialmente páginas 5 a 10 y 16 a 18 del PDF. |
| [Material UX-Diseño de Interfaces.pdf](./Material%20UX-Dise%C3%B1o%20de%20Interfaces.pdf) | Consistencia, legibilidad, feedback, accesibilidad, diseño responsive y mockups. Especialmente páginas 3 a 9 del PDF. |
| [cambios-informe-clase2.md](../cambios-informe-clase2.md) y [cambios-informe-sprint2.md](../cambios-informe-sprint2.md) | Referencias de organización de la guía. Sus estados y páginas corresponden a versiones anteriores; no se trasladan automáticamente. |
| Documentación técnica `docs/01` a `docs/11`, código de `src/`, `server/`, esquema SQL y configuración | Contraste entre lo documentado, la estructura disponible y las funciones presentes en el código. |
| Devolución de la profesora, compartida por Facundo en esta conversación | Correcciones de reglas de negocio: motivo de cancelación, insumos/productos, saldo negativo y reintegros. |
| Aclaración de Facundo sobre el taller, compartida en esta conversación | Generalmente los productos pueden reutilizarse al cancelar, pero depende del producto. No se asume que todos los trabajos ni todas las cantidades sean recuperables. |

**Referencia que falta:** la consigna menciona un archivo denominado material de clases de Listados e Informes. Ese archivo no está entre los cuatro PDF de `docs/sprint-5`. Los materiales de Estimación y UX sí están disponibles. Esta propuesta satisface los requisitos que se pueden leer en la consigna; si aparece aquel material, contrastar con él las definiciones y los ejemplos antes de cerrar la entrega.

### 1.2. Cómo aplicar los cambios

1. Editar el documento original de Google Docs y luego volver a exportarlo a PDF. Los metadatos del informe confirman que fue generado con Google Docs.
2. Mantener las actividades de Sprint 3 y Sprint 4. La consigna pide agregar el material después de las clases anteriores.
3. Los números de página de las correcciones se refieren al PDF actual, antes de insertar contenido. En este informe coinciden con los números impresos al pie.
4. Para localizar un cambio, usar el título, la HU y el fragmento de búsqueda además de la página. Al agregar contenido, la paginación va a cambiar.
5. Copiar al informe únicamente los bloques identificados como **Texto para incorporar**, el backlog y el contenido de las historias. Las observaciones de auditoría, instrucciones de edición y referencias de código son ayudas de trabajo.
6. Usar estilos de título para alimentar el índice automático. Actualizarlo al final y exportar nuevamente como `GrupoFacundoAudagna_Parcial1.pdf`.
7. No cambiar un estado a `Aplicado en el informe` hasta revisar el PDF reexportado. Esta guía no realiza esas modificaciones por sí sola.

### 1.3. Alcance de la revisión técnica

Se revisaron la arquitectura, las rutas de frontend y API, autenticación y roles, modelo relacional, módulos de Pedidos, Productos, Insumos y Usuarios, Dashboard, componentes compartidos y antecedentes de los sprints. La revisión es estática: no se ejecutaron operaciones sobre la base de datos ni se volvieron a correr las pruebas históricas descriptas en `docs/10-sprint4-implementacion-pedidos.md`.

Las expresiones «existe» o «implementado» de esta guía indican presencia verificable en el código. No certifican el funcionamiento de una instalación particular ni una disponibilidad publicada.

---

## 2. Qué exige la consigna y dónde se resuelve

**Estado:** Pendiente en el informe.

La consigna presenta una actividad de **planificación**, cuyo resultado es un Sprint Backlog listo para comenzar el desarrollo. No exige en este documento afirmar que el Sprint 5 ya fue implementado.

| Requisito | Ubicación en la consigna | Cambio en el informe | Sección de esta guía |
| :--- | :--- | :--- | :--- |
| Sprint Backlog centrado en Listados e Informes | Página 3 del PDF, impresa como pág. 4 | Agregar tabla con Nro., Historia de Usuario, Prioridad, Estimación y Dependencias. | 6 |
| Descripción de cada HU en formato Scrum | Página 4 del PDF, impresa como pág. 5 | Redactar «Como…, quiero…, para…». | 7 |
| Criterios de aceptación | Página 4 del PDF, impresa como pág. 5 | Incluir criterios verificables por historia. Se conserva Dado-Cuando-Entonces, solicitado en la devolución anterior. | 7 |
| Prototipo de interfaz o mockup por HU | Página 4 del PDF, impresa como pág. 5 | Incorporar un esquema por historia, con filtros, resultados y acciones. | 7 |
| Subtareas técnicas estimadas en horas | Página 4 del PDF, impresa como pág. 5 | Desglosar cada HU y hacer coincidir su suma con el backlog. | 7 y 9 |
| Carátula «Sprint 5 - Listados e Informes» | Página 5 del PDF, impresa como pág. 6 | Insertar una carátula interna para el nuevo sprint. | 4 |
| Continuar la carpeta de actividades anteriores | Página 5 del PDF, impresa como pág. 6 | Agregar después del contenido actual. | 4 |
| Índice automático actualizado | Página 6 del PDF, impresa como pág. 7 | Actualizar el índice de la página 2 después de completar la edición. | 10 |
| Formato, numeración e imágenes con pie | Página 6 del PDF, impresa como pág. 7 | Revisar fuente, márgenes, interlineado, alineación, páginas y figuras. | 10 |

**No se fija en la consigna un número obligatorio de HU ni una cantidad de horas.** Las seis historias y las 32 h de esta guía son una propuesta de alcance para JYF Lab.

---

## 3. Diagnóstico del proyecto y correcciones que todavía necesita el informe

### 3.1. Base real desde la que parte el Sprint 5

Esta tabla es de trabajo. El texto breve de la sección 5 resume lo necesario para el informe.

| Área | Situación observada en el código | Implicancia para documentar el Sprint 5 |
| :--- | :--- | :--- |
| Arquitectura | React 19 y Vite; API Express; PostgreSQL mediante `pg`; Axios; CSS compartido. El código de aplicación es JavaScript/JSX. | Aprovechar el stack existente. No presentar una migración tecnológica como parte del sprint. |
| Sesión y roles | JWT en cookie HTTP-only, roles `admin` y `operador`; middleware consulta rol y habilitación en BD; interceptor de 401. | Reutilizar autenticación y control de permisos en consultas y descargas. |
| Pedidos | `GET /api/orders` filtra por búsqueda, estado y fechas de registro o entrega; la pantalla pagina de a 5. Hay detalle, alta, edición en Pendiente, transiciones, cancelación y retroceso/reactivación. | HU19 ya cubre el listado de operación. HU25 debe agregar una consulta orientada a seguimiento y resumen, evitando volver a adjudicar el listado existente al Sprint 5. |
| PDF existente | `GET /api/orders/:id/pdf` genera un comprobante individual con PDFKit. | Un comprobante de una orden no equivale a exportar un listado o un informe con filtros y totales. HU30 agrega esa capacidad. |
| Productos | Catálogo, precios, stock, baja/reactivación y movimientos `alta`, `carga`, `ajuste`, `consumo`, `reintegro`. Hay historial por producto. | Hay datos para un listado global de movimientos y para agrupar productos solicitados en pedidos. |
| Insumos | Catálogo con proveedor, costo, stock, mínimo, estado y auditoría. Stock crítico: activos con stock menor o igual al mínimo. | Hay datos para un listado consolidado de stock crítico. No hay una bitácora de movimientos de insumos equivalente a la de productos. |
| Consumo automático | Las operaciones de Pedidos descuentan y reintegran `products.current_stock`. `order_supplies` existe estructuralmente, pero las rutas de Pedidos no implementan el consumo de materias primas de HU15. | No declarar HU15 terminada ni prometer un informe histórico de consumo de insumos basado únicamente en esa tabla. |
| Recuperabilidad | El código devuelve todas las cantidades al cancelar desde En Producción/Completado o retroceder desde un estado con descuento a Pendiente/En Diseño. Facundo aclara que la reutilización depende del producto. | Corregir la regla para distinguir recuperación total, parcial o nula; documentar la brecha actual y revisar reactivaciones y faltantes. Ver 3.14. |
| Dashboard | `GET /api/dashboard/summary` devuelve datos reales: pedidos por estado, atrasados, próximos a entregar, listos y stock crítico. `Dashboard.jsx` consulta al montar la pantalla. | HU16 tiene avance funcional, pero no incluye todo su alcance original: no hay facturación mensual ni actualización por polling/WebSocket. Evitar «tiempo real» como garantía. |
| Clientes | `GET` y `POST /api/customers` y alta rápida desde Pedidos. `/clientes` sigue mostrando `InDevelopment`. | HU12 tiene una implementación parcial; no se necesita terminar su ABM para consultar pedidos por cliente. |
| Usuarios | Listado, cambio de rol y habilitación/deshabilitación en `server/routes/users.js` y `src/pages/Users.jsx`. | HU18 está presente en código y puede registrarse como avance posterior al Sprint 3. |
| Diseños y perfil | `/disenos` sigue en desarrollo; existe la tabla `designs`. No hay vista ni endpoint de autogestión de perfil. | HU14 y HU17 siguen pendientes. No incluirlos como prerrequisitos del Sprint 5. |
| Importes | `orders.total_budgeted` y precios congelados en `order_products`. No hay tablas de facturas, pagos o cobranzas. | Hablar de **presupuestos de pedidos**, no de facturación, cobros, ganancias o rentabilidad. |
| Módulo de informes | No hay ruta `/informes`, router `/api/reports` ni exportación consolidada. | Las HU25 a HU30 son planificación nueva; no deben figurar como finalizadas. |
| Reutilización de UI | `Layout`, `AlertMessage`, `Pagination`, `StatusBadge`, `usePagination`, `format.js`, `ui.css`; adaptación a tablet. | Mantener patrones visuales y sumar pruebas de las nuevas vistas en las dos orientaciones. |

**Advertencia sobre documentos anteriores:** por ejemplo, `docs/01-arquitectura-general.md` menciona JavaScript/TypeScript y `docs/04-frontend-rutas.md` explica el proxy, pero `AuthContext.jsx` fija actualmente la base de Axios en `http://localhost:3001`. Para esta guía prevalece el comportamiento que muestra el código, sin convertir esas diferencias en tareas del Sprint 5.

### 3.2. Correcciones anteriores que ya están incorporadas

**Estado:** Ya incorporado.

En el PDF actual ya se observan el encabezado de Práctica Profesionalizante III, la introducción correcta de Sprint 4, las historias numeradas del 1 al 6, criterios Dado-Cuando-Entonces, descarga del comprobante PDF, stock crítico con `<=`, advertencias por faltantes y fecha pasada, retroceso y reactivación, y motivo recomendado en HU24.

No volver a aplicar en bloque la guía de Clase 2: algunas correcciones ya están hechas y la paginación cambió. Permanecen los ajustes siguientes.

### 3.3. Nombre del interceptor de Axios

**Estado:** Pendiente en el informe.

- **Página:** 6.
- **Ubicación:** «Registro de Mejoras Implementadas», Mejora 2, viñeta «Solución Implementada».
- **Buscar:** `axios,interceptions.response.use`
- **Reemplazar por:** `axios.interceptors.response.use`
- **Cómo:** corregir solo la expresión entre paréntesis. No reemplazar toda la descripción.

### 3.4. Motivo obligatorio en el backlog de HU24

**Estado:** Pendiente en el informe.

- **Página:** 10.
- **Ubicación:** tabla del Sprint Backlog del Sprint 4, fila HU24, descripción.
- **Buscar:** `quiero cancelar un pedido ingresando un motivo obligatorio y reponiendo`
- **Reemplazar por:** `quiero cancelar un pedido indicando el motivo y reponiendo`
- **Por qué:** la historia desarrollada en la página 19 ya dice «indicando el motivo» y sus criterios lo presentan como recomendado. Falta alinear la tabla.

**Corrección 1 de la profesora. Regla única a documentar:** el motivo de cancelación es **opcional y recomendado**. La interfaz advierte si está vacío o tiene menos de 10 caracteres, pero permite confirmar; el backend no lo exige. Si no se informa, el historial registra «Cancelada sin motivo informado». No introducir una longitud mínima obligatoria en otra sección.

Conservar el criterio de motivo recomendado de la página 19 y el rótulo del mockup. El cambio de redacción de este punto resuelve la contradicción del motivo; la condición de reintegro de esa misma HU se corrige por separado en la sección 3.14.

### 3.5. Criterio de avance de HU22 que también parece prohibir el retroceso

**Estado:** Pendiente en el informe.

- **Página:** 15.
- **Ubicación:** HU22, segundo criterio de aceptación.
- **Buscar:** `Dado un pedido en cualquier estado, cuando se intenta pasarlo a un estado que no es el siguiente de la secuencia (por ejemplo, de Pendiente directamente a Entregado), entonces el sistema rechaza el cambio e informa que la transición no está permitida.`
- **Reemplazar por:**

> **Dado** un pedido en curso, **cuando** el usuario intenta avanzarlo omitiendo uno o más estados de la secuencia, por ejemplo de Pendiente directamente a Entregado, **entonces** el sistema rechaza el avance e informa que la transición no está permitida. Los retrocesos y las reactivaciones se rigen por sus criterios específicos.

**Por qué:** el backend separa avance, retroceso y reactivación. La redacción actual es demasiado amplia y contradice los criterios de la página 16.

### 3.6. Acciones que no corresponden en el mockup de HU19

**Estado:** Pendiente en el informe.

- **Página:** 11.
- **Ubicación:** mockup «ÓRDENES DE TRABAJO Y PEDIDOS», columna Acciones.
- **Qué cambiar:** dejar el lápiz de edición solo en la fila Pendiente. Quitarlo de En Diseño, En Producción y Completado. Permitir cancelar Completado; la cancelación está bloqueada en Entregado y Cancelado.
- **Cómo:** usar botones con texto o una leyenda visible para distinguir «Ver», «Editar», «Cambiar estado» y «Cancelar». Incluir el cambio de estado que utiliza HU22. No usar casilleros vacíos que parezcan acciones habilitadas.
- **Reglas para el dibujo:** Ver en todas las filas; Editar solo en Pendiente; Avanzar desde Pendiente hasta Completado; Volver desde En Diseño hasta Entregado; Reactivar solo en Cancelado; Cancelar excepto en Entregado o Cancelado.

**Alcance de esta corrección:** permitir la acción de cancelar un pedido Completado no significa devolver automáticamente todos sus productos. La elegibilidad de cancelación y la cantidad recuperable son reglas distintas; ver sección 3.14.

### 3.7. Completar dos mockups y aclarar un permiso

**Estado:** Pendiente en el informe.

| Página actual | Ubicación | Qué agregar o corregir |
| :--- | :--- | :--- |
| 13 | HU20, mockup «NUEVA ORDEN DE TRABAJO» | Agregar `[ + Nuevo Cliente ]` junto al selector del cliente. Debajo, una nota: «Alta rápida: nombre y teléfono obligatorios; email opcional». Ya está en los criterios y en el sistema. |
| 14 y 15 | HU21, mockup de la ficha técnica | Agregar un bloque «Historial de estados» con fecha/hora, estado, usuario y observación. Los criterios ya lo exigen, pero el dibujo no lo muestra. |
| 16 y 17 | HU22, mockup «ACTUALIZAR ESTADO» | Corregir el ejemplo: con estado actual En Diseño, volver a En Diseño no es un retroceso. Se puede conservar ese estado actual y cambiar el selector «Volver orden a» a Pendiente. Mantener «Avanzar orden a: En Producción». |
| 18 | HU23, debajo del mockup de advertencia de stock | Agregar: «El botón Ir a Productos se muestra solo al administrador. Al operador se le indica que avise a un administrador». |

### 3.8. Legibilidad y figuras de los mockups anteriores

**Estado:** Pendiente en el informe.

- **Páginas:** 11 a 20, según el mockup.
- **Problema observado:** los recuadros de texto se cortan en varias líneas; el texto está justificado y produce espacios excesivos; algunos muestran la etiqueta `None`. Varios mockups quedan partidos entre páginas y no tienen pie numerado.
- **Cómo corregir:** recrear los esquemas con tablas o figuras que entren en el ancho útil; alinear el contenido del mockup a la izquierda; quitar la etiqueta `None`; ubicar un pie numerado debajo. Conservar el cuerpo del informe justificado.
- **Paginación:** usar «Mantener con el siguiente» en títulos y rótulos. Si un prototipo completo no entra, empezar en la página siguiente. No reducir todo el informe por debajo del tamaño solicitado para hacerlo entrar.
- **No confundir:** la división de la tabla del backlog entre las páginas 9 y 10 no obliga a modificar su contenido; si continúa, repetir su encabezado.

### 3.9. Conservar la historia de Sprint 3 y aclarar avances posteriores

**Estado:** Pendiente en el informe.

Las filas HU12 a HU18 de las páginas 3 y 4 describen el cierre del Sprint 3. No cambiar sus estados históricos como si las funciones posteriores ya hubieran existido en aquel sprint.

**Dónde resolver la actualización:** agregar el resumen de situación inicial de la sección 5 dentro del nuevo Sprint 5. Allí se aclara que Pedidos y HU18 ya cuentan con implementación, que Clientes y HU16 tienen alcance parcial, y que Diseños, Perfil y consumo de materias primas continúan pendientes.

La sección extensa «Registro de Mejoras Implementadas» propuesta en el punto 8.c de la guía anterior no aparece en este PDF. Su incorporación completa sigue siendo una mejora documental del Sprint 4; no es un entregable adicional exigido por la consigna del Sprint 5. Si se incorpora, ubicarla antes del video del Sprint 4 y utilizar las validaciones históricas de `docs/10` con su procedencia, sin presentarlas como pruebas nuevas.

### 3.10. Devolución de la profesora: prioridad y seguimiento

**Estado:** Pendiente en el informe. El reintegro según recuperabilidad está `Implementado y verificado` (05/11/2026); ver el estado de implementación al inicio de esta guía.

La profesora reconoce la organización de la entrega, la pertinencia transaccional de Pedidos y los flujos mostrados en la demo. Las correcciones se concentran en las reglas de negocio y sus efectos sobre el stock. No hace falta rehacer la planificación anterior ni grabar otro video por duración a partir de esta devolución; sí preparar evidencia de los efectos de las reglas corregidas.

| Observación | Qué debe quedar resuelto | Dónde se trabaja en esta guía | ¿Alcanza con editar el informe? |
| :--- | :--- | :--- | :--- |
| 1. Motivo obligatorio en backlog y recomendado en pantalla/criterios | Unificar como opcional y recomendado, coherente con el sistema actual. | 3.4: página 10, fila HU24; conservar la regla de página 19. | Sí, para esta contradicción. |
| 2. Consumo de insumos frente a descuento de productos | Explicar que las tablas conviven en el esquema, pero solo el descuento de productos está integrado al flujo de Pedidos. HU15 sigue pendiente. | 3.11: aclaración en Sprint 3 y nueva sección de reglas de stock en Sprint 4. | Sí, para describir el alcance real. |
| 2. «Avanzar igual» con stock insuficiente | Quitar la promesa de evitar quiebres, explicar el déficit registrado, la regularización y las limitaciones del modelo. | 3.12: descripción de HU23 en páginas 10 y 17, criterios y mockup de páginas 17 y 18. | La explicación sí; cualquier cambio en la política de faltantes requiere programación. |
| 3. «Deja de estar en producción» es ambiguo | Separar avance normal, retroceso dentro de estados con descuento, salida hacia estados previos y cancelación. | 3.13: criterio HU22 de página 16 y matriz de movimientos. | Sí, para describir las transiciones actuales con precisión. |
| 3. Cancelación o retroceso no siempre recupera los bienes | Reintegrar solo cantidades reutilizables; no inventar recuperación física de productos personalizados o materiales utilizados. | 3.14: HU22/HU24, justificación del negocio y distinción entre regla requerida y código actual. | **No.** El sistema actual reintegra todos los renglones sin verificar recuperabilidad. |
| Demostrar efectos sobre stock | Mostrar stock anterior/resultante, tipo de movimiento, orden y usuario, incluyendo un caso recuperable y otro no recuperable. | 3.15: casos de verificación pendientes, separados de las pruebas ya documentadas. | Requiere ejecutar pruebas cuando se implemente la corrección; no afirmar resultados ahora. |

**Orden de aplicación:** primero corregir y aclarar Sprint 3/Sprint 4 según 3.4 y 3.11 a 3.14; después insertar el Sprint 5. La regla de recuperabilidad no debe presentarse como implementada mientras el código siga devolviendo todas las cantidades.

### 3.11. Diferenciar insumos y productos: qué convive y qué está implementado

**Estado:** Pendiente en el informe.

**Decisión documental basada en el código:** no se reemplazó la tabla `order_supplies` por `order_products` ni existen dos descuentos automáticos simultáneos. Las dos relaciones tienen propósitos distintos y conviven en el esquema; el Sprint 4 implementó el flujo de productos y dejó pendiente el consumo de materias primas.

| Concepto | Qué representa | Alcance actual |
| :--- | :--- | :--- |
| `supplies` | Materias primas e insumos, por ejemplo papel o tinta, con su propia unidad y costo. | Catálogo y gestión de existencias disponibles. |
| `order_supplies` | Relación prevista entre una orden y los insumos que utiliza, con cantidad y costo unitario aplicado. | Estructura creada en Sprint 3. No hay captura ni descuento/reintegro automático de esos insumos en las rutas actuales de Pedidos. |
| `products` | Ítems del catálogo comercial que se solicitan en pedidos y cuyo saldo se controla por producto. | El flujo de Pedidos modifica `products.current_stock`. No distingue mediante campos separados existencias físicas, reservas, faltantes y productos no recuperables. |
| `order_products` | Detalle comercial del pedido: producto, cantidad, precio aplicado y subtotal. | Implementado. Sus cantidades son la base del descuento de productos. Esta tabla no es la bitácora de movimientos. |
| `product_stock_movements` | Bitácora de cambios del saldo de productos: alta, carga, ajuste, consumo y reintegro. | Implementada. `consumo` es el nombre técnico del descuento al pasar a producción; ese nombre no demuestra por sí mismo consumo físico de papel o tinta. |

**Cambio A - aclaración en Sprint 3:**

- **Página:** 6.
- **Ubicación:** Mejora 1, inmediatamente después de «Validación Realizada» y antes de Mejora 2.
- **Agregar una nota, sin cambiar el estado histórico de HU15:**

> **Aclaración de alcance:** en el Sprint 3 se incorporó la estructura `order_supplies` para relacionar pedidos con materias primas y conservar el costo unitario aplicado cuando se registren esos consumos. Esta mejora estructural no implementó el descuento automático de insumos. La HU15 permanece pendiente. En el Sprint 4 se desarrolló por separado el detalle comercial `order_products` y el descuento del saldo de productos del catálogo; no se descuenta simultáneamente papel, tinta u otros insumos mediante `order_supplies`.

**Cambio B - incorporar una sección de reglas en Sprint 4:**

- **Ubicación actual:** después de la última subtarea de HU24, en la página 20, y antes del título «Video» de la página 21.
- **Título nuevo:** `Reglas de negocio y alcance del stock`.
- **Cómo:** usar el mismo nivel de título de «Historias de Usuario de Pedidos». Agregar debajo los subapartados «Insumos y productos», «Saldo negativo y regularización» y «Transiciones y reintegros». Sus textos se indican en 3.11, 3.12 y 3.14.

**Texto para incorporar en «Insumos y productos»:**

> El modelo diferencia materias primas (`supplies`) y productos del catálogo comercial (`products`). `order_supplies` conserva la estructura prevista para registrar cantidades y costos de insumos por pedido, pero el consumo automático de materias primas de HU15 no está integrado al flujo actual. `order_products` representa los renglones comerciales con sus precios históricos y sus cantidades alimentan el descuento de productos implementado en el Sprint 4.
>
> Por lo tanto, ambas tablas conviven estructuralmente, mientras que el mecanismo automático operativo del módulo de Pedidos corresponde al saldo de productos. Los descuentos y reintegros se registran en `product_stock_movements`; sus nombres técnicos no deben confundirse con recuperación física de materiales ya utilizados. No existe actualmente una separación de stock físico, unidades reservadas y cantidades no recuperables.

### 3.12. Justificar el saldo negativo y explicar su regularización

**Estado:** Pendiente en el informe. La explicación del saldo no subsana por sí sola las limitaciones de inventario.

**Cambio A - corregir el objetivo de HU23 en los dos lugares:**

- **Páginas:** 10, fila HU23 del backlog; 17, enunciado de la historia.
- **Buscar:** `para evitar quiebres de stock.`
- **Reemplazar por:** `para registrar su afectación al inventario y advertir los faltantes antes de confirmar el avance.`
- **Por qué:** una función que permite confirmar cantidades superiores al saldo registrado detecta y registra el faltante, pero no garantiza evitarlo.

**Cambio B - ampliar el criterio de «Avanzar igual»:**

- **Página:** 17, HU23, cuarto criterio.
- **Buscar:** el criterio que comienza con `Dado que se muestra la advertencia de stock insuficiente, cuando el usuario elige "Avanzar igual"`.
- **Reemplazar por:**

> **Dado** que se muestra una advertencia de stock insuficiente, **cuando** el usuario confirma «Avanzar igual», **entonces** el sistema pasa la orden a En Producción, descuenta la cantidad solicitada y registra la confirmación del faltante en el historial del pedido y en los movimientos del producto. Si el saldo queda negativo, se muestra como «Faltante»: expresa un descuento superior a las existencias registradas, no una cantidad física negativa ni una reposición realizada. El avance no garantiza que estén disponibles todas las unidades para completar o entregar el trabajo.

**Cambio C - ampliar la explicación del mockup:**

- **Página:** 18, mockup de advertencia, texto anterior a los botones.
- **Buscar:** `Si avanza igual, el stock de los productos faltantes quedará en negativo hasta que se registre la carga.`
- **Reemplazar por:** `Avanzar igual registra el faltante y no genera existencias. El saldo debe regularizarse con ingresos reales o una corrección de inventario justificada.`
- **Debajo del mockup:** conservar también la aclaración de permisos indicada en 3.7. No afirmar que el sistema bloquea la entrega mientras haya saldo negativo: el código actual no implementa ese control.

**Texto para incorporar en «Saldo negativo y regularización», dentro de la sección nueva de Sprint 4:**

> «Avanzar igual» constituye una excepción confirmada por el usuario: permite continuar el flujo de la orden aun cuando las cantidades solicitadas superan el saldo de productos registrado. El resultado negativo representa un déficit en ese registro; no significa que existan unidades físicas negativas ni que el faltante se haya resuelto. Por ejemplo, con saldo 4 y un pedido de 6 unidades, el descuento confirmado deja un saldo de -2.
>
> La regularización requiere verificar la causa de la diferencia. Si corresponde a un ingreso real de productos, el administrador registra la cantidad ingresada mediante «Cargar stock», con una referencia que permita identificar su procedencia. En el ejemplo, una carga real de 5 unidades lleva el saldo de -2 a 3; no a 5. Si corresponde a un error de registro, se utiliza un ajuste basado en una comprobación del inventario y se documenta su causa. El ajuste no debe utilizarse para ocultar faltantes ni para simular productos que no existen. Ambos mecanismos generan movimientos con usuario, cantidad y saldos anterior y resultante.
>
> La posibilidad de continuar con faltantes se justifica únicamente como una decisión operativa informada mientras se verifica o completa la disponibilidad; no constituye una garantía de producción ni de entrega. El sistema actual registra la advertencia y la confirmación, pero no administra un circuito de reposición, una fecha de regularización ni un bloqueo de entrega por faltantes. Esos límites se mantienen explícitos en esta entrega.
>
> Antes de equiparar un conteo físico con el saldo del sistema, debe definirse cómo se consideran las unidades ya apartadas para pedidos. El modelo actual no separa reservas y existencias físicas. Si se adopta un saldo de disponibilidad que descuente reservas, un conteo físico sin descontarlas podría duplicar disponibilidad. Esa separación debe resolverse al corregir la política de stock; no se presume existente por cambiar la redacción del informe.

**Nota de implementación futura:** los ejemplos anteriores describen la aritmética disponible en `consumeOrderStock` y `PATCH /api/products/:id/stock`. No se ha incorporado un nuevo proceso de regularización automática ni una nueva validación de entrega.

### 3.13. Precisar los efectos de cada transición sobre el saldo actual

**Estado:** Pendiente en el informe.

La regla técnica actual considera que una orden tiene sus cantidades descontadas en En Producción, Completado y Entregado. Pendiente, En Diseño y Cancelado no pertenecen a ese conjunto. Es una descripción del algoritmo actual, no una justificación de recuperabilidad física.

| Operación | Efecto que realiza el código actual sobre `products.current_stock` |
| :--- | :--- |
| Alta en Pendiente; avance Pendiente → En Diseño | Sin movimiento de stock. |
| Avance En Diseño → En Producción | Descuenta las cantidades de la orden y registra `consumo`. Ante faltantes, requiere confirmar «Avanzar igual». |
| Avance En Producción → Completado | No descuenta nuevamente y no reintegra. |
| Avance Completado → Entregado | No descuenta nuevamente y no reintegra. |
| Retroceso Entregado → Completado o En Producción; Completado → En Producción | Sin movimiento: la orden permanece dentro del conjunto con descuento aplicado. |
| Retroceso desde En Producción, Completado o Entregado hacia Pendiente o En Diseño | Reintegra todas las cantidades descontadas y registra `reintegro`. La validez de devolverlas todas depende de la recuperabilidad y debe corregirse según 3.14. |
| Retroceso En Diseño → Pendiente | Sin movimiento: no se había aplicado el descuento. |
| Cancelación desde Pendiente o En Diseño | Sin movimiento: no se había aplicado el descuento. |
| Cancelación desde En Producción o Completado | Reintegra todas las cantidades descontadas, sin comprobar si son recuperables. Es la limitación observada por la profesora. |
| Cancelación desde Entregado o nueva cancelación desde Cancelado | Rechazada, sin movimiento. |
| Reactivación de Cancelado a Pendiente o En Diseño | Sin movimiento de stock. |
| Reactivación de Cancelado a En Producción o Completado | Vuelve a descontar las cantidades completas. El destino no puede superar el estado previo a cancelar. |

**Cambio concreto en HU22:**

- **Página:** 16, cuarto criterio de HU22 (el que comienza «Dado un pedido que no está en Pendiente»).
- **Buscar:** `si la orden deja de estar en producción, reintegra al stock las cantidades descontadas`.
- **No sustituirlo por «cada vez que sale de En Producción»:** eso seguiría incluyendo erróneamente el avance a Completado.
- **Reemplazar el criterio completo por esta descripción explícita del comportamiento actual:**

> **Dado** un pedido para el que se permite un retroceso, **cuando** el usuario confirma el destino, **entonces** el sistema registra el nuevo estado y su historial. Si el origen es En Producción, Completado o Entregado y el destino es Pendiente o En Diseño, la implementación actual reintegra las cantidades descontadas. Si ambos estados pertenecen al conjunto En Producción, Completado y Entregado, o el retroceso es de En Diseño a Pendiente, el saldo no cambia. El reintegro total de la implementación actual está sujeto a la corrección por recuperabilidad documentada en las reglas de negocio.

**Agregar inmediatamente después este criterio sobre avance normal:**

> **Dado** un pedido que ya tiene aplicado el descuento de productos, **cuando** avanza de En Producción a Completado o de Completado a Entregado, **entonces** el sistema conserva el descuento existente, sin realizar otro descuento ni un reintegro.

**Después de implementar 3.14:** reemplazar la mención a «reintegra las cantidades descontadas» por el criterio de cantidades recuperables y dejar de presentar la limitación como vigente. No declarar la corrección implementada antes de verificar el cambio.

### 3.14. Reintegro según recuperabilidad: regla del taller y brecha del sistema

**Estado:** Pendiente en el informe. En el código: `Implementado y verificado` el 05/11/2026. Los textos de esta sección que describen la brecha corresponden a la versión anterior del sistema; al trasladarlos, usar la regla implementada descripta al inicio de esta guía.

**Aclaración de Facundo:** al cancelar, los productos generalmente pueden utilizarse para otro cliente, pero depende del producto. Esto permite justificar un reintegro cuando quedan unidades reutilizables; no permite asumir recuperación total por el solo hecho de cancelar o retroceder una orden.

**Regla de negocio que debe orientar la corrección:**

- Una cancelación o un retroceso no crea existencias físicas.
- Se pueden reintegrar unidades antes afectadas al pedido si efectivamente quedan disponibles para otro trabajo, con el mismo significado y unidad del producto de origen.
- Unidades personalizadas sin reutilización, dañadas o consumidas no vuelven al stock disponible. Si solo parte del renglón es recuperable, el reintegro debe ser parcial.
- Llegar a Completado no provoca un reintegro. Cancelar un Completado requiere la misma evaluación de recuperabilidad; el nombre del estado no prueba que el producto pueda venderse a otro cliente.
- Un eventual consumo de papel, tinta u otros insumos debe tratarse por su propio mecanismo cuando se implemente HU15. No se repone materia prima porque se cancele un pedido que la utilizó.

**Brecha comprobada:** `restockOrder` suma todas las cantidades de `order_products`. No tiene una cantidad recuperable por renglón ni un control sobre personalización, daño o utilización. Por eso no alcanza con renombrar `consumo` a «reserva» o declarar que todos los productos siguen disponibles. Es necesario ajustar la lógica y la interfaz en la futura programación.

**Propuesta funcional para desarrollar posteriormente:** confirmar por renglón qué cantidad vuelve a estar disponible, distinguirla de la cantidad no recuperable y conservar la trazabilidad de ambas. La forma de identificar tipos de producto y capturar esa decisión debe detallarse con Claude antes de programar; todavía no existe en el sistema. El movimiento `reintegro` debe representar la cantidad efectivamente devuelta al saldo, con su usuario y pedido relacionado.

**Interacción que también debe resolverse:** si se reintegra solo una parte, la reactivación no puede volver a descontar ciegamente el renglón completo, porque parte de su descuento anterior sigue vigente. De igual modo, cuando hubo saldo negativo se debe distinguir la anulación de cantidades comprometidas pero nunca disponibles de la devolución de unidades físicas recuperadas. La corrección debe revisar cancelación, retroceso, reactivación y faltantes en conjunto; no limitarse al botón Cancelar.

**Texto para incorporar en «Transiciones y reintegros», dentro de la nueva sección de reglas de Sprint 4:**

> El avance normal de En Producción a Completado y de Completado a Entregado conserva el descuento aplicado: no reintegra ni vuelve a descontar cantidades. Los retrocesos dentro de esos tres estados también conservan ese descuento. La implementación actual lo revierte por completo al retroceder a Pendiente o En Diseño, o al cancelar desde En Producción o Completado.
>
> La revisión del negocio determinó que esa devolución total solo es válida cuando todas las unidades afectadas al pedido siguen siendo reutilizables. En el taller, la posibilidad de reutilización depende del producto: pueden existir unidades recuperables, productos personalizados que no sirven para otro cliente y recuperaciones parciales. Por lo tanto, se requiere que los reintegros reflejen las cantidades realmente disponibles después de la operación y que las unidades no recuperables no se sumen al inventario.
>
> Se registra como corrección funcional pendiente la identificación y confirmación de cantidades recuperables por renglón, junto con el ajuste de retrocesos y reactivaciones para evitar movimientos duplicados. El sistema actual no realiza esa distinción y reintegra todos los renglones; esta limitación no se considera resuelta únicamente mediante la presente aclaración documental. La relación entre reservas, déficit registrado y existencias físicas también debe definirse en esa corrección.

**Cambios concretos en HU24 para reflejar el estado real y el ajuste requerido:**

1. **Páginas 10 y 19, descripción de la historia:** después de aplicar 3.4, reemplazar la descripción completa por: «Como administrador/operador, quiero cancelar un pedido con motivo recomendado y registrar el tratamiento de los productos afectados, para mantener la baja lógica de la orden y la trazabilidad de su inventario». Esta redacción no promete que todo producto vuelva al stock.
2. **Página 19, cuarto criterio de aceptación:** sustituir por la descripción explícita del estado actual: «Dado un pedido en En Producción o Completado, cuando el usuario abre la cancelación, entonces la implementación actual muestra y reintegra al confirmar todas las cantidades de sus renglones en una transacción atómica. Este comportamiento requiere la corrección por recuperabilidad descripta en las reglas de negocio; no comprueba recuperación física». Mantener los otros tres criterios, incluido el motivo opcional.
3. **Debajo de ese criterio, agregar el siguiente como requisito de corrección, rotulado `Pendiente de implementación`:** «Dado un pedido que ya tiene cantidades descontadas, cuando se confirma su cancelación y se determina qué unidades siguen siendo reutilizables, entonces solo esas unidades se reintegran al stock; las cantidades consumidas, dañadas o personalizadas sin posibilidad de reutilización no aumentan el saldo disponible. El sistema conserva el detalle de la decisión y evita duplicar el reintegro». Resolver también el caso de compromisos sin existencias indicado arriba antes de implementar.
4. **Página 19, mockup de cancelación:** conservarlo como representación de la implementación actual y agregar debajo: «La pantalla actual devuelve todos los renglones. Se requiere su adaptación para distinguir cantidades recuperables y no recuperables según producto». No dibujar un selector de recuperación como si ya existiera.
5. **Página 20, subtareas:** conservar las estimaciones históricas del Sprint 4. Agregar una tarea de corrección separada, «Revisar reintegro por recuperabilidad y consistencia con retroceso, reactivación y faltantes», con estimación pendiente de refinamiento; no incorporar horas inventadas ni sumarla silenciosamente a las 32 h propuestas para Listados e Informes.
6. **HU22, página 16:** además de la precisión de 3.13, agregar como requisito de corrección que un retroceso no recupere automáticamente productos ya inutilizables. La reactivación deberá descontar únicamente lo necesario conforme al saldo ya afectado por esa orden.

**Cómo presentar esta corrección a la profesora:** separar el comportamiento observado en la demo, la regla real aclarada con el responsable del proyecto y el ajuste todavía pendiente. Después de programarlo, actualizar criterios, mockup y evidencia para describir una única regla implementada. Hasta entonces, no afirmar que el sistema ya decide qué se puede recuperar.

### 3.15. Evidencia pendiente para demostrar los efectos sobre stock

**Estado:** Casos ejecutados como pruebas automatizadas el 05/11/2026 (`server/tests/stock.test.js`, todos superados). Falta capturar la evidencia visual para el informe.

**Dónde incorporar la evidencia cuando exista:** después de «Reglas de negocio y alcance del stock» y antes del video, con el título «Verificación de movimientos de stock». Mientras no se ejecuten, mantener la tabla siguiente como plan de verificación; no rotularla como pruebas superadas.

En los ejemplos de recuperación se utiliza un único producto medido en unidades, con saldo inicial 10 y cantidad de pedido 4, salvo indicación contraria. Los resultados de la política corregida son objetivos de verificación, no resultados del código actual.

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

**Evidencia a conservar por caso:** orden y producto utilizados, estado anterior y final, saldo anterior y resultante, cantidad y tipo de movimiento, usuario, y motivo o decisión de recuperación cuando corresponda. Mostrar el historial del producto además del cambio visual de estado de la orden. En casos sin movimiento, comprobar que no se agregaron descuentos ni reintegros.

---

## 4. Dónde insertar el Sprint 5 y cómo preparar su carátula

**Estado:** Pendiente en el informe.

- **Ubicación actual:** después de la página 21, titulada «Video», que contiene el enlace `video-parcial2`.
- **Cómo:** situar el cursor después del enlace e insertar un salto de página. En la versión actual, la carátula nueva comenzaría en la página 22; si antes se corrigen formatos o se agregan mejoras del Sprint 4, ese número cambiará.
- **Conservar:** el enlace del video existente pertenece al Sprint 4. No moverlo al Sprint 5 ni renombrarlo como una evidencia del nuevo sprint.
- **Título principal:** aplicar el mismo nivel de título usado para «Sprint 3» y «Sprint 4».

**Texto para incorporar en la carátula interna:**

> **Sprint 5 - Listados e Informes**
>
> **Proyecto:** JYF Lab - Sistema de gestión para taller de diseño gráfico e impresión.
>
> **Carrera y materia:** Desarrollo de Software - Práctica Profesionalizante III.
>
> **Semestre y año:** 6.º semestre - 2026.
>
> **Integrante:** Facundo Audagna.
>
> **Docente:** Gallardo Nadia.
>
> **Contenido de la entrega:** planificación del Sprint Backlog, historias de usuario, criterios de aceptación, prototipos de interfaz y subtareas técnicas estimadas.

Después de la carátula, insertar otro salto de página y desarrollar los apartados siguientes:

1. Objetivo y situación inicial.
2. Alcance y reglas comunes.
3. Sprint Backlog.
4. Historias de Usuario de Listados e Informes.
5. Estimación, prioridades y dependencias.

No agregar una retrospectiva final, pruebas ejecutadas o video del Sprint 5 antes de realizar esas actividades.

---

## 5. Objetivo, situación inicial y reglas comunes del Sprint 5

**Estado:** Propuesta para validar.

**Dónde:** después de la carátula interna y antes del nuevo Sprint Backlog.

### 5.1. Objetivo y situación inicial

**Texto para incorporar:**

> **Objetivo y situación inicial**
>
> El Sprint 5 se orienta a planificar el módulo de Listados e Informes de JYF Lab. Su objetivo es facilitar el seguimiento del taller y la consulta de información consolidada mediante filtros, agrupaciones, indicadores y descargas en PDF, utilizando los datos registrados en los módulos existentes.
>
> Al iniciar esta planificación, el proyecto cuenta con gestión de pedidos y sus estados, catálogo de productos, inventario de insumos, movimientos de stock de productos, administración de usuarios y un Dashboard conectado a la base de datos. La consulta de pedidos y el comprobante PDF individual corresponden al Sprint 4 y se utilizarán como antecedentes para las nuevas consultas.
>
> Respecto de las historias postergadas en el Sprint 3, el núcleo de Pedidos de HU13 se desarrolló mediante HU19 a HU24 y el bloqueo de acceso de HU18 cuenta con implementación. HU12 dispone de listado y alta rápida de clientes, pero no de su gestión integral. HU16 dispone de indicadores operativos reales, aunque continúa pendiente parte del alcance original. HU14, HU17 y el consumo automático de materias primas de HU15 permanecen pendientes.
>
> La devolución del Sprint 4 requiere además corregir la política de reintegros: el sistema devuelve actualmente todos los productos descontados al cancelar o realizar determinados retrocesos, pero la reutilización depende del producto y del trabajo realizado. Esa corrección funcional se registra por separado; la documentación de Listados e Informes no la presenta como implementada ni absorbe su esfuerzo dentro de las estimaciones propuestas.
>
> Para esta entrega se propone un módulo de consulta con cinco vistas: seguimiento de pedidos, stock crítico, presupuestos por período, productos solicitados y movimientos de stock de productos. Una sexta historia contempla la exportación de sus resultados a PDF. El alcance se documenta como trabajo planificado, sujeto a validación antes de comenzar su implementación.

### 5.2. Alcance y reglas comunes

**Texto para incorporar:**

> **Alcance y reglas comunes**
>
> 1. El módulo se ubicará en una sección denominada «Informes». Sus operaciones serán de consulta y exportación; generar un listado o un informe no modificará pedidos, existencias, precios ni estados.
> 2. Se entenderá por listado una consulta de registros individuales con filtros y ordenamiento. Los informes resumirán datos mediante agrupaciones, cantidades e importes. El comprobante de una orden seguirá disponible en Pedidos como una función independiente.
> 3. Administradores y operadores podrán consultar seguimiento de pedidos, stock crítico y movimientos de productos. Los informes de presupuestos y de importes por producto se reservarán al administrador. Los mismos permisos se aplicarán a las descargas PDF y se verificarán en el servidor.
> 4. Las consultas por período tendrán fechas Desde y Hasta obligatorias, inicialmente el primer día del mes en curso y el día actual. Ambos extremos serán inclusivos. Se utilizará la fecha de registro del pedido, salvo que el listado permita elegir expresamente fecha de entrega. En movimientos se utilizará la fecha del movimiento. La consulta de stock crítico representará existencias actuales y no llevará un filtro histórico de fechas.
> 5. Las fechas y horas se interpretarán de forma consistente con la operación del taller en Argentina. Un rango inválido o con Desde posterior a Hasta se informará antes de consultar. El servidor también validará los filtros, los identificadores y los valores permitidos.
> 6. Los filtros se aplicarán mediante «Consultar». «Limpiar filtros» restaurará sus valores iniciales. Cambiar un campo sin consultar no cambiará el resultado aplicado; el PDF corresponderá a los filtros de la última consulta exitosa, que se mostrarán junto a sus resultados.
> 7. Los listados se paginarán de a 10 registros en pantalla, con orden estable. Las cantidades e importes de resumen se calcularán sobre todos los resultados filtrados. Cambiar de página no cambiará esos totales. La exportación incluirá todo el resultado filtrado, conservando su orden.
> 8. Los importes serán presupuestos expresados en pesos argentinos, basados en los valores guardados en pedidos y sus renglones. No representarán facturación, cobros ni rentabilidad. Los estados y datos descriptivos serán los vigentes al consultar; elegir un período pasado no reconstruirá el estado histórico de cada pedido a esa fecha.
> 9. No se sumarán cantidades de productos o insumos con unidades de medida distintas. Los resúmenes de inventario mostrarán cantidades de registros y los valores por ítem; los importes monetarios sí podrán consolidarse según las reglas de cada informe.
> 10. Las vistas distinguirán carga, resultado vacío y error; permitirán volver a intentar una consulta fallida y no presentarán resultados anteriores como si correspondieran a una consulta fallida. Se indicarán los filtros aplicados y la fecha y hora de generación.
> 11. El stock y sus movimientos corresponden a saldos registrados por el sistema. Mientras siga pendiente la corrección de recuperabilidad, un movimiento de reintegro histórico no prueba que todas sus unidades hayan quedado físicamente disponibles. Los informes no corrigen esa limitación ni reconstruyen decisiones que no fueron registradas.

**Límites de alcance para incorporar debajo del texto:**

- No incluye terminar los ABM de Clientes o Diseños ni el perfil personal.
- No incorpora facturación, pagos, costos de producción, márgenes ni integración con servicios externos.
- No implementa HU15 ni crea un historial de movimientos de insumos inexistente.
- No exige nuevas tablas de negocio: parte de los datos disponibles. Los ajustes técnicos de índices se evaluarán durante el desarrollo si son necesarios.
- Propone PDF como único formato de exportación inicial. Excel, CSV, envíos por correo y gráficos adicionales quedan fuera de esta propuesta.

---

## 6. Sprint Backlog del Sprint 5

**Estado:** Propuesta para validar.

**Dónde:** después de «Alcance y reglas comunes».

**Texto para incorporar antes de la tabla:**

> **Sprint Backlog**
>
> Este Backlog contiene las Historias de Usuario propuestas para el Sprint 5 - Listados e Informes. Se enfoca en consultar y consolidar la información existente del taller, con criterios de filtrado, reglas de cálculo y permisos definidos. Las historias continúan la numeración del Sprint 4, desde HU25 hasta HU30. Sus estimaciones corresponden al esfuerzo técnico previsto, no a horas ya trabajadas.

| Nro. | Historia de Usuario | Prioridad | Estimación | Dependencias |
| :--- | :--- | :--- | :--- | :--- |
| HU25 | **Listado de seguimiento de pedidos:** Como operador/administrador, quiero consultar pedidos por cliente, estado, fecha y situación de entrega, con un resumen del resultado, para organizar el trabajo y detectar atrasos o retiros pendientes. | Alta | 5 h | HU19 y HU22, con implementación existente. |
| HU26 | **Listado consolidado de stock crítico:** Como operador/administrador, quiero consultar productos e insumos activos cuyo stock sea menor o igual al mínimo, para identificar agotados, faltantes y necesidades de reposición. | Alta | 4 h | Catálogos de Insumos y Productos; criterio de stock crítico existente. |
| HU27 | **Informe de presupuestos por período:** Como administrador, quiero consultar la cantidad y los importes presupuestados de pedidos registrados en un período, agrupados por estado, para evaluar la actividad comercial del taller. | Alta | 5 h | HU20 y HU24, con implementación existente. |
| HU28 | **Informe de productos solicitados:** Como administrador, quiero conocer qué productos fueron solicitados en los pedidos de un período y sus importes históricos, para analizar la demanda registrada y planificar el catálogo. | Media | 5 h | HU20 y `order_products`, con implementación existente. |
| HU29 | **Listado global de movimientos de stock de productos:** Como operador/administrador, quiero consultar movimientos por período, producto, tipo y usuario, para rastrear cargas, ajustes, consumos y reintegros. | Media | 5 h | `product_stock_movements` y su registro, con implementación existente. |
| HU30 | **Exportación de listados e informes a PDF:** Como usuario autorizado, quiero descargar el resultado completo de una consulta con sus filtros y resúmenes, para compartir o archivar la información del taller. | Alta | 8 h | HU25 a HU29 para la cobertura completa; PDFKit ya utilizado en HU21. |
| **Total** | **6 historias propuestas** | | **32 h** | |

**Aclaración para la edición:** utilizar las cinco columnas de la consigna. La dependencia de una tabla o un módulo existente no representa una nueva historia a desarrollar. Si la tabla ocupa más de una página, repetir la fila de encabezados.

---

## 7. Historias de Usuario de Listados e Informes

**Estado de todas las historias:** `Implementado y verificado` en el código el 05/11/2026 (ver [verificacion-stock-y-sprint5.md](./verificacion-stock-y-sprint5.md)); pendientes de incorporar al informe. Los mockups de esta sección siguen siendo prototipos de planificación: para evidencia, usar capturas de la aplicación.

**Dónde:** después de la tabla del Sprint Backlog. Reiniciar la lista numerada en «1. HU25»; no continuar la lista del Sprint 4.

Los bloques siguientes constituyen el contenido propuesto para trasladar al informe. Las referencias a archivos al final de cada historia son notas para el trabajo posterior, no requisitos de presentación de la cátedra. Los mockups son esquemas de planificación con datos ilustrativos; no son capturas de funciones implementadas.

### 7.1. HU25 - Listado de seguimiento de pedidos

**Historia de Usuario:** Como operador/administrador, quiero consultar pedidos por cliente, estado, fecha y situación de entrega, con un resumen del resultado, para organizar el trabajo y detectar atrasos o retiros pendientes.

**Criterios de aceptación:**

1. **Dado** un usuario administrador u operador autenticado, **cuando** ingresa a Informes y elige «Seguimiento de pedidos», **entonces** puede consultar por cliente, estado, tipo de fecha (registro o entrega), rango Desde/Hasta y situación de entrega.
2. **Dado** que se aplica una consulta válida, **cuando** se muestran sus resultados, **entonces** cada pedido presenta N.º de Orden, cliente, fecha de registro, fecha de entrega, estado y situación de entrega, ordenado por fecha de entrega ascendente y por identificador de orden ascendente en los empates, con 10 registros por página.
3. **Dado** que el usuario selecciona «Atrasados», **cuando** consulta, **entonces** obtiene únicamente pedidos Pendiente, En Diseño o En Producción con fecha de entrega anterior al día actual. Un pedido Completado se identifica como listo para entregar y, si su fecha pasó, como retiro vencido; no se cuenta como atraso de producción.
4. **Dado** que el usuario selecciona una situación, **cuando** consulta, **entonces** «Vencen hoy» incluye Pendiente, En Diseño, En Producción y Completado con entrega en el día actual; «Listos para entregar» incluye Completado; «Todos» no restringe por situación e incluye Entregado y Cancelado si los demás filtros lo permiten. Los filtros seleccionados se combinan.
5. **Dado** un resultado filtrado, **cuando** se muestra el resumen, **entonces** se indican la cantidad total de pedidos y las cantidades de atrasados, vencimientos de hoy y listos para entregar de ese mismo resultado, sin depender de la página visible. Esas categorías pueden superponerse y no se presentan como sumandos de un total.
6. **Dado** un rango inválido, **cuando** el usuario intenta consultar, **entonces** se muestra un mensaje junto a las fechas y no se ejecuta la consulta. **Dado** un rango válido sin coincidencias, **cuando** finaliza la consulta, **entonces** se muestra «Sin pedidos para los filtros seleccionados» y un resumen con ceros.
7. **Dado** un pedido del listado, **cuando** el usuario selecciona «Ver ficha», **entonces** accede a su detalle de solo lectura. La vista de informes no ofrece alta, edición ni cambios de estado.

**Prototipo de interfaz / mockup:**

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

**Subtareas técnicas - estimación total: 5 h:**

| Subtarea | Estimación |
| :--- | ---: |
| Preparar la ruta protegida `/informes`, su acceso en el menú y la estructura compartida de filtros/resultados. Esta base se cuenta una sola vez, en HU25. | 1 h |
| Implementar la consulta de seguimiento y el resumen con los mismos filtros, reutilizando las reglas existentes de estados y atrasos. | 1,5 h |
| Implementar la vista, paginación, filtros aplicados y acceso a la ficha de solo lectura. | 1,5 h |
| Verificar combinaciones de filtros, límites de fechas, resumen con más de una página, vacío y acceso de ambos roles. | 1 h |
| **Total** | **5 h** |

**Referencia para el trabajo posterior:** `server/routes/orders.js`, `server/routes/dashboard.js`, `src/pages/Pedidos.jsx`, `src/pages/Dashboard.jsx`, `src/App.jsx` y `src/components/Layout.jsx`. La diferencia con HU19 está en las situaciones operativas, el resumen filtrado y su integración en Informes; no se vuelve a desarrollar el ABM.

### 7.2. HU26 - Listado consolidado de stock crítico

**Historia de Usuario:** Como operador/administrador, quiero consultar productos e insumos activos cuyo stock sea menor o igual al mínimo, para identificar agotados, faltantes y necesidades de reposición.

**Criterios de aceptación:**

1. **Dado** un administrador u operador autenticado, **cuando** elige «Stock crítico» y consulta, **entonces** obtiene productos e insumos activos con `stock actual <= stock mínimo`, pudiendo filtrar por tipo (Todos, Productos o Insumos) y por nombre.
2. **Dado** un ítem inactivo, **cuando** se genera el listado, **entonces** ese ítem no se incluye aunque tenga stock igual o inferior al mínimo.
3. **Dado** un resultado, **cuando** se muestra cada ítem, **entonces** se informa tipo, nombre, unidad, stock actual, stock mínimo y diferencia hasta el mínimo, calculada como `máximo(stock mínimo - stock actual, 0)`. Un ítem igual al mínimo se incluye aunque esa diferencia sea cero.
4. **Dado** un producto con stock negativo, **cuando** aparece en el listado, **entonces** se conserva su valor y se identifica como «Faltante»; si el stock es cero se identifica como «Agotado»; si es positivo y no supera el mínimo se identifica como «Crítico». La diferencia hasta el mínimo no se presenta como una orden de compra ni garantiza dejar de estar en situación crítica.
5. **Dado** un resultado filtrado, **cuando** se muestra su resumen, **entonces** se indica la cantidad de productos y de insumos críticos. No se suman stocks ni diferencias de distintos ítems o unidades de medida.
6. **Dado** que hay varios resultados, **cuando** se ordenan y paginan, **entonces** aparecen primero los faltantes, luego los agotados y luego los demás críticos; dentro de cada grupo, por tipo, nombre e identificador. Se muestran 10 registros por página.
7. **Dado** que no existen coincidencias, **cuando** termina la consulta, **entonces** se muestra «No hay ítems en stock crítico para los filtros seleccionados» y contadores en cero. La vista no permite modificar el inventario.

**Prototipo de interfaz / mockup:**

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

**Subtareas técnicas - estimación total: 4 h:**

| Subtarea | Estimación |
| :--- | ---: |
| Implementar la consulta consolidada de productos e insumos activos, con filtros y clasificación de criticidad. | 1,5 h |
| Construir la vista con unidades, diferencia hasta el mínimo, contadores y paginación. | 1,5 h |
| Verificar valores negativos, cero, igualdad con el mínimo, exclusión de inactivos, filtros y ambos roles. | 1 h |
| **Total** | **4 h** |

**Referencia para el trabajo posterior:** `schema.sql`, `server/routes/supplies.js`, `server/routes/products.js`, `server/routes/dashboard.js`, `src/pages/Insumos.jsx` y `src/pages/Productos.jsx`. Puede utilizarse una consulta consolidada con `UNION ALL` y una identidad compuesta por tipo e ID para evitar confundir un producto con un insumo que tenga el mismo identificador.

### 7.3. HU27 - Informe de presupuestos por período

**Historia de Usuario:** Como administrador, quiero consultar la cantidad y los importes presupuestados de pedidos registrados en un período, agrupados por estado, para evaluar la actividad comercial del taller.

**Criterios de aceptación:**

1. **Dado** un administrador autenticado, **cuando** elige «Presupuestos por período», define Desde/Hasta y consulta, **entonces** se consideran los pedidos cuya fecha de registro pertenece al período inclusivo y se agrupan por su estado actual.
2. **Dado** un período con pedidos, **cuando** se genera el informe, **entonces** se muestra una fila por cada estado: Pendiente, En Diseño, En Producción, Completado, Entregado y Cancelado, con cantidad de pedidos e importe presupuestado. Los estados sin pedidos muestran cero.
3. **Dado** que existen pedidos cancelados, **cuando** se calculan los indicadores principales, **entonces** se excluyen de la cantidad e importe de pedidos no cancelados y se muestran aparte, con su cantidad e importe cancelado.
4. **Dado** que existe al menos un pedido no cancelado, **cuando** se calcula el presupuesto promedio, **entonces** se divide la suma de `orders.total_budgeted` de esos pedidos por su cantidad. Si no hay ninguno, el promedio es cero. Cada pedido se contabiliza una sola vez aunque tenga varios renglones o cambios de estado.
5. **Dado** que se modificaron precios del catálogo después del registro de pedidos, **cuando** se genera el informe, **entonces** sus importes se obtienen de los totales guardados en las órdenes, sin recalcularlos con precios actuales. Los valores se identifican como presupuestos, sin presentarlos como facturación o cobros.
6. **Dado** un operador autenticado, **cuando** intenta acceder al informe o a su descarga mediante una solicitud directa, **entonces** el servidor deniega el acceso con 403 y la interfaz no ofrece esa vista.
7. **Dado** un período válido sin pedidos, **cuando** termina la consulta, **entonces** se muestran las filas e indicadores en cero y el mensaje «No hay pedidos registrados en el período seleccionado». Si las fechas son inválidas, se informa el error y no se genera el informe.

**Prototipo de interfaz / mockup:**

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

**Subtareas técnicas - estimación total: 5 h:**

| Subtarea | Estimación |
| :--- | ---: |
| Implementar consulta agregada por estado y los indicadores de pedidos no cancelados/cancelados con reglas monetarias consistentes. | 2 h |
| Aplicar autorización de administrador y validación del período en la API. | 0,5 h |
| Implementar filtros, indicadores, tabla de estados y aclaraciones del informe en la interfaz. | 1,5 h |
| Verificar cálculos con varias líneas por pedido, cancelados, período vacío y denegación al operador. | 1 h |
| **Total** | **5 h** |

**Referencia para el trabajo posterior:** `orders.total_budgeted`, `orders.creation_date`, `orders.status` y `server/middleware/requireAdmin.js`. Sumar desde la cabecera de órdenes; un JOIN directo con detalles o historial puede multiplicar indebidamente los totales.

### 7.4. HU28 - Informe de productos solicitados

**Historia de Usuario:** Como administrador, quiero conocer qué productos fueron solicitados en los pedidos de un período y sus importes históricos, para analizar la demanda registrada y planificar el catálogo.

**Criterios de aceptación:**

1. **Dado** un administrador autenticado, **cuando** elige «Productos solicitados» y consulta un período, **entonces** el informe considera renglones de pedidos registrados en ese período cuyo estado actual sea distinto de Cancelado, con filtro opcional por producto.
2. **Dado** un conjunto de renglones, **cuando** se agrupan, **entonces** se obtiene una fila por producto con su nombre y unidad, cantidad solicitada total, cantidad de pedidos distintos que lo contienen e importe presupuestado acumulado.
3. **Dado** que existen renglones con precios históricos diferentes para un mismo producto, **cuando** se calcula su importe, **entonces** se suman los valores `order_products.subtotal` guardados. No se multiplica la cantidad total por el precio vigente del catálogo.
4. **Dado** un producto hoy inactivo con pedidos no cancelados del período, **cuando** se genera el informe, **entonces** sus renglones se conservan en el resultado. La baja del catálogo no elimina su participación histórica.
5. **Dado** que el usuario elige ordenar por cantidad solicitada o por importe presupuestado, **cuando** consulta, **entonces** se aplica ese orden descendente, con nombre e identificador como desempate y 10 productos por página. Por defecto se ordena por importe. Si compara cantidades de unidades diferentes, la interfaz aclara que no son directamente equivalentes.
6. **Dado** un resultado filtrado, **cuando** se presenta el resumen, **entonces** se muestra el número de productos distintos y el importe presupuestado acumulado de todas sus filas. No se suma una cantidad general que mezcle packs, unidades u otras medidas. Se aclara que el resultado representa productos solicitados, no ventas cobradas ni consumo físico de stock.
7. **Dado** un operador, **cuando** solicita el informe o su PDF, **entonces** se deniega el acceso. **Dado** un administrador con filtros válidos sin coincidencias, **cuando** termina la consulta, **entonces** se muestra «Sin productos solicitados para los filtros seleccionados», con resumen en cero.

**Prototipo de interfaz / mockup:**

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

**Subtareas técnicas - estimación total: 5 h:**

| Subtarea | Estimación |
| :--- | ---: |
| Implementar agregación de renglones por producto, conteo de pedidos distintos, filtros y ordenamientos permitidos. | 2 h |
| Aplicar autorización de administrador y conservar productos inactivos con registros en el período. | 0,5 h |
| Implementar tabla, filtros, resumen, ordenamiento y paginación. | 1,5 h |
| Verificar precios históricos diferentes, cancelados, productos inactivos, unidades y acceso por rol. | 1 h |
| **Total** | **5 h** |

**Referencia para el trabajo posterior:** `orders`, `order_products` y `products`. El conteo de pedidos por producto no debe sumarse como si fuera un total de órdenes: un mismo pedido puede contener varios productos. Los nombres y unidades provienen del catálogo actual; el sistema no congela sus descripciones históricas.

### 7.5. HU29 - Listado global de movimientos de stock de productos

**Historia de Usuario:** Como operador/administrador, quiero consultar movimientos por período, producto, tipo y usuario, para rastrear cargas, ajustes, consumos y reintegros.

**Criterios de aceptación:**

1. **Dado** un administrador u operador autenticado, **cuando** elige «Movimientos de stock» y consulta, **entonces** puede filtrar por período de registro del movimiento, producto, tipo (Todos, Stock inicial, Carga, Ajuste, Consumo o Reintegro) y usuario responsable.
2. **Dado** un resultado, **cuando** se muestran los movimientos, **entonces** cada registro informa fecha y hora, producto y unidad, tipo, cantidad con signo, stock anterior, stock resultante, usuario, orden relacionada y motivo, con 10 registros por página y orden de fecha/hora descendente e identificador descendente.
3. **Dado** un consumo o un reintegro asociado a un pedido, **cuando** se consulta, **entonces** se muestra el número de orden relacionado. Si no hay orden se indica «Sin orden asociada»; si no hay usuario se indica «Sistema / sin usuario registrado» y si no hay motivo, «Sin motivo informado».
4. **Dado** un ajuste por conteo físico que no produjo diferencias, **cuando** se obtiene el listado, **entonces** se conserva el movimiento de cantidad cero y se muestran iguales el stock anterior y el resultante.
5. **Dado** un producto actualmente inactivo, **cuando** tiene movimientos que cumplen los filtros, **entonces** esos registros se conservan y el producto se puede seleccionar para consultarlos.
6. **Dado** un resultado filtrado, **cuando** se muestra el resumen, **entonces** se indica la cantidad de movimientos y la cantidad de productos distintos. Solo si se filtró un único producto se informa además la variación neta del período como suma de cantidades con signo, sin presentarla como stock actual.
7. **Dado** que el usuario consulta esta vista, **cuando** obtiene los resultados, **entonces** no puede alterar ni eliminar movimientos. Se aclara que la cobertura corresponde a registros de productos existentes desde que se incorporó la auditoría; no incluye movimientos de insumos ni reconstruye operaciones anteriores no registradas.
8. **Dado** un período válido sin movimientos, **cuando** termina la consulta, **entonces** se muestra «No hay movimientos para los filtros seleccionados» y un resumen en cero. Si ocurre un error, se informa y se permite reintentar.

**Prototipo de interfaz / mockup:**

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

**Subtareas técnicas - estimación total: 5 h:**

| Subtarea | Estimación |
| :--- | ---: |
| Implementar consulta global con relaciones a producto, usuario y orden, filtros, orden estable y resumen. | 2 h |
| Implementar vista de solo lectura con motivos, cantidades con signo, filtros y paginación. | 2 h |
| Verificar filtros combinados, registros sin orden/usuario/motivo, ajuste cero, inactivos y ambos roles. | 1 h |
| **Total** | **5 h** |

**Referencia para el trabajo posterior:** `product_stock_movements`, `server/db/stockMovements.js` y `GET /api/products/:id/movements`. La tabla registra cantidades con signo. Su existencia no implica que haya un historial completo de toda la vida del producto.

**Efecto de la devolución sobre esta HU:** al implementar la política de recuperación de 3.14, revisar el detalle que deberá mostrar este listado y su PDF para distinguir cantidades recuperadas y no recuperables. No interpretar automáticamente todos los reintegros anteriores como recuperaciones físicas verificadas, ni recalcular o modificar el historial desde una vista de informes.

### 7.6. HU30 - Exportación de listados e informes a PDF

**Historia de Usuario:** Como usuario autorizado, quiero descargar el resultado completo de una consulta con sus filtros y resúmenes, para compartir o archivar la información del taller.

**Criterios de aceptación:**

1. **Dado** que el usuario realizó una consulta válida con resultados, **cuando** presiona «Descargar PDF», **entonces** el servidor genera un archivo con todos los registros que cumplen los filtros aplicados, en el mismo orden de la consulta y con los indicadores calculados para el conjunto completo, aunque la pantalla muestre una sola página.
2. **Dado** que la consulta no se realizó, está cargando, falló o no produjo resultados, **cuando** se presenta la vista, **entonces** el botón de descarga permanece deshabilitado. Un cambio de filtros sin consultar no cambia silenciosamente el alcance de la descarga: se utiliza la última consulta exitosa identificada en pantalla.
3. **Dado** un documento generado, **cuando** se abre, **entonces** se identifican JYF Lab, nombre del listado o informe, filtros y período o aclaración de existencias actuales, fecha y hora de generación, usuario emisor, detalle, resumen y numeración de páginas. Se mantienen las unidades y aclaraciones de negocio de la vista de origen.
4. **Dado** que los resultados ocupan varias páginas o tienen textos extensos, **cuando** se genera el PDF, **entonces** se repiten los encabezados de tabla, se ajusta la altura de las filas y no se superponen, recortan ni pierden datos. Los importes llevan dos decimales y las cantidades conservan su signo y unidad cuando corresponda.
5. **Dado** que cambió información entre la consulta de pantalla y la descarga, **cuando** el servidor vuelve a consultar, **entonces** aplica los mismos filtros sobre los datos vigentes e informa en el PDF su propia fecha y hora de generación. La interfaz avisa que el archivo se genera con datos actualizados y puede diferir de la consulta previa; no se promete una captura inmutable de pantalla.
6. **Dado** un usuario sin sesión o un operador que solicita un informe reservado al administrador, **cuando** intenta descargar mediante la API, **entonces** el servidor devuelve 401 o 403 según corresponda, sin generar ni entregar el documento. Un tipo de informe o filtros inválidos se rechazan con 400.
7. **Dado** que ocurre un error durante la descarga, **cuando** se informa al usuario, **entonces** puede reintentar sin perder sus filtros aplicados y no se guarda una respuesta de error como si fuera un PDF válido. Si al regenerar ya no hay registros, se informa y no se descarga un archivo vacío.
8. **Dado** un resultado exportable, **cuando** finaliza la descarga, **entonces** se propone un nombre identificable, por ejemplo `jyf-seguimiento-pedidos-2026-09-15.pdf`, y la operación no modifica registros de negocio.

**Prototipo de interfaz / mockup:**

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

**Subtareas técnicas - estimación total: 8 h:**

| Subtarea | Estimación |
| :--- | ---: |
| Preparar endpoints de descarga con validación, permisos y reutilización de las consultas de cada listado/informe. | 1,5 h |
| Implementar plantilla PDFKit con encabezados, filtros, usuario, pie, paginado y tratamiento de filas extensas. | 2,5 h |
| Adaptar columnas, resúmenes y aclaraciones para las cinco vistas. | 1,5 h |
| Integrar descarga, estado de generación y manejo de respuestas de error en frontend. | 1 h |
| Verificar cobertura completa de resultados, PDF de varias páginas, nombres extensos, unidades, importes y permisos. | 1,5 h |
| **Total** | **8 h** |

**Referencia para el trabajo posterior:** PDFKit ya figura en `server/package.json` y se usa en `server/routes/orders.js`. Se reutiliza la dependencia; el código actual del comprobante no resuelve automáticamente el diseño de informes multipágina.

---

## 8. Criterios de interfaz y presentación de los prototipos

**Estado:** Propuesta para validar.

**Dónde en el informe:** como un apartado breve después de las historias o como notas junto a los mockups. No es necesario copiar los detalles de archivos.

**Texto para incorporar:**

> **Criterios de diseño de las interfaces**
>
> Las vistas compartirán navegación, filtros, botones, mensajes y formato de datos con el resto de JYF Lab. El resultado mostrará primero los filtros aplicados y los indicadores; luego, el detalle. La información de estado se expresará mediante texto además de color, para no depender exclusivamente de señales visuales.
>
> Los controles tendrán etiquetas visibles y navegación por teclado, con foco reconocible. Se diferenciarán los estados de carga, vacío, error y generación de archivos. El módulo se revisará en escritorio y en las dos orientaciones de la tablet de referencia, evitando desbordes de página y manteniendo accesibles los botones principales.
>
> Los prototipos de esta entrega son representaciones de baja fidelidad. Las pruebas futuras verificarán que un usuario pueda aplicar filtros, interpretar el resultado y descargarlo sin confundir datos presupuestados con facturación ni resultados actuales con una reconstrucción histórica.

**Cómo preparar las figuras en Google Docs:**

1. Recrear los esquemas de la sección 7 con tablas o una herramienta de prototipado, o conservarlos como bloques monoespaciados si entran legibles. No usar texto justificado dentro del dibujo.
2. En las tablas anchas, separar datos secundarios en una segunda línea, como en los ejemplos, antes de reducir la tipografía.
3. Colocar cada pie debajo de su figura. Los rótulos S5-1 a S5-6 son una numeración por sprint; si el informe utiliza numeración general, adaptarlos a la secuencia que corresponda.
4. Mantener el título, mockup y pie juntos. Los botones «Descargar PDF» representados en las cinco vistas se implementarán mediante HU30; su dibujo no implica que cada HU duplique esa tarea.
5. Mostrar las vistas reservadas al administrador únicamente en el prototipo de ese rol o con su aclaración. El operador conserva las vistas autorizadas.

---

## 9. Estimaciones, prioridad y orden de trabajo previsto

**Estado:** Propuesta para validar.

**Dónde:** después de las historias y de las notas de interfaz.

**Texto para incorporar:**

> **Estimación, prioridades y dependencias**
>
> Se utiliza estimación en horas a partir de la descomposición de cada historia en consulta de datos, controles de acceso, interfaz y verificación. Las subtareas suman 32 horas de esfuerzo técnico. Son valores iniciales que deberán revisarse según la capacidad disponible, sin tratarlos como horas reales consumidas ni como una fecha de entrega comprometida.
>
> Se priorizan el seguimiento de pedidos y el stock crítico por su utilidad diaria, y el informe de presupuestos por su aporte a la evaluación de actividad. Los productos solicitados y el listado global de movimientos tienen prioridad media. La exportación tiene prioridad alta, pero depende de que estén definidas las consultas que exportará.
>
> El orden sugerido es establecer la base de Informes con HU25, incorporar HU26 y HU27, continuar con HU28 y HU29 y completar la cobertura de exportación de HU30. La plantilla PDF podrá comenzar sobre la primera consulta terminada, sin esperar a que estén implementadas todas las vistas.

| Historia | Desarrollo de consulta, acceso e interfaz | Verificación incluida | Total |
| :--- | ---: | ---: | ---: |
| HU25 | 4 h | 1 h | 5 h |
| HU26 | 3 h | 1 h | 4 h |
| HU27 | 4 h | 1 h | 5 h |
| HU28 | 4 h | 1 h | 5 h |
| HU29 | 4 h | 1 h | 5 h |
| HU30 | 6,5 h | 1,5 h | 8 h |
| **Total** | **25,5 h** | **6,5 h** | **32 h** |

**Capacidad y riesgos que deben validarse antes del compromiso:**

- La disponibilidad de Facundo y la duración efectiva del sprint todavía no están informadas. No afirmar que estas 32 h entran en una semana ni equiparar esfuerzo con tiempo calendario.
- Las 32 h no incluyen el tiempo ya invertido en esta revisión ni la edición manual y exportación del informe académico. Tampoco contienen una reserva separada para imprevistos.
- Tampoco incluyen la corrección funcional por recuperabilidad solicitada a partir de la devolución del Sprint 4. Antes de programar, descomponer y estimar ese trabajo por separado, incluyendo cancelación, retroceso, reactivación, faltantes y verificación de efectos sobre inventario. Si se incorpora al mismo Sprint 5, actualizar el backlog y el total; no mantener 32 h como si lo cubrieran.
- La mayor incertidumbre está en los PDF con varias páginas, textos extensos y coherencia con las cinco consultas. Si el alcance cambia, reestimar HU30 y actualizar los totales.
- Si la capacidad es menor, revisar primero HU28 y HU29. Si se retira alguna historia del Sprint Backlog, actualizar también las dependencias y la cobertura de HU30; no dejarla comprometida a exportar una vista postergada.
- En cada consulta verificar que los filtros y las reglas de inclusión se compartan entre detalle, resumen y exportación. Una diferencia en esos criterios produce informes inconsistentes aunque la pantalla parezca correcta.

---

## 10. Índice, formato y cierre de la edición

**Estado:** Pendiente en el informe.

### 10.1. Índice automático

- **Página actual:** 2.
- **Qué hacer:** incorporar los nuevos títulos mediante estilos, no escribiendo a mano sus páginas en el índice.
- **Entradas nuevas:** Sprint 5 - Listados e Informes; Objetivo y situación inicial; Alcance y reglas comunes; Sprint Backlog; Historias de Usuario de Listados e Informes; Criterios de diseño de las interfaces, si se conserva como apartado; Estimación, prioridades y dependencias.
- **Nueva entrada dentro de Sprint 4:** «Reglas de negocio y alcance del stock», con los subapartados de 3.11 a 3.14. Incorporar «Verificación de movimientos de stock» cuando se agregue el plan o la evidencia, identificando claramente su estado.
- **Cómo:** una vez terminada la edición, actualizar el índice y verificar los números después de exportar. Mantener las entradas históricas de Sprint 3, Sprint 4 y Video.

### 10.2. Formato solicitado

Según la consigna, página 6 del PDF / impresa como pág. 7:

- Fuente Arial, Calibri o similar; tamaño 11 para el cuerpo.
- Interlineado 1,15.
- Texto del cuerpo justificado.
- Márgenes de 2,5 cm en los cuatro bordes.
- Numeración de páginas obligatoria y continua en el documento acumulado.
- Imágenes con pie y numeración.
- Mantener un nombre claro del archivo; para el parcial, entregar PDF con el mismo nombre de archivo que se viene utilizando.

**Verificación visual:** revisar todas las páginas nuevas y las anteriores que se hayan modificado. Confirmar que no haya tablas cortadas sin encabezado, títulos aislados al pie, figuras ilegibles, líneas fuera del margen o recuadros partidos. No modificar a mano los números del índice.

### 10.3. Lista de control de la documentación

- [ ] Corregir los puntos pendientes de las secciones 3.3 a 3.8 que correspondan al informe final.
- [ ] Resolver documentalmente las tres observaciones de la profesora según la matriz 3.10.
- [ ] Diferenciar `order_supplies`, `order_products` y `product_stock_movements`, sin declarar HU15 implementada.
- [ ] Quitar de HU23 la promesa de evitar quiebres y explicar el saldo negativo, su regularización y los límites del modelo actual.
- [ ] Precisar en HU22 que avanzar a Completado o Entregado no reintegra stock.
- [ ] Documentar que la reutilización depende del producto y que los reintegros totales actuales requieren corrección funcional.
- [ ] Mantener separados los criterios actuales y los requisitos de recuperación pendientes; no afirmar que se programaron.
- [ ] Estimar por separado la corrección de cancelación, retroceso, reactivación y faltantes antes de incorporarla al backlog.
- [ ] Ejecutar y adjuntar evidencia de los casos de 3.15 cuando corresponda; hasta entonces, conservarlos como pendientes.
- [ ] Mantener la cronología del Sprint 3 y agregar la situación actual al inicio del Sprint 5.
- [ ] Validar el alcance propuesto de HU25 a HU30 con Facundo.
- [ ] Insertar la carátula interna después del video del Sprint 4.
- [ ] Incorporar objetivo, alcance, reglas comunes y tabla con las cinco columnas pedidas.
- [ ] Desarrollar las seis HU con descripción, criterios, un mockup y subtareas en horas.
- [ ] Mantener coherencia entre permisos de vista, API y PDF en la planificación.
- [ ] Identificar los datos de los mockups como ilustrativos.
- [ ] Mantener «presupuestos» y «productos solicitados» como términos del alcance; no sustituirlos por facturación o cobros.
- [ ] Confirmar que subtareas, historias y resumen sumen 32 h, o actualizar todo si se cambia el alcance.
- [ ] Completar la validación de capacidad antes de presentar el backlog como compromiso definitivo.
- [ ] Contrastar con el material de clases de Listados e Informes si se consigue el archivo mencionado por la consigna.
- [ ] Actualizar índice, numeración, figuras y formato.
- [ ] Exportar y revisar el PDF final.
- [ ] Cambiar los estados de esta guía únicamente después de comprobar la edición.

---

## 11. Referencia para la futura programación de Claude

**Estado:** Ejecutado. Las rutas propuestas existen desde el 05/11/2026 con los nombres indicados; la tabla siguiente se conserva como antecedente de la planificación.

**Prioridad incorporada por la devolución:** preparar primero una orden específica para la corrección de recuperabilidad de 3.14, con sus reglas de cancelación, retroceso, reactivación y faltantes, y estimarla por separado. Esa corrección puede requerir cambios de datos, API e interfaz distintos de las consultas de informes. La indicación de no agregar tablas o escrituras por defecto en la tabla siguiente se limita al módulo de Listados e Informes; no restringe el diseño que resulte necesario para corregir el inventario.

Una vez validado el alcance, Codex preparará las instrucciones de implementación con contratos de respuesta y verificaciones concretas. La propuesta documental apunta a esta estructura:

| Elemento | Situación actual | Orientación propuesta |
| :--- | :--- | :--- |
| Pantalla y navegación | No existe `/informes`. | Crear una vista de Informes y agregar el acceso en `src/App.jsx` y `src/components/Layout.jsx`. Reutilizar estilos y componentes compartidos. |
| API de consultas | No existe `/api/reports`. | Crear un router específico, montado en `server/index.js`, con consultas protegidas de solo lectura. |
| Consultas | Existen filtros de pedidos, stock crítico e historial por producto. | Reutilizar reglas y extraer lógica común donde convenga; no copiar cálculos diferentes para pantalla y PDF. |
| Permisos | `verifyToken` y `requireAdmin` disponibles. | Autenticar todas las consultas y descargas. Restringir HU27 y HU28 al administrador. |
| Persistencia | Tablas necesarias disponibles en el esquema. | No agregar escrituras ni ejecutar migraciones por defecto para generar informes. |
| PDF | PDFKit utilizado para una orden individual. | Incorporar una plantilla consolidada con filas de altura variable, encabezados repetidos y numeración. |
| Verificación | Existen antecedentes manuales documentados; no hay script de tests en los `package.json` revisados. | Preparar datos y casos controlados para filtros, cálculos, roles, fechas límite y exportación; revisar el PDF visualmente. |

**Rutas tentativas para definir al preparar las órdenes de programación:**

- `GET /api/reports/orders` - HU25.
- `GET /api/reports/critical-stock` - HU26.
- `GET /api/reports/budgets` - HU27, solo administrador.
- `GET /api/reports/requested-products` - HU28, solo administrador.
- `GET /api/reports/stock-movements` - HU29.
- `GET /api/reports/:report/pdf` - HU30, con una lista cerrada de tipos permitidos y autorización según el informe.

Estas rutas **no existen actualmente** y son nombres propuestos. No declararlas como endpoints implementados en el informe de planificación.

**Cierre de decisiones para implementación (05/11/2026):** comenzar por la corrección del stock y continuar con las cinco vistas y sus PDF. Mantener «Avanzar igual», bloquear Entregado por faltantes de esa orden y confirmar por renglón qué trabajo se conserva al reactivar. La orden para Claude adopta HU27/HU28 solo para administrador, PDF como formato inicial y las reglas de período/estados actuales descriptas aquí. Las 32 h siguen siendo una estimación de Listados e Informes; el trabajo de inventario debe registrarse por separado. Los estados de implementación y las verificaciones académicas se actualizan después de realizar el trabajo, no al cerrar estas decisiones.
