// Errores de dominio con código estable para la API.

// Rechazo con status HTTP y código específico (no confirmable)
class DomainError extends Error {
  constructor(status, code, message, details = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

// Advertencia que el usuario puede aceptar reenviando la solicitud con la confirmación indicada
class ConfirmationRequired extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

// Respuesta uniforme para errores de dominio, confirmaciones y cantidades inválidas.
// Devuelve true si el error fue respondido.
const sendDomainError = (res, err) => {
  if (err instanceof ConfirmationRequired) {
    res.status(409).json({ requires_confirmation: true, code: err.code, warning: err.message, ...err.details });
    return true;
  }
  if (err instanceof DomainError) {
    res.status(err.status).json({ error: err.message, code: err.code, ...err.details });
    return true;
  }
  if (err && err.code === 'INVALID_QUANTITY') {
    res.status(400).json({ error: err.message, code: err.code });
    return true;
  }
  // Tiempo de espera de bloqueo o conflicto de serialización: se informa como conflicto reintentable
  if (err && (err.code === '55P03' || err.code === '40001' || err.code === '40P01')) {
    res.status(409).json({
      error: 'Otra operación de inventario está en curso. Reintentá en unos segundos.',
      code: 'STOCK_BUSY'
    });
    return true;
  }
  return false;
};

module.exports = { DomainError, ConfirmationRequired, sendDomainError };
