// Migración 004 - HU15 B1: consumo explícito de insumos declarado por el administrador en órdenes en producción.
// Aditiva e idempotente: conserva la tabla order_supplies existente (precios/costos congelados)
// y agrega auditoría de usuario, fecha, clave de operación e índice por orden.

module.exports = {
  id: '004_order_supplies_consumption',
  description: 'Agrega auditoría de consumo de insumos por orden (usuario, fecha, operación y nota) e índice por orden',
  async up(client) {
    await client.query(`
      ALTER TABLE order_supplies
        ADD COLUMN IF NOT EXISTS created_by INT REFERENCES users(id_user),
        ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        ADD COLUMN IF NOT EXISTS operation_key VARCHAR(80),
        ADD COLUMN IF NOT EXISTS notes TEXT
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_order_supplies_order
        ON order_supplies (id_order, id_order_supply)
    `);
    const existing = await client.query('SELECT COUNT(*)::int AS count FROM order_supplies');
    return { existing_rows: existing.rows[0].count };
  }
};
