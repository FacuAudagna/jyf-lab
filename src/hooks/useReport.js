import { useState, useRef, useCallback, useEffect } from 'react';
import axios from 'axios';

const sameFilters = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Lee el mensaje de error de una respuesta descargada como blob (JSON en lugar de PDF)
const readBlobError = async (err) => {
  const data = err.response?.data;
  if (data instanceof Blob) {
    try {
      return JSON.parse(await data.text());
    } catch {
      return {};
    }
  }
  return data || {};
};

// Validación de período en el cliente: el servidor vuelve a validar
export const validatePeriod = (filters) => {
  if (!('from' in filters)) return null;
  if (!filters.from) return { field: 'from', message: 'Indicá la fecha Desde.' };
  if (!filters.to) return { field: 'to', message: 'Indicá la fecha Hasta.' };
  if (filters.from > filters.to) return { field: 'from', message: 'La fecha Desde no puede ser posterior a la fecha Hasta.' };
  return null;
};

// Estado de una consulta de Informes. Los filtros en edición (draft) no cambian el resultado
// aplicado ni la descarga hasta presionar «Consultar».
const useReport = (reportKey, makeDefaults, initialOverrides = null) => {
  const [initial] = useState(() => ({ ...makeDefaults(), ...(initialOverrides || {}) }));
  const [draft, setDraft] = useState(initial);
  const [applied, setApplied] = useState(null);
  const [lastAttempt, setLastAttempt] = useState({ filters: initial, page: 1 });
  const [result, setResult] = useState(null);
  // La consulta inicial con los valores por defecto arranca al montar la vista
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [fieldError, setFieldError] = useState(null);
  const [pdf, setPdf] = useState({ loading: false, error: '', notice: '' });
  const sequence = useRef(0);

  // Solo actualiza estado al recibir la respuesta; descarta respuestas de consultas superadas
  const execute = useCallback((filters, page) => {
    const seq = ++sequence.current;
    return axios.get(`/api/reports/${reportKey}`, { params: { ...filters, page } }).then(
      (res) => {
        if (seq !== sequence.current) return;
        setResult(res.data);
        setApplied(filters);
        setStatus('success');
      },
      (err) => {
        if (seq !== sequence.current) return;
        // Una consulta fallida no conserva el resultado anterior como si fuera la respuesta
        setResult(null);
        setApplied(null);
        setStatus('error');
        const data = err.response?.data || {};
        if (data.field) setFieldError({ field: data.field, message: data.error });
        setError(data.error || 'No se pudo completar la consulta. Verificá la conexión y reintentá.');
      }
    );
  }, [reportKey]);

  const run = (filters, page = 1) => {
    setStatus('loading');
    setError('');
    setFieldError(null);
    setLastAttempt({ filters, page });
    setPdf({ loading: false, error: '', notice: '' });
    execute(filters, page);
  };

  useEffect(() => {
    execute(initial, 1);
  }, [execute, initial]);

  const consult = () => {
    const problem = validatePeriod(draft);
    if (problem) {
      setFieldError(problem);
      return;
    }
    run(draft, 1);
  };

  const clear = () => {
    setDraft(makeDefaults());
    setFieldError(null);
  };

  const changePage = (page) => {
    if (applied) run(applied, page);
  };

  const retry = () => {
    if (lastAttempt) run(lastAttempt.filters, lastAttempt.page);
  };

  const updateDraft = (field, value) => {
    setDraft(prev => ({ ...prev, [field]: value }));
    if (fieldError?.field === field) setFieldError(null);
  };

  const downloadPdf = async () => {
    if (!applied || status !== 'success') return;
    setPdf({ loading: true, error: '', notice: '' });
    try {
      const res = await axios.get(`/api/reports/${reportKey}/pdf`, { params: applied, responseType: 'blob' });
      const disposition = res.headers['content-disposition'] || '';
      const match = /filename="([^"]+)"/.exec(disposition);
      const fileName = match ? match[1] : `jyf-${reportKey}.pdf`;
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      const rows = res.headers['x-report-rows'];
      setPdf({ loading: false, error: '', notice: `Se descargó ${fileName}${rows ? ` con ${rows} registro(s)` : ''}.` });
    } catch (err) {
      const data = await readBlobError(err);
      setPdf({
        loading: false,
        notice: '',
        error: data.error || 'No se pudo generar el PDF. Podés reintentar; los filtros aplicados se conservan.'
      });
    }
  };

  return {
    draft,
    applied,
    result,
    status,
    error,
    fieldError,
    pdf,
    dirty: applied !== null && !sameFilters(draft, applied),
    canDownload: status === 'success' && result && !result.empty && !pdf.loading,
    consult,
    clear,
    retry,
    changePage,
    updateDraft,
    downloadPdf
  };
};

export default useReport;
