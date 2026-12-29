// Migración 006: correo electrónico opcional en users (acceso por nombre de usuario).
//
// Aditiva e idempotente:
// - Quita la restricción NOT NULL de users.email.
// - Normaliza correos vacíos ('') a NULL.
// - Crea un índice único normalizado (LOWER(BTRIM(email))) sobre correos no vacíos
//   si no existen duplicados preexistentes.

module.exports = {
  id: '006_users_optional_email',
  description: 'Permite correo opcional (NULL) en usuarios y agrega índice único normalizado para emails no vacíos',
  async up(client) {
    await client.query(`
      ALTER TABLE users
        ALTER COLUMN email DROP NOT NULL
    `);

    await client.query(`
      UPDATE users
      SET email = NULL
      WHERE email IS NOT NULL AND BTRIM(email) = ''
    `);

    const dupRes = await client.query(`
      SELECT LOWER(BTRIM(email)) AS normalized_email,
             COUNT(*)::int AS count,
             ARRAY_AGG(id_user ORDER BY id_user) AS user_ids
      FROM users
      WHERE email IS NOT NULL AND BTRIM(email) <> ''
      GROUP BY LOWER(BTRIM(email))
      HAVING COUNT(*) > 1
      ORDER BY normalized_email
    `);

    const duplicateEmails = dupRes.rows;
    let indexCreated = false;

    if (duplicateEmails.length === 0) {
      await client.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower
          ON users (LOWER(BTRIM(email)))
          WHERE email IS NOT NULL AND BTRIM(email) <> ''
      `);
      indexCreated = true;
    } else {
      console.warn(
        'Migración 006: se detectaron correos duplicados preexistentes en users; ' +
        'no se borraron ni fusionaron registros y se omitió la creación de idx_users_email_lower hasta resolverlos:',
        JSON.stringify(duplicateEmails)
      );
    }

    const total = await client.query('SELECT COUNT(*)::int AS count FROM users');
    return {
      existing_users: total.rows[0].count,
      duplicate_emails: duplicateEmails,
      normalized_email_index_created: indexCreated
    };
  }
};
