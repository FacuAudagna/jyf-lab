// Módulo de Informes (Sprint 5): consultas de solo lectura HU25 a HU29 y exportación PDF HU30.
// Rutas:
//   GET /api/reports/options              datos para los filtros (clientes, productos, usuarios)
//   GET /api/reports/:report              consulta paginada (10 por página) con resumen del conjunto completo
//   GET /api/reports/:report/pdf          PDF con todas las filas filtradas, mismo orden y cálculos
// :report ∈ orders | critical-stock | budgets | requested-products | stock-movements (lista cerrada).
// budgets y requested-products son solo para administrador, también en PDF.
const express = require('express');
const router = express.Router();
const pool = require('../db/pool');
const verifyToken = require('../middleware/verifyToken');
const { REPORTS } = require('../reports/definitions');
const { runReport } = require('../reports/runner');
const { parsePage, FilterError } = require('../reports/filters');
const { renderReportPdf } = require('../reports/pdf');

// Resuelve el informe pedido y aplica su permiso (401 ya lo resolvió verifyToken)
const resolveReport = (req, res, next) => {
  const def = Object.prototype.hasOwnProperty.call(REPORTS, req.params.report) ? REPORTS[req.params.report] : null;
  if (!def) {
    return res.status(400).json({ error: 'El tipo de informe solicitado no existe.', code: 'INVALID_REPORT' });
  }
  if (def.adminOnly && req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Acceso denegado. Este informe está reservado al administrador.', code: 'FORBIDDEN' });
  }
  req.report = def;
  return next();
};

const sendFilterError = (res, err) => {
  if (err instanceof FilterError) {
    res.status(400).json({ error: err.message, code: err.code, field: err.field });
    return true;
  }
  return false;
};

// GET /api/reports/options - Opciones de filtros. Incluye productos inactivos (tienen historia).
router.get('/options', verifyToken, async (req, res) => {
  try {
    const [customers, products, users] = await Promise.all([
      pool.query(`
        SELECT id_customer AS id,
               COALESCE(NULLIF(TRIM(CONCAT_WS(' ', name, last_name)), ''), 'Cliente sin nombre') AS name,
               is_active
        FROM customers ORDER BY name ASC, id_customer ASC
      `),
      pool.query(`
        SELECT id_product AS id, name, COALESCE(NULLIF(unit_of_measurement, ''), 'unid.') AS unit, is_active
        FROM products ORDER BY name ASC, id_product ASC
      `),
      pool.query('SELECT id_user AS id, username AS name FROM users ORDER BY username ASC, id_user ASC')
    ]);
    res.json({
      customers: customers.rows,
      products: products.rows,
      users: users.rows,
      reports: Object.values(REPORTS)
        .filter(r => !r.adminOnly || req.user.role === 'admin')
        .map(r => ({ key: r.key, title: r.title, hu: r.hu, admin_only: r.adminOnly }))
    });
  } catch (err) {
    console.error('Error al obtener opciones de informes:', err);
    res.status(500).json({ error: 'Error interno al obtener las opciones de filtros.' });
  }
});

// GET /api/reports/:report - Consulta paginada
router.get('/:report', verifyToken, resolveReport, async (req, res) => {
  try {
    const page = parsePage(req.query);
    const result = await runReport(req.report, req.query, { page });
    res.json(result);
  } catch (err) {
    if (sendFilterError(res, err)) return;
    console.error(`Error al consultar el informe ${req.report.key}:`, err);
    res.status(500).json({ error: 'Error interno al generar la consulta. Podés reintentar.' });
  }
});

// GET /api/reports/:report/pdf - Exportación completa (HU30)
router.get('/:report/pdf', verifyToken, resolveReport, async (req, res) => {
  const def = req.report;
  let result;
  try {
    result = await runReport(def, req.query, { all: true });
  } catch (err) {
    if (sendFilterError(res, err)) return;
    console.error(`Error al consultar el informe ${def.key} para PDF:`, err);
    res.status(500).json({ error: 'Error interno al preparar el PDF. Podés reintentar.' });
    return;
  }

  if (result.empty) {
    res.status(409).json({
      error: `${result.empty_message} Los datos cambiaron desde la consulta: no se generó un PDF vacío.`,
      code: 'REPORT_EMPTY'
    });
    return;
  }

  try {
    const issuer = await pool.query('SELECT username FROM users WHERE id_user = $1', [req.user.id]);
    const buffer = await renderReportPdf({
      title: def.title,
      hu: def.hu,
      filterLabels: result.filter_labels,
      generatedAt: result.generated_at,
      issuer: issuer.rows[0]?.username || req.user.username || req.user.email || 'Usuario',
      summaryLabels: result.summary_labels,
      columns: def.pdfColumns,
      rows: result.rows.map(def.pdfRow),
      notes: def.notes
    });
    const fileName = `jyf-${def.slug}-${result.generated_at.slice(0, 10)}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`);
    res.setHeader('Content-Length', buffer.length);
    res.setHeader('X-Report-Generated-At', result.generated_at);
    res.setHeader('X-Report-Rows', String(result.rows.length));
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, X-Report-Generated-At, X-Report-Rows');
    res.end(buffer);
  } catch (err) {
    // El PDF se arma completo en memoria: ante un fallo no se envió ningún byte del archivo
    console.error(`Error al generar el PDF del informe ${def.key}:`, err);
    res.status(500).json({ error: 'No se pudo generar el PDF. Podés reintentar sin perder los filtros.' });
  }
});

module.exports = router;
