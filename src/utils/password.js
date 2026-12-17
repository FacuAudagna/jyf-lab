// Política compartida de contraseñas en cliente (mismo criterio que server/domain/password.js).

export const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
export const PASSWORD_POLICY_MESSAGE = 'La contraseña debe tener al menos 8 caracteres, incluyendo mayúsculas, minúsculas y números.';

export const validatePassword = (password) => {
  if (typeof password !== 'string' || !PASSWORD_REGEX.test(password)) {
    return PASSWORD_POLICY_MESSAGE;
  }
  return null;
};
