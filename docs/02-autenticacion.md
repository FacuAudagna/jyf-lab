# Módulo de Autenticación

La seguridad de la aplicación está gestionada mediante **JSON Web Tokens (JWT)** almacenados de forma segura en **httpOnly cookies**.

## ¿Por qué httpOnly cookies?
Guardar el token en `localStorage` permite que cualquier script malicioso (ataque XSS) pueda leerlo y robar la sesión. Al usar cookies `httpOnly`, el navegador se encarga de enviarlo en cada petición de forma automática, pero bloquea el acceso desde el código JavaScript, aumentando drásticamente la seguridad.

## Flujo de Login (Paso a paso)

1. **Frontend (`Login.jsx`)**: El usuario ingresa su **nombre de usuario** (`username`) y `password`.
2. **Contexto (`AuthContext.jsx`)**: La función `login` envía un POST a `/api/auth/login` con `{ username, password }`.
3. **Backend (`server/routes/auth.js`)**:
   - Busca al usuario en la BD por `LOWER(username) = LOWER($1)` (insensible a mayúsculas).
   - Si el usuario registró un correo electrónico opcional que aún no verificó, bloquea el ingreso con `403`. Si la cuenta se creó sin correo, queda activa al registrarse (`is_verified = true`).
   - Compara la contraseña plana enviada con el hash de la BD usando `bcrypt.compare`.
   - Verifica que `is_active` no sea `false`.
   - Si es correcta, genera un token JWT firmado con `JWT_SECRET` (incluye `id`, `username`, `email` opcional y `role`).
   - Se envía la respuesta al frontend y se inyecta una cookie `httpOnly` llamada `token` en los headers de respuesta HTTP (con `sameSite` configurable vía `COOKIE_SAMESITE`, por defecto `'strict'`).
4. **Respuesta Frontend**: El `AuthContext` recibe los datos del usuario (sin el password), actualiza su estado `user`, y re-renderiza la app.
5. **Redirección**: Al detectar el usuario, React Router navega al `/dashboard`.

## Persistencia de Sesión (`/me`)
Cuando el usuario recarga la página (F5):
1. El estado de React se limpia.
2. El `useEffect` dentro de `AuthContext.jsx` se dispara.
3. Se hace una petición GET a `/api/auth/me`. Como axios está configurado con `withCredentials: true`, la cookie viaja automáticamente.
4. El backend verifica la cookie usando el middleware `verifyToken.js`.
5. Si es válida, devuelve los datos del usuario y se restaura la sesión visualmente.

## Cerrar Sesión (Logout)
Se envía un POST a `/api/auth/logout`. El backend simplemente responde con un comando al navegador para que elimine la cookie `token` (`res.clearCookie('token')`). En el frontend se setea el usuario a `null`.

## Protección de Rutas (Frontend)
El componente `ProtectedRoute.jsx` envuelve las rutas privadas. Si un usuario no está logueado y trata de acceder a `/dashboard`, este componente lo redirige de inmediato a `/login`. También permite protección por roles si pasamos el prop `allowedRoles={['admin']}`.

## Gestión de Perfil Propio y Política de Contraseñas (HU17 A + Correo Opcional)
Ambos roles (`admin` y `operador`) disponen de la pantalla `/perfil` (`src/pages/Profile.jsx`), accesible desde el menú lateral (**Mi Perfil**) o la cabecera superior:
- **Campos de solo lectura:** correo electrónico opcional (`email`), rol asignado (`role`), vigencia (`is_active`) y fecha de alta (`created_at`).
- **Edición del nombre de usuario (`PUT /api/auth/profile`):** opera estrictamente sobre `req.user.id` (ignora cualquier intento de enviar `role`, `email`, `is_active` o `id_user`), valida unicidad insensible a mayúsculas y actualiza la cabecera en tiempo real mediante `AuthContext.updateUser`.
- **Cambio de contraseña directo (`PUT /api/auth/password`):** solicita `current_password`, `new_password` y `confirm_password`. Una contraseña actual incorrecta devuelve **HTTP 400** (`INVALID_CURRENT_PASSWORD`) y **no 401**, de modo que el interceptor global de Axios no expulsa la sesión activa. Al actualizar la clave se invalidan `reset_token` y `reset_token_expires`.
- **Cambio de contraseña por correo (`POST /api/auth/password-reset-link`):** el usuario autenticado puede solicitar un enlace seguro de cambio de contraseña indicando el correo destino (incluso si se registró sin correo, con opción de guardarlo en su cuenta si aún no tiene uno).
- **Asistencia de administrador (`POST /api/users/:id/send-password-reset`):** desde **Gestión de Usuarios**, un administrador puede enviar un enlace de restablecimiento de contraseña a cualquier usuario indicando el correo destino (útil para cuentas creadas sin correo).
- **Política compartida de contraseñas:** mínimo 8 caracteres con al menos una mayúscula, una minúscula y un dígito (`/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/`), validada tanto en cliente (`src/utils/password.js`) como en servidor (`server/domain/password.js`) en registro, recuperación por token y cambio de contraseña.
- **Tratamiento de otras sesiones:** como los JWT emitidos son sin estado (*stateless*, vencimiento 8 h), otras sesiones ya abiertas con el mismo usuario siguen vigentes hasta su expiración salvo que el usuario cierre sesión o un administrador desactive la cuenta (`verifyToken.js` consulta `role` e `is_active` en PostgreSQL en cada solicitud y revoca el acceso al instante con `401`).
