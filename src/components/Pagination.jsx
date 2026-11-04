import { ChevronLeft, ChevronRight } from 'lucide-react';

const Pagination = ({ page, totalPages, shown, total, itemLabel, onChange }) => {
  if (total === 0) return null;
  return (
    <div className="pagination-wrap">
      <span>Mostrando {shown} de {total} {itemLabel}</span>
      <div className="pagination-controls">
        <span>Páginas:</span>
        <button
          type="button"
          onClick={() => onChange(Math.max(page - 1, 1))}
          disabled={page === 1}
          className="action-btn page-btn"
          title="Página anterior"
        >
          <ChevronLeft size={14} />
        </button>
        {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
          <button
            type="button"
            key={n}
            onClick={() => onChange(n)}
            className={`action-btn page-btn ${n === page ? 'page-btn-active' : ''}`}
          >
            {n}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onChange(Math.min(page + 1, totalPages))}
          disabled={page === totalPages}
          className="action-btn page-btn"
          title="Página siguiente"
        >
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
};

export default Pagination;
