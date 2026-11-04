const express = require('express');
const router = express.Router();
const pool = require('../db/pool');
const verifyToken = require('../middleware/verifyToken');

const UPCOMING_DAYS = 3;

// GET /api/dashboard/summary - Indicadores del taller para la pantalla de inicio
router.get('/summary', verifyToken, async (req, res) => {
  try {
    const [statusRes, overdueRes, upcomingRes, readyRes, suppliesRes, productsRes, customersRes] = await Promise.all([
      pool.query('SELECT status, COUNT(*)::int AS total FROM orders GROUP BY status'),
      // Atrasada: la fecha de entrega ya pasó y el trabajo todavía no está terminado
      pool.query(`
        SELECT o.id_order, o.order_number, o.delivery_date, o.status,
               c.name AS customer_name, c.last_name AS customer_last_name, c.phone AS customer_phone
        FROM orders o
        LEFT JOIN customers c ON o.id_customer = c.id_customer
        WHERE o.status IN ('pendiente', 'en_diseno', 'en_produccion')
          AND o.delivery_date < CURRENT_DATE
        ORDER BY o.delivery_date ASC, o.id_order ASC
      `),
      pool.query(`
        SELECT o.id_order, o.order_number, o.delivery_date, o.status,
               c.name AS customer_name, c.last_name AS customer_last_name, c.phone AS customer_phone
        FROM orders o
        LEFT JOIN customers c ON o.id_customer = c.id_customer
        WHERE o.status IN ('pendiente', 'en_diseno', 'en_produccion', 'completado')
          AND o.delivery_date BETWEEN CURRENT_DATE AND CURRENT_DATE + $1::int
        ORDER BY o.delivery_date ASC, o.id_order ASC
      `, [UPCOMING_DAYS]),
      pool.query(`
        SELECT o.id_order, o.order_number, o.delivery_date, o.status,
               c.name AS customer_name, c.last_name AS customer_last_name, c.phone AS customer_phone
        FROM orders o
        LEFT JOIN customers c ON o.id_customer = c.id_customer
        WHERE o.status = 'completado'
        ORDER BY o.delivery_date ASC, o.id_order ASC
      `),
      pool.query(`
        SELECT id_supply AS id, name, current_stock, minimum_stock, unit_of_measurement
        FROM supplies
        WHERE is_active = TRUE AND current_stock <= minimum_stock
        ORDER BY (current_stock - minimum_stock) ASC, name ASC
      `),
      pool.query(`
        SELECT id_product AS id, name, current_stock, minimum_stock, unit_of_measurement
        FROM products
        WHERE is_active = TRUE AND current_stock <= minimum_stock
        ORDER BY (current_stock - minimum_stock) ASC, name ASC
      `),
      pool.query('SELECT COUNT(*)::int AS total FROM customers')
    ]);

    const byStatus = Object.fromEntries(statusRes.rows.map(r => [r.status, r.total]));
    const activeOrders = ['pendiente', 'en_diseno', 'en_produccion', 'completado']
      .reduce((acc, s) => acc + (byStatus[s] || 0), 0);

    res.json({
      active_orders: activeOrders,
      orders_by_status: byStatus,
      overdue_orders: overdueRes.rows,
      upcoming_orders: upcomingRes.rows,
      ready_orders: readyRes.rows,
      upcoming_days: UPCOMING_DAYS,
      critical_supplies: suppliesRes.rows,
      critical_products: productsRes.rows,
      customers_total: customersRes.rows[0].total
    });
  } catch (err) {
    console.error('Error al obtener el resumen del panel:', err);
    res.status(500).json({ error: 'Error interno al obtener el resumen del taller.' });
  }
});

module.exports = router;
