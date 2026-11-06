// Ejecuta un informe dentro de una transacción de solo lectura con instantánea consistente:
// resumen, filas y hora de generación provienen del mismo estado de la base.
const pool = require('../db/pool');
const { PAGE_SIZE } = require('./filters');
const { TIMEZONE } = require('../db/pool');

const runReport = async (def, query, { all = false, page = 1 } = {}) => {
  const filters = def.normalize(query);
  const client = await pool.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const generated = await client.query(
      `SELECT to_char(now() AT TIME ZONE $1, 'YYYY-MM-DD"T"HH24:MI:SS') AS generated_at`,
      [TIMEZONE]
    );
    const filterLabels = await def.labels(client, filters);
    const { sql, params } = def.base(filters);

    const summaryRes = await client.query(`${sql} ${def.summarySql}`, params);
    let summary = summaryRes.rows[0];
    if (def.adjustSummary) summary = def.adjustSummary(summary, filters);

    const total = summary.total;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const currentPage = all ? 1 : Math.min(page, totalPages);
    const rowsSql = typeof def.rowsSql === 'function' ? def.rowsSql(filters) : def.rowsSql;
    const limit = all ? '' : ` LIMIT ${PAGE_SIZE} OFFSET ${(currentPage - 1) * PAGE_SIZE}`;
    const rowsRes = await client.query(`${sql} ${rowsSql}${limit}`, params);
    await client.query('COMMIT');

    const empty = def.isEmpty ? def.isEmpty(summary) : total === 0;
    return {
      report: def.key,
      hu: def.hu,
      title: def.title,
      filters,
      filter_labels: filterLabels,
      rows: rowsRes.rows,
      total,
      pagination: { page: currentPage, page_size: PAGE_SIZE, total_pages: totalPages },
      summary,
      summary_labels: def.summaryLabels(summary),
      notes: def.notes,
      empty,
      empty_message: def.emptyMessage,
      generated_at: generated.rows[0].generated_at
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
};

module.exports = { runReport };
