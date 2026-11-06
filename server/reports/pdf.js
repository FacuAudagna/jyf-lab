// Plantilla PDF de informes (HU30) con PDFKit: encabezado de tabla repetido, filas de altura variable,
// celdas que continúan en la página siguiente si superan una página, aclaraciones y "Página X de Y".
// Genera el documento completo en memoria: si algo falla, no se envía un PDF parcial.
const PDFDocument = require('pdfkit');
const { formatDateTime } = require('./format');

const COLORS = {
  brand: '#4A3D8E',
  accent: '#DB39A8',
  text: '#1E293B',
  muted: '#64748B',
  border: '#CBD5E1',
  headerBg: '#EDE9FE',
  zebra: '#F8FAFC',
  boxBg: '#F1F5F9'
};

const MARGIN = 36;
const BAND_HEIGHT = 26;
const FOOTER_SPACE = 22;
const CELL_PAD_X = 4;
const CELL_PAD_Y = 3;
const BODY_SIZE = 8.5;
const LINE_HEIGHT = 11;

// Helvetica estándar usa WinAnsi: se conservan acentos, ñ y signos frecuentes; lo demás se reemplaza por "?"
const WIN_ANSI_EXTRA = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
const sanitize = (value) => Array.from(String(value ?? '').replace(/\r\n?/g, '\n').replace(/\t/g, ' '))
  .map((ch) => {
    if (ch === '\n') return ch;
    const code = ch.codePointAt(0);
    if (code < 32 || (code >= 127 && code < 160)) return ' ';
    if (code < 256 || WIN_ANSI_EXTRA.includes(ch)) return ch;
    return '?';
  })
  .join('');

// Divide un texto en líneas que entran en el ancho; corta palabras más anchas que la columna
const wrapText = (doc, text, width) => {
  const lines = [];
  for (const paragraph of sanitize(text).split('\n')) {
    let current = '';
    for (const word of paragraph.split(/ +/)) {
      const candidate = current ? `${current} ${word}` : word;
      if (doc.widthOfString(candidate) <= width) {
        current = candidate;
        continue;
      }
      if (current) lines.push(current);
      current = '';
      let piece = '';
      for (const ch of Array.from(word)) {
        if (piece && doc.widthOfString(piece + ch) > width) {
          lines.push(piece);
          piece = ch;
        } else {
          piece += ch;
        }
      }
      current = piece;
    }
    lines.push(current);
  }
  return lines.length ? lines : [''];
};

// Escribe una línea sin que PDFKit agregue páginas por su cuenta
const drawLine = (doc, text, x, y, width, align = 'left') => {
  const tx = align === 'right' ? x + width - doc.widthOfString(text) : x;
  doc.text(text, tx, y, { lineBreak: false });
};

const renderReportPdf = ({ title, hu, filterLabels, generatedAt, issuer, summaryLabels, columns, rows, notes }) =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margins: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN },
      bufferPages: true,
      info: { Title: `JYF Lab - ${title}`, Author: 'JYF Lab', Subject: hu }
    });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    try {
      const pageWidth = doc.page.width;
      const contentWidth = pageWidth - MARGIN * 2;
      const bottomLimit = () => doc.page.height - MARGIN - FOOTER_SPACE;
      const generatedText = formatDateTime(generatedAt);
      let y = MARGIN;

      const drawBand = (continuation) => {
        doc.save();
        doc.rect(MARGIN, MARGIN, contentWidth, BAND_HEIGHT).fill(COLORS.brand);
        doc.rect(MARGIN, MARGIN + BAND_HEIGHT, contentWidth, 2).fill(COLORS.accent);
        doc.restore();
        doc.font('Helvetica-Bold').fontSize(12).fillColor('#FFFFFF');
        drawLine(doc, 'JYF LAB', MARGIN + 10, MARGIN + 8, 80);
        doc.font('Helvetica').fontSize(9.5);
        drawLine(doc, sanitize(`${title}${continuation ? ' (continuación)' : ''}`), MARGIN + 80, MARGIN + 9.5, contentWidth - 90);
        y = MARGIN + BAND_HEIGHT + 12;
      };

      const newPage = () => {
        doc.addPage();
        drawBand(true);
      };

      const ensureSpace = (height) => {
        if (y + height > bottomLimit()) newPage();
      };

      // ── Primera página: título, filtros, emisión y resumen ──
      drawBand(false);
      doc.font('Helvetica-Bold').fontSize(15).fillColor(COLORS.text);
      drawLine(doc, sanitize(title), MARGIN, y, contentWidth);
      doc.font('Helvetica').fontSize(9).fillColor(COLORS.muted);
      drawLine(doc, sanitize(hu), MARGIN + contentWidth - 60, y + 4, 60, 'right');
      y += 22;

      doc.fontSize(9);
      for (const f of filterLabels) {
        const labelText = `${sanitize(f.label)}: `;
        doc.font('Helvetica-Bold').fillColor(COLORS.text);
        const labelWidth = doc.widthOfString(labelText);
        doc.font('Helvetica');
        const lines = wrapText(doc, f.value, contentWidth - labelWidth);
        ensureSpace(lines.length * 12);
        doc.font('Helvetica-Bold');
        drawLine(doc, labelText, MARGIN, y, labelWidth);
        doc.font('Helvetica').fillColor(COLORS.text);
        lines.forEach((line, i) => drawLine(doc, line, MARGIN + labelWidth, y + i * 12, contentWidth - labelWidth));
        y += lines.length * 12;
      }
      doc.fillColor(COLORS.muted).fontSize(8.5);
      drawLine(doc, sanitize(`Generado: ${generatedText} (hora de Argentina)  |  Emitido por: ${issuer}`), MARGIN, y + 2, contentWidth);
      y += 18;

      // Resumen en recuadro (sobre el conjunto filtrado completo)
      if (summaryLabels.length > 0) {
        const perRow = Math.min(4, summaryLabels.length);
        const cellWidth = contentWidth / perRow;
        const rowsCount = Math.ceil(summaryLabels.length / perRow);
        const boxHeight = rowsCount * 30 + 8;
        ensureSpace(boxHeight + 8);
        doc.save().rect(MARGIN, y, contentWidth, boxHeight).fill(COLORS.boxBg).restore();
        summaryLabels.forEach((s, i) => {
          const cx = MARGIN + (i % perRow) * cellWidth + 10;
          const cy = y + 6 + Math.floor(i / perRow) * 30;
          doc.font('Helvetica').fontSize(7.5).fillColor(COLORS.muted);
          drawLine(doc, sanitize(s.label.toUpperCase()), cx, cy, cellWidth - 14);
          doc.font('Helvetica-Bold').fontSize(11).fillColor(COLORS.brand);
          const value = wrapText(doc, s.value, cellWidth - 14)[0];
          drawLine(doc, value, cx, cy + 11, cellWidth - 14);
        });
        y += boxHeight + 12;
      }

      // ── Tabla ──
      const totalRatio = columns.reduce((acc, c) => acc + c.width, 0);
      const widths = columns.map(c => (contentWidth * c.width) / totalRatio);
      const xs = widths.map((w, i) => MARGIN + widths.slice(0, i).reduce((a, b) => a + b, 0));
      const innerWidth = (i) => widths[i] - CELL_PAD_X * 2;

      const drawHeader = () => {
        doc.font('Helvetica-Bold').fontSize(8);
        const headerLines = columns.map((c, i) => wrapText(doc, c.header.toUpperCase(), innerWidth(i)));
        const h = Math.max(...headerLines.map(l => l.length)) * 10 + CELL_PAD_Y * 2 + 2;
        doc.save().rect(MARGIN, y, contentWidth, h).fill(COLORS.headerBg).restore();
        doc.fillColor(COLORS.brand);
        headerLines.forEach((lines, i) => lines.forEach((line, j) => {
          drawLine(doc, line, xs[i] + CELL_PAD_X, y + CELL_PAD_Y + 1 + j * 10, innerWidth(i), columns[i].align);
        }));
        y += h;
      };

      ensureSpace(60);
      drawHeader();
      doc.font('Helvetica').fontSize(BODY_SIZE);

      rows.forEach((row, index) => {
        doc.font('Helvetica').fontSize(BODY_SIZE);
        const cellLines = row.map((value, i) => wrapText(doc, value, innerWidth(i)));
        const totalLines = Math.max(...cellLines.map(l => l.length));
        let offset = 0;
        // Una fila que entra en una página completa no se parte: pasa entera a la siguiente.
        // Solo las filas más altas que una página continúan en las siguientes, sin perder texto.
        const rowHeight = totalLines * LINE_HEIGHT + CELL_PAD_Y * 2;
        const pageBody = bottomLimit() - (MARGIN + BAND_HEIGHT + 12) - 24;
        const needed = rowHeight <= pageBody ? rowHeight : 3 * LINE_HEIGHT + CELL_PAD_Y * 2;
        if (y + needed > bottomLimit()) {
          newPage();
          drawHeader();
        }
        while (offset < totalLines) {
          const available = Math.floor((bottomLimit() - y - CELL_PAD_Y * 2) / LINE_HEIGHT);
          if (available < 1) {
            newPage();
            drawHeader();
            continue;
          }
          const take = Math.min(available, totalLines - offset);
          const h = take * LINE_HEIGHT + CELL_PAD_Y * 2;
          if (index % 2 === 1) doc.save().rect(MARGIN, y, contentWidth, h).fill(COLORS.zebra).restore();
          doc.save().moveTo(MARGIN, y + h).lineTo(MARGIN + contentWidth, y + h).lineWidth(0.4).stroke(COLORS.border).restore();
          doc.font('Helvetica').fontSize(BODY_SIZE).fillColor(COLORS.text);
          cellLines.forEach((lines, i) => {
            lines.slice(offset, offset + take).forEach((line, j) => {
              drawLine(doc, line, xs[i] + CELL_PAD_X, y + CELL_PAD_Y + 1 + j * LINE_HEIGHT, innerWidth(i), columns[i].align);
            });
          });
          y += h;
          offset += take;
          if (offset < totalLines) {
            newPage();
            drawHeader();
          }
        }
      });

      // ── Aclaraciones ──
      if (notes.length > 0) {
        y += 10;
        ensureSpace(30);
        doc.font('Helvetica-Bold').fontSize(9).fillColor(COLORS.text);
        drawLine(doc, 'Aclaraciones', MARGIN, y, contentWidth);
        y += 13;
        doc.font('Helvetica').fontSize(8).fillColor(COLORS.muted);
        for (const note of notes) {
          const lines = wrapText(doc, `• ${note}`, contentWidth);
          for (const line of lines) {
            ensureSpace(11);
            drawLine(doc, line, MARGIN, y, contentWidth);
            y += 11;
          }
        }
      }

      // ── Pie con numeración en todas las páginas ──
      const range = doc.bufferedPageRange();
      for (let i = range.start; i < range.start + range.count; i += 1) {
        doc.switchToPage(i);
        doc.page.margins.bottom = 0;
        const fy = doc.page.height - MARGIN - 8;
        doc.save().moveTo(MARGIN, fy - 5).lineTo(MARGIN + contentWidth, fy - 5).lineWidth(0.5).stroke(COLORS.border).restore();
        doc.font('Helvetica').fontSize(7.5).fillColor(COLORS.muted);
        drawLine(doc, sanitize(`JYF Lab · ${title} · Generado ${generatedText}`), MARGIN, fy, contentWidth - 90);
        drawLine(doc, `Página ${i - range.start + 1} de ${range.count}`, MARGIN + contentWidth - 90, fy, 90, 'right');
      }
      doc.end();
    } catch (err) {
      reject(err);
    }
  });

module.exports = { renderReportPdf, sanitize, wrapText };
