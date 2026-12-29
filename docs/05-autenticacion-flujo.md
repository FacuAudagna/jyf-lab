# Flujo de Autenticación Completo

Este documento explica cómo funciona el sistema de autenticación de JYF Lab: alta con nombre de usuario y correo opcional, verificación condicional, inicio de sesión por nombre de usuario y cambio/recuperación de contraseña por correo.

## Tecnologías y Herramientas Utilizadas
- **PostgreSQL**: Almacena usuarios y credenciales de forma segura (`username` obligatorio y único; `email` opcional).
- **Bcryptjs**: Hashea contraseñas antes de guardarlas (nunca se guardan en texto plano).
- **JSON Web Tokens (JWT)**: Mantiene la sesión activa mediante cookies `httpOnly`.
- **Nodemailer**: Envío de correos (verificación cuando se informó email opcional y enlaces de cambio/recuperación de contraseña). Configurado con SMTP real (Brevo, Resend o Gmail) en producción y Ethereal en desarrollo local.

## 1. Registro de Usuario
1. El usuario completa el formulario en `/register` ingresando **nombre de usuario** (obligatorio), **correo electrónico (opcional)** y **contraseña**.
2. El frontend envía un `POST` a `/api/auth/register`.
3. El backend verifica que el nombre de usuario (insensible a mayúsculas) y, si se informó, el correo electrónico no estén duplicados, y valida la política de contraseñas.
4. Hashea la contraseña con `bcryptjs`.
5. **Dos caminos según si informó correo:**
   - **Sin correo (`email = NULL`):** se inserta con `is_verified = TRUE` y sin token de verificación. La cuenta queda lista para iniciar sesión de inmediato con su nombre de usuario.
   - **Con correo opcional:** se genera `verification_token` con `crypto`, se inserta con `is_verified = FALSE`, se envía el correo con `/verify-email?token=...` y el frontend indica revisar la bandeja antes de ingresar.
6. El primer usuario registrado en una base vacía obtiene rol `admin`; los siguientes reciben rol `operador`.

## 2. Verificación de Correo Electrónico (solo si el usuario registró email)
1. El usuario hace clic en el enlace del correo y llega a `/verify-email` en React.
2. React extrae el `token` de la URL e invita a confirmar manualmente con un botón *(evita falsos errores por escaneo automático de clientes de correo o StrictMode)*.
3. Al confirmar, se hace `GET /api/auth/verify/:token`.
4. Si el token coincide, el backend marca `is_verified = TRUE` y borra `verification_token`.

## 3. Inicio de Sesión (por Nombre de Usuario)
1. El usuario ingresa a `/login` con su **nombre de usuario** y contraseña (`POST /api/auth/login`).
2. El backend busca el usuario por `LOWER(username) = LOWER($1)`.
3. Si la cuenta tiene correo electrónico cargado y `is_verified = FALSE`, responde `403` pidiendo verificarlo.
4. Compara el hash de la contraseña con `bcrypt.compare` y verifica que `is_active` no sea `false`.
5. Si es válido, genera un JWT (válido 8 horas) y lo envía en una **cookie HTTP-Only** (`sameSite` configurable por `COOKIE_SAMESITE`, por defecto `'strict'`, y `secure: true` en producción/HTTPS).
6. El frontend actualiza el estado global usando `AuthContext`.

## 3.1. Expiración de la Sesión (Interceptor Global de Axios)
1. `AuthContext.jsx` registra un interceptor de respuestas (`axios.interceptors.response.use`) que revisa todas las peticiones de la aplicación.
2. Si una petición devuelve `401 Unauthorized` mientras hay un usuario logueado, el interceptor limpia la sesión (`setUser(null)`), marca `sessionExpired` y redirige a `/login`.
3. La pantalla de login muestra el aviso "Tu sesión caducó. Ingresá nuevamente para continuar." hasta que el usuario vuelve a iniciar sesión.
4. Los 401 de `/api/auth/login` (credenciales inválidas) y `/api/auth/me` (chequeo inicial sin sesión) se ignoran, porque son respuestas esperadas y no una sesión caducada.

## 4. Cambio y Recuperación de Contraseña por Correo

El sistema soporta tres caminos para cambiar o restablecer la contraseña mediante correo electrónico:

### 4.1. Olvidé mi contraseña (desde `/login`, sin sesión)
1. El usuario hace clic en "¿Olvidaste tu contraseña?" e ingresa su **nombre de usuario** y su **correo electrónico**.
2. El backend (`POST /api/auth/forgot-password`) verifica que el usuario exista, esté activo y tenga ese correo registrado (para impedir que terceros sin sesión tomen cuentas creadas sin correo).
3. Si coincide, genera un `reset_token` válido por 1 hora y envía el enlace `/reset-password?token=...`.

### 4.2. Solicitar enlace desde Mi Perfil (`/perfil`, con sesión activa)
1. En **Mi Perfil**, además del cambio directo con contraseña actual (`PUT /api/auth/password`), el usuario puede solicitar un enlace de cambio ingresando un **correo electrónico destino** (`POST /api/auth/password-reset-link`).
2. Si la cuenta aún no tiene correo asociado, puede marcar la opción para guardarlo también en su cuenta para futuras recuperaciones.
3. El backend genera un `reset_token` válido por 1 hora y envía el enlace `/reset-password?token=...` al correo indicado.

### 4.3. Asistencia de Administrador (desde `/usuarios`)
1. Si un usuario creado sin correo olvidó su contraseña, un administrador puede abrir **Gestión de Usuarios**, hacer clic en el botón de llave junto a ese usuario e indicar el **correo electrónico** donde enviar el enlace (`POST /api/users/:id/send-password-reset`).
2. El enlace abre `/reset-password?token=...`, donde el usuario define su nueva contraseña (`POST /api/auth/reset-password`), se actualiza el hash en PostgreSQL y se limpian `reset_token` y `reset_token_expires`.
