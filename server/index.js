require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const authRoutes = require('./routes/auth');
const usersRoutes = require('./routes/users');
const suppliesRoutes = require('./routes/supplies');
const ordersRoutes = require('./routes/orders');
const productsRoutes = require('./routes/products');
const customersRoutes = require('./routes/customers');
const dashboardRoutes = require('./routes/dashboard');

const app = express();
const PORT = process.env.PORT || 3001;

// Middlewares
app.use(express.json());
app.use(cookieParser());
app.use(cors({
  origin: 'http://localhost:5173', // Frontend URL
  credentials: true // Para poder recibir cookies (como el token JWT)
}));

// Rutas
app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/supplies', suppliesRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/products', productsRoutes);
app.use('/api/customers', customersRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'API funcionando correctamente' });
});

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
