require('dotenv').config();
const app = require('./app');

const PORT = process.env.PORT || 3001;

// Iniciar servidor
app.listen(PORT, (err) => {
  if (err) {
    const detail = err.code === 'EADDRINUSE'
      ? `el puerto ${PORT} ya está en uso por otro proceso`
      : err.message;
    console.error(`No se pudo iniciar el servidor: ${detail}.`);
    process.exit(1);
  }
  console.log(`Servidor corriendo en el puerto ${PORT}`);
});
