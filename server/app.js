// Construcción de la aplicación Express (sin escuchar puertos) para reutilizarla en index.js y en las pruebas.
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
const reportsRoutes = require('./routes/reports');

const app = express();

// Detrás de Vercel, Railway o Render el tráfico llega vía reverse proxy HTTPS
app.set('trust proxy', 1);

const normalizeOrigin = (value) => value.trim().replace(/\/+$/, '');

const allowedOrigins = new Set(
  (process.env.FRONTEND_URL || 'http://localhost:5173')
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean)
);

if (process.env.VERCEL_URL) {
  allowedOrigins.add(`https://${normalizeOrigin(process.env.VERCEL_URL)}`);
}

// Middlewares
app.use(express.json());
app.use(cookieParser());
app.use(cors({
  origin(origin, callback) {
    // Permitir peticiones sin header Origin (mismo origen, pruebas, healthchecks)
    if (!origin || allowedOrigins.has(normalizeOrigin(origin))) {
      return callback(null, true);
    }
    return callback(new Error(`Origen CORS no permitido: ${origin}`));
  },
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
app.use('/api/reports', reportsRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'API funcionando correctamente' });
});

// JSON inválido en el cuerpo: 400 en lugar del HTML por defecto de Express
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'El cuerpo de la solicitud no es un JSON válido.' });
  }
  return next(err);
});

module.exports = app;
