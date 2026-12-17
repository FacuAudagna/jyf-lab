// Migración 005 - HU12 y HT-01: vigencia lógica (is_active), última actualización (updated_at)
// e índice único normalizado de correo electrónico en customers.
//
// Aditiva e idempotente:
// - Conserva todos los clientes existentes y su vínculo histórico con órdenes.
// - Antes de crear el índice único sobre LOWER(BTRIM(email)), detecta posibles duplicados
//   preexistentes (diferencia de mayúsculas/espacios) y los reporta sin borrar ni fusionar datos.

module.exports = {
  id: '005_customers_active_and_email_index',
  description: 'Agrega vigencia lógica (is_active), updated_at e índice único normalizado de email en clientes',
  async up(client) {
    await client.query(`
      ALTER TABLE customers
        ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
        ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    `);

    await client.query(`
      UPDATE customers
      SET updated_at = COALESCE(registration_date, CURRENT_TIMESTAMP)
      WHERE updated_at IS NULL
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_customers_active_name
        ON customers (is_active, name, last_name)
    `);

    // Verificar duplicados preexistentes (insensibles a mayúsculas/espacios) antes de crear índice único
    const dupRes = await client.query(`
      SELECT LOWER(BTRIM(email)) AS normalized_email,
             COUNT(*)::int AS count,
             ARRAY_AGG(id_customer ORDER BY id_customer) AS customer_ids
      FROM customers
      WHERE email IS NOT NULL AND BTRIM(email) <> ''
      GROUP BY LOWER(BTRIM(email))
      HAVING COUNT(*) > 1
      ORDER BY normalized_email
    `);

    const duplicateEmails = dupRes.rows;
    let indexCreated = false;

    if (duplicateEmails.length === 0) {
      await client.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_email_lower
          ON customers (LOWER(BTRIM(email)))
          WHERE email IS NOT NULL AND BTRIM(email) <> ''
      `);
      indexCreated = true;
    } else {
      console.warn(
        'Migración 005: se detectaron correos duplicados preexistentes en customers; ' +
        'no se borraron ni fusionaron registros y se omitió la creación de idx_customers_email_lower hasta resolverlos:',
        JSON.stringify(duplicateEmails)
      );
    }

    const total = await client.query('SELECT COUNT(*)::int AS count FROM customers');
    return {
      existing_customers: total.rows[0].count,
      duplicate_emails: duplicateEmails,
      normalized_email_index_created: indexCreated
    };
  }
};
