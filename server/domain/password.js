// Política compartida de contraseñas del proyecto (registro, recuperación y cambio desde Mi Perfil).
// Mismo criterio que en el frontend (src/utils/password.js).

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
const PASSWORD_POLICY_MESSAGE = 'La contraseña debe tener al menos 8 caracteres, incluyendo mayúsculas, minúsculas y números.';

const validatePassword = (password) => {
  if (typeof password !== 'string' || !PASSWORD_REGEX.test(password)) {
    return PASSWORD_POLICY_MESSAGE;
  }
  return null;
};

module.exports = {
  PASSWORD_REGEX,
  PASSWORD_POLICY_MESSAGE,
  validatePassword
};
