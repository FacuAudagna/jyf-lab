const express = require('express');
const router = express.Router();
const pool = require('../db/pool');
const verifyToken = require('../middleware/verifyToken');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// GET /api/customers - Listar clientes
router.get('/', verifyToken, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id_customer, name, last_name, email, phone, preferences, registration_date
      FROM customers
      ORDER BY name ASC, last_name ASC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error('Error al listar clientes:', err);
    res.status(500).json({ error: 'Error interno al obtener clientes.' });
  }
});

// POST /api/customers - Crear cliente (Alta rápida o regular).
// En mostrador muchos clientes solo dejan un teléfono: el email es opcional.
router.post('/', verifyToken, async (req, res) => {
  const { name, last_name, email, phone } = req.body;
  const normalizedEmail = typeof email === 'string' && email.trim() !== '' ? email.trim().toLowerCase() : null;

  if (!name || name.trim() === '') {
    return res.status(400).json({ error: 'El nombre o razón social del cliente es obligatorio.' });
  }
  if (!phone || phone.trim() === '') {
    return res.status(400).json({ error: 'El teléfono es obligatorio.' });
  }
  if (normalizedEmail && !EMAIL_PATTERN.test(normalizedEmail)) {
    return res.status(400).json({ error: 'El correo electrónico no tiene un formato válido.' });
  }

  try {
    if (normalizedEmail) {
      const existing = await pool.query('SELECT id_customer FROM customers WHERE email = $1', [normalizedEmail]);
      if (existing.rows.length > 0) {
        return res.status(400).json({ error: 'Ya existe un cliente registrado con este correo electrónico.' });
      }
    }

    const result = await pool.query(
      `INSERT INTO customers (name, last_name, email, phone)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [
        name.trim(),
        last_name ? last_name.trim() : '',
        normalizedEmail,
        phone.trim()
      ]
    );

    res.status(201).json({
      message: `Cliente "${result.rows[0].name}" registrado y seleccionado en la orden.`,
      customer: result.rows[0]
    });
  } catch (err) {
    console.error('Error al registrar cliente:', err);
    res.status(500).json({ error: 'Error interno al registrar el cliente.' });
  }
});

module.exports = router;
