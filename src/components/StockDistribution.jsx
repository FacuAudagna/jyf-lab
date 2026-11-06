import { formatQty } from '../utils/format';

// Tabla de cantidades por renglón con errores junto al renglón. Se adapta a tablet con scroll interno.
const StockDistribution = ({ lines, fields, values, onChange, errors = {}, serverErrors = {}, targetLabel, extraColumn }) => (
  <div className="mini-table-wrap">
    <table className="mini-table distribution-table">
      <thead>
        <tr>
          <th>Producto</th>
          <th className="col-right">{targetLabel}</th>
          {fields.map(f => <th key={f.key} className="col-right">{f.label}</th>)}
          {extraColumn && <th>{extraColumn.label}</th>}
        </tr>
      </thead>
      <tbody>
        {lines.map((line) => {
          const row = values[line.id_order_product] || {};
          const error = serverErrors[line.id_order_product] || errors[line.id_order_product];
          return [
            <tr key={line.id_order_product}>
              <td className="cell-title">{line.name}</td>
              <td className="col-right nowrap">{formatQty(line.target / 100)} {line.unit}</td>
              {fields.map(f => (
                <td key={f.key} className="col-right">
                  <input
                    type="text"
                    inputMode="decimal"
                    className={`form-control distribution-input ${error ? 'input-error' : ''}`}
                    aria-label={`${f.label} de ${line.name}`}
                    placeholder="0"
                    value={row[f.key] ?? ''}
                    onChange={(e) => onChange(line.id_order_product, f.key, e.target.value)}
                  />
                </td>
              ))}
              {extraColumn && <td className="cell-muted">{extraColumn.render(line, row)}</td>}
            </tr>,
            error && (
              <tr key={`${line.id_order_product}-error`} className="distribution-error-row">
                <td colSpan={2 + fields.length + (extraColumn ? 1 : 0)}>
                  <span className="field-error" role="alert">{error}</span>
                </td>
              </tr>
            )
          ];
        })}
      </tbody>
    </table>
  </div>
);

export default StockDistribution;
