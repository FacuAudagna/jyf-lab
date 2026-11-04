# Guía de Cambios para el Informe General (Parcial 1 - Sprint 2)

Este documento detalla las modificaciones exactas que debés realizar en tu informe general (`GrupoAudagna_Carpeta_Parcial1 (1).pdf`) para corregir la interpretación del **ABM de Soporte** y alinear el documento con el desarrollo real del proyecto.

---

## 1. Redefinición Conceptual del Módulo
**Sección a Modificar**: Introducción al Sprint 2 y definición de la Entidad.

* **Error Actual**: Se presenta a "Productos" como la entidad de soporte. Sin embargo, en un laboratorio de diseño gráfico e impresión, el producto final es altamente personalizado o forma parte del núcleo transaccional (varía de precio, composición, tamaño, etc.).
* **Corrección sugerida**: Explicar que la entidad de soporte elegida es **"Insumos" (`supplies`)**.
  * *Texto a incorporar*: 
    > "Para el desarrollo del ABM de Soporte, se seleccionó la entidad **Insumos**. En el contexto de un laboratorio gráfico, los insumos (papeles, soportes físicos, tintas, vinilos) actúan como el catálogo de referencia estable que alimenta las transacciones del negocio (cálculo de costos de pedidos, stock crítico). Esta entidad cumple con los requisitos del ABM de soporte: tiene un ciclo de vida largo, sufre pocas variaciones directas, y es consumido transversalmente por el módulo de pedidos."

---

## 2. Ajustes en el Sprint Backlog (Sprint 2)
**Sección a Modificar**: Tabla de Historias de Usuario del Sprint 2 (Página 11 del PDF).

Con la eliminación de la original HU08 (Actualización de Perfil) y HU10 (Baja Lógica de Usuarios), el Sprint Backlog queda redefinido con un total de 11 historias de usuario para todo el proyecto (4 del Sprint 1 + 7 del Sprint 2). 

Debés renombrar, reordenar y reenfocar las historias de usuario del Sprint 2 para que queden de la siguiente manera, corrigiendo además sus dependencias lógicas internas:

| Código | Historia de Usuario | Prioridad | Estimación | Dependencias |
| :--- | :--- | :--- | :--- | :--- |
| **HU05** | **Consulta de Insumos**: Como operador/administrador, quiero listar y filtrar los insumos por nombre o estado, visualizando el proveedor para consultar la disponibilidad en tiempo real. | Alta | 4hs | Ninguna |
| **HU06** | **Gestión de Roles y Permisos**: Como administrador, quiero asignar roles (Admin/Operador) para restringir quién puede modificar costos o desactivar insumos. | Alta | 4hs | HU02 |
| **HU07** | **Control de Acceso por Rol**: Como sistema, quiero validar el token y rol del usuario para impedir que un operador acceda a configuraciones críticas. | Alta | 3hs | HU06 |
| **HU08** | **Validación de Datos y Reglas de Insumos**: Como sistema, quiero validar que el nombre, proveedor, costo y stock actual sean obligatorios (con costo unitario mayor a cero), y gestionar automáticamente el estado según el stock. | Alta | 2hs | Transversal |
| **HU09** | **Alta de Insumos**: Como administrador, quiero registrar nuevos insumos (con datos como nombre, descripción, unidad de medida, stock actual, stock mínimo, costo unitario y proveedor) para mantener actualizado el catálogo de J&F. | Alta | 5hs | HU07, HU08 |
| **HU10** | **Modificación de Insumo**: Como administrador u operador, quiero actualizar los costos unitarios, stocks, nombres y proveedores de insumos existentes para reflejar cambios en compras o inventario (carga de stock). | Media | 3hs | HU09 |
| **HU11** | **Baja Lógica de Insumo**: Como administrador, quiero marcar un insumo como 'Inactivo' para evitar que se asocie a nuevas órdenes, sin perder la trazabilidad de los pedidos históricos. | Media | 2hs | HU09 |

---

## 3. Modificaciones en Criterios de Aceptación y Subtareas
**Sección a Modificar**: Detalles individuales de Historias de Usuario (Páginas 12-14 del PDF).

Debés ajustar los títulos, códigos de HU y los criterios de aceptación en el informe:

### Para HU05 (Consulta de Insumos):
* **Criterios de Aceptación**:
  * Cambiar "tabla con todos los productos registrados, incluyendo columnas para Código, Nombre, Precio base y Estado" por:
    * *"El sistema debe mostrar una tabla con todos los insumos registrados, conteniendo: Nombre, Proveedor, Stock actual (con la unidad de medida correspondiente), Stock mínimo, Costo unitario y Estado."*
    * *"Al hacer clic en una fila, el sistema debe desplegar una ficha detallada con la descripción completa del insumo y la trazabilidad (quién lo creó, en qué fecha/hora, y quién realizó la última modificación)."*
  * Cambiar "filtrar los resultados por Nombre del producto" por *"filtrar los resultados por Nombre del insumo en tiempo real"*.

### Para HU06 (Gestión de Roles y Permisos):
* **Título de la Historia**:
  * Cambiar "Como administrador, quiero asignar roles (Admin/Operador) para restringir quién puede modificar precios o eliminar productos" por:
    * *"Como administrador, quiero asignar y modificar roles (Admin/Operador) para restringir quién puede modificar costos o desactivar insumos."*
* **Criterios de Aceptación**:
  * Cambiar "cambiar el rol de un usuario mediante un selector (ej: Administrador, Operador, Cliente)" por:
    * *"El sistema debe permitir cambiar el rol de un usuario mediante un selector (Administrador, Operador)."* *(Nota: Se remueve el rol "Cliente" ya que los clientes pertenecen a una base de datos comercial separada y no tienen acceso de logueo al panel del sistema).*

### Para HU07 (Control de Acceso por Rol):
* **Criterios de Aceptación**:
  * Cambiar "Las opciones de edición, alta o baja lógica de productos..." por:
    * *"Las opciones de edición, alta o baja lógica de insumos deben estar ocultas visualmente para usuarios con roles restrictivos (ej: Operador)."*

### Para HU08 (Validación y Reglas de Insumos):
* **Criterios de Aceptación**:
  * *"El nombre del insumo, el proveedor, el costo unitario y el stock actual son obligatorios en la creación y edición."*
  * *"El costo unitario de un insumo debe ser obligatoriamente un valor numérico decimal estrictamente mayor a cero (costo > 0)."*
  * *"Todo insumo se crea en estado activo, aunque su stock inicial sea 0."*
  * *"Un insumo solo se desactiva manualmente: si su stock queda en 0, sigue activo y se muestra en las alertas de stock crítico."*
  * *"Si un insumo inactivo recibe una carga de stock (aumento de stock actual), el sistema debe activarlo automáticamente (`is_active = true`)."*
  * ~~*"El sistema debe retornar un error si se intenta activar manualmente un insumo con stock en 0."*~~ **Reemplazado (octubre 2026):** *"Si se intenta activar manualmente un insumo con stock en 0, el sistema debe advertir que quedará en stock crítico y permitir confirmar la reactivación."* (ver `docs/10-sprint4-implementacion-pedidos.md`, sección 7.9).

### Para HU09 (Alta de Insumos):
* **Criterios de Aceptación**:
  * Modificar para exigir los campos correctos de la materia prima:
    * *"El formulario de alta debe requerir de forma obligatoria: Nombre, Unidad de medida, Stock inicial, Stock mínimo de alerta y Costo por unidad. Debe permitir ingresar campos opcionales como Descripción detallada y Proveedor principal."*
    * *"Al registrarse un insumo, el sistema debe capturar el ID del usuario de la sesión activa y guardarlo automáticamente en el registro de auditoría (`created_by` y `updated_by`)."*

### Para HU10 (Modificación de Insumo):
* **Criterios de Aceptación**:
  * Cambiar "El formulario de modificación debe permitir actualizar Nombre, Descripción y Precio base del producto..." por:
    * *"El formulario de modificación debe permitir actualizar: Nombre, Unidad de medida, Stock actual (carga de stock), Stock mínimo, Costo unitario, Descripción y Proveedor."*
    * *"Al guardar los cambios, el sistema debe registrar de forma automática el ID del usuario autenticado que realiza la modificación en `updated_by` y actualizar la fecha y hora en `updated_at`."*
    * *"Si al editar se carga stock a un insumo inactivo, el sistema debe activarlo automáticamente. Que el stock quede en 0 no lo desactiva: la baja es solo manual."*
* **Subtareas Técnicas (Estimación Total: 3hs)**:
  * Cambiar "Crear el endpoint de modificación (/api/products/:id)" por:
    * *"Modificar el endpoint PUT (/api/supplies/:id) para que sea accesible por administradores y operadores, aplicando el control de trazabilidad de auditoría en la base de datos (1.5h)."*
  * Cambiar "Diseñar el formulario de edición en React" por:
    * *"Integrar el formulario de edición en React reutilizando el modal de insumos y cargando los datos correspondientes (1h)."*
  * Cambiar "Implementar la lógica de envío y guardado" por:
    * *"Implementar la lógica de actualización en el frontend con alertas visuales de confirmación de éxito y manejo de errores (0.5h)."*

### Para HU11 (Baja Lógica de Insumo):
* **Criterios de Aceptación**:
  * Ajustar el comportamiento en cascada y auditoría:
    * *"Al desactivar un insumo (baja lógica), éste debe dejar de aparecer como opción seleccionable al presupuestar nuevos pedidos o recetas de productos finales, pero se mantendrá visible en listados históricos de auditoría."*
    * *"El sistema debe registrar qué administrador realizó la desactivación y guardar el timestamp en `updated_at` y `updated_by`."*

---

## 4. Sección de Auditoría e Integridad
Es importante destacar en el informe cómo se resuelven las exigencias de la cátedra para el Sprint 2:
1. **Auditoría**: Describir que los insumos registran automáticamente la fecha de última actualización (`updated_at`) y el usuario que realizó la acción (`updated_by` / `created_by`).
2. **Control de Roles**: Especificar que los usuarios con rol `operador` solo tienen acceso de lectura (HU05) mediante una interfaz simplificada sin botones de acción rápida, mientras que el rol `admin` dispone del control total del inventario.
3. **Control de Stock**: Explicar que los insumos agotados siguen activos y se destacan en las alertas de stock crítico (insignia del menú y Dashboard); la baja de un insumo es siempre una decisión manual del administrador.

---

## 5. Inconsistencias entre el Informe PDF y el Desarrollo Real

Al contrastar el informe original (`GrupoAudagna_Carpeta_Parcial1 (1).pdf`) con la base de código actual del sistema, se identificaron las siguientes discrepancias que debés ajustar en tu informe para evitar observaciones de la cátedra:

### A. Historias de Usuario declaradas en el PDF original que NO están implementadas
En el backlog del PDF original figuraban dos historias que no han sido codificadas en este sprint:
1. **HU08 (Actualización de Perfil)**: No está desarrollada (no existe la vista de perfil ni la funcionalidad de cambiar contraseña personal).
2. **HU10 (Baja Lógica de Usuarios)**: No está desarrollada (en [Users.jsx](file:///c:/Users/Facu/Desktop/Escritorio/Carpetas/TAREAS/Practica%20Profecionalizante%201/jyf-lab/src/pages/Users.jsx) solo se permite listar y asignar roles, sin opción de desactivación de cuentas).

> [!TIP]
> **Solución aplicada**: Se eliminaron ambas historias del Sprint Backlog del Sprint 2 y se reenumeró la lista de HU05 a HU11 para reflejar exclusivamente lo desarrollado.

### B. Historias de Usuario preexistentes (Sprint 1)
1. **HU06 (Gestión de Roles)** y **HU07 (Control de Acceso)**: Ya están implementadas en el sistema. Sin embargo, conceptualmente corresponden a la infraestructura de autenticación y seguridad que habitualmente pertenece al Sprint 1. Se aconseja presentarlas como preexistentes si el alcance del Sprint 2 debe limitarse únicamente al ABM de Soporte.

### C. Resumen del Alcance Realizado en Sprint 2 (Catálogo de Insumos)
El desarrollo real se concentró en el módulo de **Insumos (`supplies`)**:
* **HU05 (Consulta de Insumos)**: Desarrollada (filtros por nombre, estado, y panel de detalles con trazabilidad).
* **HU08 (Validación y Reglas de Stock)**: Desarrollada (validaciones numéricas y automatización del estado por stock).
* **HU09 (Alta de Insumo)**: Desarrollada (creación modal).
* **HU10 (Modificación de Insumo)**: Desarrollada (edición modal).
* **HU11 (Baja Lógica de Insumo)**: Desarrollada (desactivación manual).
